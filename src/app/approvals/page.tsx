"use client";

import * as React from "react";
import Link from "next/link";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { toastConflict } from "@/lib/toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import {
  ChevronRight,
  Check,
  Clock,
  RotateCcw,
  Eye,
  Inbox,
  CornerUpLeft,
  MessageSquare,
  Minus,
  Wrench,
  ArrowLeft,
  Mail,
  Search,
  X,
} from "lucide-react";
import { Fin } from "@/components/brand/fin";
import { PAGE_FRAME } from "@/lib/page-frame";
import { useMaintenance, pendingMaintenanceApprovals } from "@/app/maintenance/maint-store";
import { approveQueries, sendQueriesBack } from "@/app/query-builder/comply-store";
import { runProgress, acceptedCount, fmtDateTime } from "@/app/maintenance/maint-data";
import {
  type Role,
  type Group,
  type Person,
  type ApprovalRequest,
  type Message,
  type ScreenStatus,
  APPROVER,
  ROLE_PERSON,
  GROUP_LABEL,
  APPROVABLE_STEPS,
  onboardingApprovableSteps,
  isOnboardingApproved,
  screenHref,
  useRole,
  useApprovals,
  loadApprovals,
  decide,
  postMessage,
  fmtWhen,
} from "@/lib/approvals";

/* ───────────────────────────────────────────────────────────────────────────
   Pending Approvals — the approver's shared screen.

   One screen for both approver groups (Tax Expert and Developer); each sees only
   the countries with screens assigned to their group that are still awaiting a
   decision. Pick a country to see its pending screens, open one read-only to
   review it, then approve it or send it back with a required comment — one
   decision finalizes the screen for the whole group. A front-end stand-in for a
   real reviewer role, driven by the role switcher in the sidebar and the shared
   approval store, so a decision here unlocks (or returns) the consultant's step.

   ATLAS language: black-and-white chrome, the alert layer carrying status
   (attention = pending, risk = rejected, settled = approved), purple reserved
   for the one primary action.
   ─────────────────────────────────────────────────────────────────────────── */

const STATUS_BADGE: Record<
  ScreenStatus,
  { label: string; variant: "attention" | "risk" | "settled" | "neutral"; icon: React.ReactNode }
> = {
  pending: { label: "Pending approval", variant: "attention", icon: <Clock /> },
  rejected: { label: "Rejected", variant: "risk", icon: <RotateCcw /> },
  approved: { label: "Approved", variant: "settled", icon: <Check /> },
  edit_requested: { label: "Edit requested", variant: "attention", icon: <Clock /> },
};

function Avatar({ person, className = "" }: { person: Person; className?: string }) {
  return (
    <span
      className={`flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-[11px] font-medium text-sidebar-primary-foreground ${className}`}
    >
      {person.initials}
    </span>
  );
}

/* An overview number — label, tally, tone-tinted icon. */
const TILE_TONE: Record<"attention" | "neutral" | "risk" | "settled", string> = {
  attention: "bg-attention-quiet text-attention-foreground",
  neutral: "bg-muted text-muted-foreground",
  risk: "bg-risk-quiet text-risk-foreground",
  settled: "bg-settled-quiet text-settled-foreground",
};

function StatTile({
  label,
  value,
  tone,
  icon,
  onClick,
  active = false,
}: {
  label: string;
  value: number;
  tone: "attention" | "neutral" | "risk" | "settled";
  icon: React.ReactNode;
  // When set, the tile becomes a button that switches the dashboard view.
  onClick?: () => void;
  active?: boolean;
}) {
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full [&_svg]:size-3.5 ${TILE_TONE[tone]}`}>
          {icon}
        </span>
      </div>
      <span className="text-2xl font-semibold text-foreground" data-numeric>
        {value}
      </span>
    </>
  );

  if (!onClick) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">{inner}</div>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex flex-col gap-3 rounded-xl border bg-card p-4 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 ${
        active
          ? "border-primary/40 ring-2 ring-primary/25"
          : "border-border hover:border-primary/30 hover:bg-muted/40"
      }`}
    >
      {inner}
    </button>
  );
}

export default function ApprovalsPage() {
  const [role] = useRole();
  const { requests, seeded } = useApprovals();

  // The screen opened for full review (thread + decision) in a focused dialog —
  // shared by every seat's drill-in, reached from the review queue.
  const [reviewingId, setReviewingId] = React.useState<string | null>(null);
  const reviewing = requests.find((r) => r.id === reviewingId) ?? null;

  return (
    <SidebarProvider>
      <AppSidebar active="approvals" />
      <SidebarInset className="bg-card">
        <Toaster />

        {/* Body — one role-aware dashboard for every seat: the country overview
            (search + per-column filters), drilling into that country's data. */}
        <main className={`${PAGE_FRAME} flex-1 py-6`}>
          {!seeded ? (
            /* The store hasn't hydrated yet — show a skeleton, not the empty-queue
               state, which would otherwise flash on the first render (approvals-loading). */
            <div className="flex flex-col gap-3" aria-busy>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 rounded-lg border border-border p-4">
                  <Skeleton className="size-8 rounded-full" />
                  <Skeleton className="h-4 flex-1" />
                  <Skeleton className="h-4 w-24" />
                </div>
              ))}
            </div>
          ) : (
            <RoleApprovals role={role} requests={requests} onReview={setReviewingId} />
          )}
        </main>

        {/* Focused review — the thread and the decision live here, off the grid */}
        <Dialog open={!!reviewing} onOpenChange={(o) => !o && setReviewingId(null)}>
          <DialogContent className="max-h-[85vh] gap-5 overflow-y-auto p-6 sm:max-w-xl">
            {reviewing ? (
              <>
                <DialogHeader className="gap-1.5 text-left">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {reviewing.country}
                  </span>
                  <DialogTitle className="text-xl">{reviewing.stepLabel}</DialogTitle>
                  <DialogDescription>
                    Requested by {reviewing.submittedBy.name} · {fmtWhen(reviewing.submittedAt)}
                  </DialogDescription>
                </DialogHeader>
                <ScreenReview
                  screen={reviewing}
                  role={role}
                  onDone={() => setReviewingId(null)}
                />
              </>
            ) : null}
          </DialogContent>
        </Dialog>
      </SidebarInset>
    </SidebarProvider>
  );
}

/* The consultant's side of the approvals screen: every country they started the
   process for, and where each step stands. */
const CONSULTANT_STEP_STATE: Record<
  ScreenStatus | "none",
  { label: string; variant: "outline" | "attention" | "risk" | "settled"; icon: React.ReactNode }
> = {
  none: { label: "Not sent yet", variant: "outline", icon: <Minus /> },
  pending: { label: "Pending approval", variant: "attention", icon: <Clock /> },
  rejected: { label: "Rejected", variant: "risk", icon: <RotateCcw /> },
  edit_requested: { label: "Edit requested", variant: "attention", icon: <Clock /> },
  approved: { label: "Approved", variant: "settled", icon: <Check /> },
};

/* The administrator's side of the approvals screen: an observer's overview of the
   whole programme. Where the consultant sees only the countries they submitted and
   each approver sees only their group's queue, the admin sees every country in the
   approval process — all screens, both groups — read-only. Step names open the
   screen read-only (no edit, no decision); the decision stays with the owning
   group. It's the Configuration seat's window onto where everything stands. */
type CountryOverall = "approved" | "rejected" | "pending" | "progress";

const COUNTRY_OVERALL: Record<
  CountryOverall,
  { label: string; variant: "attention" | "risk" | "settled" | "neutral"; icon: React.ReactNode }
> = {
  approved: { label: "Approved", variant: "settled", icon: <Check /> },
  rejected: { label: "Rejected", variant: "risk", icon: <RotateCcw /> },
  pending: { label: "Pending approval", variant: "attention", icon: <Clock /> },
  progress: { label: "In progress", variant: "neutral", icon: <Minus /> },
};

/* One country's roll-up across a given set of approvable steps — the numbers the
   overview table needs, plus a single derived status so a seat can read its slice
   of the programme at a glance. The caller passes the steps that matter to that
   seat (an approver's own group screens, the editor's onboarding steps, or every
   step for the admin), so the status and progress reflect that seat's view. */
function countryRollup(
  code: string,
  country: string,
  requests: ApprovalRequest[],
  steps: { step: number; label: string; route: string }[],
) {
  const rows = steps.map((s) => requests.find((r) => r.id === `${code}:step${s.step}`));
  const total = steps.length;
  const approved = rows.filter((r) => r?.status === "approved").length;
  const pending = rows.filter((r) => r?.status === "pending").length;
  const rejected = rows.filter((r) => r?.status === "rejected").length;
  const lastSent = rows
    .filter((r): r is ApprovalRequest => !!r)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
  // One status for the whole country: everything approved reads settled; anything
  // sent back needs attention first; then anything still pending; otherwise it's
  // partway through with nothing waiting on the approver.
  const overall: CountryOverall =
    total > 0 && approved === total
      ? "approved"
      : rejected > 0
        ? "rejected"
        : pending > 0
          ? "pending"
          : "progress";
  return { code, country, steps, total, approved, pending, rejected, lastSent, overall };
}

type CountryRollup = ReturnType<typeof countryRollup>;

function RoleApprovals({
  role,
  requests,
  onReview,
}: {
  role: Role;
  requests: ApprovalRequest[];
  onReview: (id: string) => void;
}) {
  const me = ROLE_PERSON[role];
  const group: Group | null = role === "tax_expert" || role === "developer" ? role : null;

  // Which approvable steps this seat's roll-up and drill-in cover: an approver's
  // own group screens, the editor's onboarding steps, or every step for the admin.
  const groupSteps = group ? APPROVABLE_STEPS.filter((s) => s.group === group) : null;
  const stepsFor = (code: string) => {
    if (groupSteps) return groupSteps;
    if (role === "consultant") return onboardingApprovableSteps();
    const hasQB = requests.some((r) => r.id === `${code}:step6`);
    return hasQB ? APPROVABLE_STEPS : onboardingApprovableSteps();
  };

  // The requests that belong to this seat — the tallies and which countries show.
  const scoped =
    role === "admin"
      ? requests
      : role === "consultant"
        ? requests.filter((r) => r.submittedBy.email === me.email)
        : requests.filter((r) => r.group === group);

  // Every country this seat sees, A–Z before the priority sort below.
  const countries = [...new Map(scoped.map((r) => [r.code, r.country] as const))].map(
    ([code, country]) => ({ code, country }),
  );
  const awaiting = scoped.filter((r) => r.status === "pending").length;
  const sentBack = scoped.filter((r) => r.status === "rejected").length;
  const approved = scoped.filter((r) => r.status === "approved").length;

  // The overview reads as a priority list: countries needing attention first
  // (sent back, then pending), the finished ones last, A–Z within each.
  const overallRank: Record<CountryOverall, number> = {
    rejected: 0,
    pending: 1,
    progress: 2,
    approved: 3,
  };
  const rollups = countries
    .map((c) => countryRollup(c.code, c.country, requests, stepsFor(c.code)))
    .sort(
      (a, b) =>
        overallRank[a.overall] - overallRank[b.overall] || a.country.localeCompare(b.country),
    );

  // Two levels: the country overview (null), or one country drilled open. A row
  // opens that country's data for this seat.
  const [selected, setSelected] = React.useState<string | null>(null);
  const current = selected ? (rollups.find((r) => r.code === selected) ?? null) : null;

  // Maintenance is a Tax Expert task (R8) — its own tile, swapping the body in.
  const maint = useMaintenance();
  const maintN = group === "tax_expert" ? pendingMaintenanceApprovals(maint).length : 0;
  const [showMaintenance, setShowMaintenance] = React.useState(false);

  // For an approver/developer drill-in, that country's screens for their group —
  // the to-do first (pending, then sent-back), oldest within a status.
  const statusRank = (s: ScreenStatus) => (s === "approved" ? 2 : s === "rejected" ? 1 : 0);
  const countryScreens =
    group && current
      ? scoped
          .filter((r) => r.code === current.code)
          .sort(
            (a, b) =>
              statusRank(a.status) - statusRank(b.status) ||
              a.submittedAt.localeCompare(b.submittedAt),
          )
      : [];

  const subtitle =
    role === "admin"
      ? "Every country in the approval process, across the Approver and Developer groups. Open a country to see where each step stands."
      : role === "consultant"
        ? "The countries you’ve submitted for approval. Open one to see where each step stands."
        : `Countries with screens for the ${GROUP_LABEL[group!]} group. Open a country to review its screens.`;
  const emptyText =
    role === "consultant"
      ? "You haven’t sent any screens for approval yet. Open a country from Countries and submit a step to track its status here."
      : role === "admin"
        ? "No screens have been submitted for approval yet. Once a consultant sends a step for review, it’ll show up here."
        : `Nothing is waiting for the ${GROUP_LABEL[group!]} group right now.`;

  // Search + a filter per column so a large programme stays findable: text over
  // Country, and a dropdown each for Status, Progress and Last update.
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | CountryOverall>("all");
  const [progressFilter, setProgressFilter] = React.useState<"all" | "complete" | "partial" | "none">(
    "all",
  );
  const [dateFilter, setDateFilter] = React.useState<"all" | "today" | "week" | "earlier">("all");
  const filtersActive =
    search.trim() !== "" ||
    statusFilter !== "all" ||
    progressFilter !== "all" ||
    dateFilter !== "all";
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setProgressFilter("all");
    setDateFilter("all");
  };

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const DAY = 86_400_000;
    // Read the clock only when a date filter is active, and only on the client —
    // Date.now() during the prerender is flagged under cacheComponents.
    const now = dateFilter !== "all" ? Date.now() : 0;
    return rollups.filter((c) => {
      if (q && !c.country.toLowerCase().includes(q)) return false;
      if (statusFilter !== "all" && c.overall !== statusFilter) return false;
      if (progressFilter !== "all") {
        const complete = c.total > 0 && c.approved === c.total;
        const none = c.approved === 0;
        if (progressFilter === "complete" && !complete) return false;
        if (progressFilter === "none" && !none) return false;
        if (progressFilter === "partial" && (complete || none)) return false;
      }
      if (dateFilter !== "all") {
        if (!c.lastSent) return false;
        const age = now - new Date(c.lastSent.submittedAt).getTime();
        if (dateFilter === "today" && age >= DAY) return false;
        if (dateFilter === "week" && age >= 7 * DAY) return false;
        if (dateFilter === "earlier" && age < 7 * DAY) return false;
      }
      return true;
    });
  }, [rollups, search, statusFilter, progressFilter, dateFilter]);

  return (
    <div className="flex flex-col gap-8">
      {current ? (
        /* Drill-in — one country's data for this seat, with a way back to the
           overview. Approver/developer see that country's screens to review; the
           admin (read-only) and editor (editable) see its full step table. */
        <div className="flex flex-col gap-5">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ArrowLeft className="size-4" /> Back
          </button>
          {group ? (
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold text-foreground">{current.country}</h2>
              {countryScreens.length ? (
                <ScreenQueueTable rows={countryScreens} onReview={onReview} />
              ) : (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
                  <Inbox className="size-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    No screens for {current.country} right now.
                  </p>
                </div>
              )}
            </section>
          ) : (
            <CountryApprovalSection
              code={current.code}
              country={current.country}
              requests={requests}
              steps={current.steps}
              readOnly={role === "admin"}
            />
          )}
        </div>
      ) : (
        <>
          {/* Welcome header */}
          <div className="flex flex-col gap-3">
            <Fin state="idle" size={52} title="Fin" className="text-primary" />
            <div className="flex flex-col gap-1">
              <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
                Welcome back, {me.name.split(" ")[0]}.
              </h1>
              <p className="text-[15px] text-muted-foreground">{subtitle}</p>
            </div>
          </div>

          {countries.length === 0 && maintN === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
              <Inbox className="size-8 text-muted-foreground" />
              <p className="max-w-[46ch] text-sm text-muted-foreground">{emptyText}</p>
            </div>
          ) : (
            <>
              {/* Overview tiles. For the Tax Expert, a Maintenance tile swaps the
                  body to the maintenance runs (R8) — its own task, not a status. */}
              <div
                className={`grid grid-cols-2 gap-4 ${group === "tax_expert" ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}
              >
                <StatTile
                  label="Pending approval"
                  value={awaiting}
                  tone="attention"
                  icon={<Clock />}
                  onClick={group === "tax_expert" ? () => setShowMaintenance(false) : undefined}
                  active={group === "tax_expert" && !showMaintenance}
                />
                {group === "tax_expert" ? (
                  <StatTile
                    label="Maintenance"
                    value={maintN}
                    tone="neutral"
                    icon={<Wrench />}
                    onClick={() => setShowMaintenance(true)}
                    active={showMaintenance}
                  />
                ) : null}
                <StatTile label="Rejected" value={sentBack} tone="risk" icon={<RotateCcw />} />
                <StatTile label="Approved" value={approved} tone="settled" icon={<Check />} />
              </div>

              {group === "tax_expert" && showMaintenance ? (
                <section className="flex flex-col gap-4">
                  <button
                    type="button"
                    onClick={() => setShowMaintenance(false)}
                    className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <ArrowLeft className="size-4" /> Back to countries
                  </button>
                  {maintN > 0 ? (
                    <MaintenanceApprovalSection />
                  ) : (
                    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
                      <Inbox className="size-8 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        No maintenance runs are awaiting approval right now.
                      </p>
                    </div>
                  )}
                </section>
              ) : countries.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
                  <Inbox className="size-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">{emptyText}</p>
                </div>
              ) : (
                <>
              {/* Search + a filter per column. */}
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="relative sm:min-w-[15rem] sm:flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search countries…"
                    aria-label="Search countries"
                    className="pl-9"
                  />
                </div>
                <Select
                  value={statusFilter}
                  onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
                >
                  <SelectTrigger className="h-9 w-full sm:w-[11.5rem]" aria-label="Filter by status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="pending">Pending approval</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="progress">In progress</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={progressFilter}
                  onValueChange={(v) => setProgressFilter(v as typeof progressFilter)}
                >
                  <SelectTrigger className="h-9 w-full sm:w-[11.5rem]" aria-label="Filter by progress">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any progress</SelectItem>
                    <SelectItem value="complete">Fully approved</SelectItem>
                    <SelectItem value="partial">Partially approved</SelectItem>
                    <SelectItem value="none">None approved</SelectItem>
                  </SelectContent>
                </Select>
                <Select
                  value={dateFilter}
                  onValueChange={(v) => setDateFilter(v as typeof dateFilter)}
                >
                  <SelectTrigger className="h-9 w-full sm:w-[11.5rem]" aria-label="Filter by last update">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any time</SelectItem>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="week">Past 7 days</SelectItem>
                    <SelectItem value="earlier">Older</SelectItem>
                  </SelectContent>
                </Select>
                {filtersActive ? (
                  <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1.5">
                    <X className="size-4" /> Clear
                  </Button>
                ) : null}
              </div>

              {filtered.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
                  <Inbox className="size-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    No countries match your search and filters.
                  </p>
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                </div>
              ) : (
                <CountryOverviewTable rows={filtered} onOpen={setSelected} />
              )}
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

/* The admin's country overview — one row per country, its rolled-up status, how
   far approval has got, and when it last moved. The whole row opens that country.
   Same table shape as the rest of the approvals area, so it reads one way. */
function CountryOverviewTable({
  rows,
  onOpen,
}: {
  rows: CountryRollup[];
  onOpen: (code: string) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <Table className="[&_td]:px-4 [&_td]:py-4 [&_th]:px-4 [&_th]:py-3.5">
        <TableHeader>
          <TableRow className="border-b border-border hover:bg-transparent">
            <TableHead>Country</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Progress</TableHead>
            <TableHead>Last update</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((c, i) => {
            const meta = COUNTRY_OVERALL[c.overall];
            const pct = c.total ? Math.round((c.approved / c.total) * 100) : 0;
            // Open items worth calling out beneath the status badge.
            const open: string[] = [];
            if (c.pending) open.push(`${c.pending} pending`);
            if (c.rejected) open.push(`${c.rejected} sent back`);
            const zebra = i % 2 === 0 ? "bg-muted/50" : "";
            return (
              <TableRow
                key={c.code}
                onClick={() => onOpen(c.code)}
                className={`group cursor-pointer border-b border-border transition-colors hover:bg-brand-quiet/40 ${zebra}`}
              >
                <TableCell>
                  <span className="font-medium text-foreground group-hover:text-primary">
                    {c.country}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <Badge variant={meta.variant} className="w-fit">
                      {meta.icon}
                      {meta.label}
                    </Badge>
                    {open.length ? (
                      <span className="text-xs text-muted-foreground">{open.join(" · ")}</span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-foreground" data-numeric>
                      {c.approved} of {c.total} approved
                    </span>
                    <div className="h-1.5 w-40 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-settled transition-[width] duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                  {c.lastSent ? fmtWhen(c.lastSent.submittedAt) : "—"}
                </TableCell>
                <TableCell>
                  <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/* One country the consultant started — the full approval table (Step, Status,
   Comments, Updated) with a progress summary. Step names open the step (editable,
   carrying `from=approvals` so the step offers a way back); the comment chevron
   reveals the reviewer's note in place. This is the old /progress page, inlined. */
function CountryApprovalSection({
  code,
  country,
  requests,
  steps = onboardingApprovableSteps(),
  readOnly = false,
}: {
  code: string;
  country: string;
  requests: ApprovalRequest[];
  steps?: { step: number; label: string; route: string }[];
  readOnly?: boolean;
}) {
  const rows = steps.map((s) => ({
    ...s,
    request: requests.find((r) => r.id === `${code}:step${s.step}`),
  }));
  const total = rows.length;
  const approvedN = rows.filter((r) => r.request?.status === "approved").length;
  const pct = total ? Math.round((approvedN / total) * 100) : 0;
  const lastSent = rows
    .map((r) => r.request)
    .filter((r): r is ApprovalRequest => !!r)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];

  const [open, setOpen] = React.useState<Set<number>>(new Set());
  const toggle = (step: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(step) ? next.delete(step) : next.add(step);
      return next;
    });

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">{country}</h2>
        <div className="flex shrink-0 flex-col gap-2 sm:items-end">
          <span className="text-sm font-medium text-foreground" data-numeric>
            {approvedN} of {total} steps approved
          </span>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted sm:w-56">
            <div
              className="h-full rounded-full bg-settled transition-[width] duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground">
            {lastSent
              ? `Sent by ${lastSent.submittedBy.name}, ${fmtWhen(lastSent.submittedAt)}`
              : "Nothing sent for review yet"}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <Table className="[&_td]:px-4 [&_td]:py-4 [&_th]:px-4 [&_th]:py-3.5">
          <TableHeader>
            <TableRow className="border-b border-border hover:bg-transparent">
              <TableHead>Step</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Comments</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => {
              const state: ScreenStatus | "none" = r.request?.status ?? "none";
              const meta = CONSULTANT_STEP_STATE[state];
              const decision = r.request?.messages
                ?.slice()
                .reverse()
                .find((m) => m.kind === "approved" || m.kind === "rejected");
              const note = decision?.body?.trim();
              const by = decision?.by ?? r.request?.decidedBy ?? APPROVER;
              const isOpen = open.has(r.step);
              const editHref = readOnly
                ? `/countries/${code}/${r.route}?view`
                : `/countries/${code}/${r.route}?jump=1&from=approvals`;
              const updated = r.request?.decidedAt ?? r.request?.submittedAt;
              const zebra = i % 2 === 0 ? "bg-muted/50" : "";
              return (
                <React.Fragment key={r.step}>
                  <TableRow className={`group border-b border-border ${zebra}`}>
                    <TableCell>
                      <Link
                        href={editHref}
                        className="flex items-center gap-2.5 rounded-sm font-medium text-foreground outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <span
                          className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-background font-mono text-[11px] font-medium text-muted-foreground"
                          data-numeric
                        >
                          {r.step}
                        </span>
                        {r.label}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant={meta.variant}>
                        {meta.icon}
                        {meta.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-1.5 text-sm ${note ? "text-foreground" : "text-muted-foreground"}`}
                      >
                        <MessageSquare className="size-4 text-muted-foreground" />
                        {note ? "1 comment" : "No comments"}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {updated ? fmtWhen(updated) : "—"}
                    </TableCell>
                    <TableCell>
                      {note ? (
                        <button
                          type="button"
                          onClick={() => toggle(r.step)}
                          aria-expanded={isOpen}
                          aria-label={isOpen ? `Hide ${r.label} comment` : `Show ${r.label} comment`}
                          className="inline-flex rounded-md p-1.5 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                        >
                          <ChevronRight
                            className={`size-4 transition-transform ${isOpen ? "rotate-90" : ""}`}
                          />
                        </button>
                      ) : null}
                    </TableCell>
                  </TableRow>

                  {isOpen && note ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={5} className={`!pt-0 ${zebra}`}>
                        <div className="ml-[2.75rem] flex max-w-2xl flex-col gap-2 rounded-lg border border-border bg-background px-3.5 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-[11px] font-medium text-sidebar-primary-foreground">
                              {by.initials}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-foreground">
                                {by.name}
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {decision ? fmtWhen(decision.at) : ""}
                              </div>
                            </div>
                          </div>
                          <p className="text-sm text-foreground">&ldquo;{note}&rdquo;</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </React.Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">
        Select Country and Tax Form Retrieval need no approval.
      </p>
    </section>
  );
}

/* The Maintenance approval queue (R8) — runs a Tax Consultant decided and sent
   for a Tax Expert's approval. Review opens the maintenance review screen, which
   shows approve / send-back for a pending run opened by an approver. */
function MaintenanceApprovalSection() {
  const maint = useMaintenance();
  const pending = pendingMaintenanceApprovals(maint);
  if (pending.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <Fin state="needs-input" size={38} title="Fin" className="shrink-0 text-primary" />
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-foreground">
            Maintenance runs awaiting approval
          </h2>
          <p className="max-w-[60ch] text-sm text-muted-foreground">
            Fin re-checked these published countries. Approve a run to publish the new version.
          </p>
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <Table className="[&_td]:px-4 [&_td]:py-4 [&_th]:px-4 [&_th]:py-3.5">
          <TableHeader>
            <TableRow className="border-b border-border hover:bg-transparent">
              <TableHead>Country</TableHead>
              <TableHead>Checked</TableHead>
              <TableHead>Changes to apply</TableHead>
              <TableHead className="text-right">Review</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pending.map(({ country, run }, i) => {
              const { decided, total } = runProgress(run);
              const accepted = acceptedCount(run);
              const zebra = i % 2 === 0 ? "bg-muted/50" : "";
              return (
                <TableRow key={run.id} className={`border-b border-border ${zebra}`}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{country.name}</span>
                      <Badge variant="attention">Maintenance</Badge>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {fmtDateTime(new Date(run.runAt))}
                  </TableCell>
                  <TableCell className="text-sm">
                    <span className="font-medium text-foreground" data-numeric>
                      {accepted}
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      change{accepted === 1 ? "" : "s"} to apply · {decided}/{total} reviewed
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      <Button asChild size="sm" className="gap-1.5">
                        <Link href={`/maintenance?country=${country.code}&run=${run.id}`}>
                          <Eye className="size-4" /> Review
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

/* The approver's review queue as a table — one row per submitted screen, ordered
   as a priority list (longest-waiting at the top). Country + screen in the first
   cell, then status, who sent it, how long it's been waiting, the comment count,
   and the actions: Review (opens the full thread + decision dialog) and Open
   (read-only). The same table shape the consultant and admin see, so the whole
   approvals area reads one way. */
function ScreenQueueTable({
  rows,
  onReview,
}: {
  rows: ApprovalRequest[];
  onReview: (id: string) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <Table className="[&_td]:px-4 [&_td]:py-4 [&_th]:px-4 [&_th]:py-3.5">
        <TableHeader>
          <TableRow className="border-b border-border hover:bg-transparent">
            <TableHead>Screen</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Requested by</TableHead>
            <TableHead>Waiting</TableHead>
            <TableHead>Comments</TableHead>
            <TableHead className="text-right">Review</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((screen, i) => {
            const badge = STATUS_BADGE[screen.status];
            const viewHref = screen.viewHref ?? screenHref(screen.code, screen.route, true);
            const dot =
              screen.status === "rejected"
                ? "bg-risk"
                : screen.status === "approved"
                  ? "bg-settled"
                  : "bg-attention";
            const comments = screen.messages.filter(
              (m) =>
                m.kind === "comment" ||
                ((m.kind === "approved" || m.kind === "rejected") && m.body),
            ).length;
            const zebra = i % 2 === 0 ? "bg-muted/50" : "";
            return (
              <TableRow key={screen.id} className={`border-b border-border ${zebra}`}>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      <span className={`size-1.5 rounded-full ${dot}`} aria-hidden />
                      {screen.country}
                    </span>
                    <span className="font-medium text-foreground">{screen.stepLabel}</span>
                    {screen.summary ? (
                      <span className="line-clamp-1 max-w-[42ch] text-xs text-muted-foreground">
                        {screen.summary}
                      </span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={badge.variant}>
                    {badge.icon}
                    {badge.label}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-foreground">
                  {screen.submittedBy.name}
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                  {fmtWhen(screen.submittedAt)}
                </TableCell>
                <TableCell>
                  <span
                    className={`inline-flex items-center gap-1.5 text-sm ${comments ? "text-foreground" : "text-muted-foreground"}`}
                  >
                    <MessageSquare className="size-4 text-muted-foreground" />
                    {comments || "None"}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-2">
                    <Button size="sm" onClick={() => onReview(screen.id)}>
                      Review
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link href={viewHref}>
                        <Eye /> Open
                      </Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/* One submitted screen — the review card: name (opens read-only), who submitted
   it, the comment thread, and the decision controls. */
function ScreenReview({
  screen,
  role,
  onDone,
}: {
  screen: ApprovalRequest;
  role: Role;
  onDone?: () => void;
}) {
  const me = ROLE_PERSON[role];
  const [note, setNote] = React.useState("");
  const viewHref = screen.viewHref ?? screenHref(screen.code, screen.route, true);

  // The seat switcher lives in the sidebar, so it can't be blocked from here; but a
  // switch mid-review, with a comment half-written, would silently re-attribute it.
  // Warn when that happens so the reviewer notices the draft is now a new seat's
  // (approvals-seat).
  const seatAtOpen = React.useRef(role);
  React.useEffect(() => {
    if (role !== seatAtOpen.current && note.trim()) {
      toast("Seat switched mid-review", {
        description:
          "Your draft comment carries over to this seat — check it still reads right before you send.",
      });
    }
    seatAtOpen.current = role;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  function onApprove() {
    if (decide(screen.id, "approved", me, note)) {
      toast.success("Approved", {
        description: `${screen.country} · ${screen.stepLabel}`,
        icon: <Check className="size-4 text-settled" />,
      });
      // If that was the last onboarding screen, the editor who submitted it is
      // notified the whole thing cleared — in-app (their bell) and by email. Read
      // the store back fresh so the just-saved approval counts.
      const isOnboardingStep = onboardingApprovableSteps().some((s) => s.step === screen.step);
      if (isOnboardingStep && isOnboardingApproved(loadApprovals().requests, screen.code)) {
        toast("Editor notified — app + email", {
          description: `${screen.country} cleared approval. ${screen.submittedBy.name} has been emailed.`,
          icon: <Mail className="size-4 text-primary" />,
        });
      }
      // Approving the Query Builder (step 6) is a developer signing off the queries:
      // move the country to "ready to publish" in the pipeline, so the Countries
      // dashboard's row turns from "Queries in review" into Publish right away.
      if (screen.step === 6) approveQueries(screen.code);
      setNote("");
      onDone?.();
    } else {
      // decide() returned false — this screen was already decided in another seat
      // or tab. Say so and close back to the refreshed queue (approvals-conflict).
      toastConflict("decided", "another reviewer");
      onDone?.();
    }
  }

  function onReject() {
    if (!note.trim()) {
      toast.error("Add a comment", {
        description: "A rejection needs a note on what to fix.",
      });
      return;
    }
    if (decide(screen.id, "rejected", me, note)) {
      toast("Sent back for changes", {
        description: `${screen.country} · ${screen.stepLabel}`,
        icon: <CornerUpLeft className="size-4" />,
      });
      // Sending the Query Builder back returns the country's queries to the editor
      // in the pipeline, so the dashboard reflects "queries being built" again.
      if (screen.step === 6) sendQueriesBack(screen.code, "developer", note);
      setNote("");
      onDone?.();
    } else {
      // Already decided elsewhere — surface the conflict instead of silently failing.
      toastConflict("decided", "another reviewer");
      onDone?.();
    }
  }

  function onComment() {
    if (postMessage(screen.id, me, note)) setNote("");
  }

  return (
    <div className="flex flex-col gap-4">
      <Button variant="outline" size="sm" className="w-fit" asChild>
        <Link href={viewHref}>
          <Eye /> Open screen (read-only)
        </Link>
      </Button>

      <Separator />

      {/* Comment thread */}
      <Thread messages={screen.messages} />

      {/* Decision + comment box */}
      <div className="flex flex-col gap-2.5">
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={`Leave a note for ${screen.submittedBy.name.split(" ")[0]}…`}
          className="min-h-20 resize-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onComment} disabled={!note.trim()}>
            <MessageSquare /> Add comment
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onReject}>
              <CornerUpLeft /> Reject
            </Button>
            <Button size="sm" onClick={onApprove}>
              <Check /> Approve
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* The message history for one screen — events (submit/resubmit/decision) read as
   status lines, plain comments as bubbles. */
function Thread({ messages }: { messages: Message[] }) {
  if (messages.length === 0) {
    return <p className="text-sm text-muted-foreground">No messages yet.</p>;
  }
  return (
    <ol className="flex flex-col gap-3">
      {messages.map((m) => (
        <li key={m.id} className="flex items-start gap-2.5">
          <Avatar person={m.by} className="size-7" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-medium text-foreground">{m.by.name}</span>
              <span className="text-xs text-muted-foreground">{fmtWhen(m.at)}</span>
            </div>
            <MessageBody message={m} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function MessageBody({ message: m }: { message: Message }) {
  switch (m.kind) {
    case "submit":
      return <p className="text-sm text-muted-foreground">Submitted this screen for approval.</p>;
    case "resubmit":
      return <p className="text-sm text-muted-foreground">Resubmitted this screen after changes.</p>;
    case "approved":
      return (
        <p className="text-sm text-settled-foreground [overflow-wrap:anywhere]">
          Approved this screen{m.body ? <> — &ldquo;{m.body}&rdquo;</> : "."}
        </p>
      );
    case "rejected":
      return (
        <p className="text-sm text-risk-foreground [overflow-wrap:anywhere]">
          Sent back for changes — &ldquo;{m.body}&rdquo;
        </p>
      );
    default:
      return <p className="text-sm text-foreground [overflow-wrap:anywhere]">{m.body}</p>;
  }
}
