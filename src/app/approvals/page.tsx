"use client";

import * as React from "react";
import Link from "next/link";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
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
import { Toaster } from "@/components/ui/sonner";
import {
  ClipboardCheck,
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
  consultantCountries,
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

/* A country filter pill for the dashboard. */
function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 ${
        active
          ? "bg-brand-quiet font-medium text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function ChipCount({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-xs text-muted-foreground" data-numeric>
      {children}
    </span>
  );
}

export default function ApprovalsPage() {
  const [role] = useRole();
  const { requests } = useApprovals();

  // Only an approver has a queue here. The group IS the role for approvers.
  const group: Group | null = role === "consultant" || role === "admin" ? null : role;

  // Every screen for this group, across all countries — the to-do first (pending,
  // then sent-back), then the ones already approved, so nothing is hidden. Within
  // a status the longest-waiting screen sorts to the top: oldest first is the
  // review order, so the table reads as a priority list from the top down.
  const statusRank = (s: ScreenStatus) => (s === "approved" ? 2 : s === "rejected" ? 1 : 0);
  const queue = group
    ? requests
        .filter((r) => r.group === group)
        .sort(
          (a, b) =>
            statusRank(a.status) - statusRank(b.status) ||
            a.submittedAt.localeCompare(b.submittedAt),
        )
    : [];
  const queueCountries = [...new Map(queue.map((r) => [r.code, r.country] as const))].map(
    ([code, country]) => ({ code, country }),
  );

  // An optional country filter narrows the list; "All" (null) is the default.
  const [countryFilter, setCountryFilter] = React.useState<string | null>(null);
  const activeFilter =
    countryFilter && queueCountries.some((c) => c.code === countryFilter) ? countryFilter : null;
  const shown = activeFilter ? queue.filter((r) => r.code === activeFilter) : queue;

  // Overview tallies for the group.
  const groupReqs = group ? requests.filter((r) => r.group === group) : [];
  const pendingN = groupReqs.filter((r) => r.status === "pending").length;
  const rejectedN = groupReqs.filter((r) => r.status === "rejected").length;
  const approvedN = groupReqs.filter((r) => r.status === "approved").length;

  // Maintenance runs are a Tax Expert task (R8). They're their own thing, not a
  // screen status, so the dashboard keeps them behind their own tile: clicking it
  // swaps the body to the maintenance list and back.
  const maint = useMaintenance();
  const maintPending = group === "tax_expert" ? pendingMaintenanceApprovals(maint) : [];
  const maintN = maintPending.length;
  const [showMaintenance, setShowMaintenance] = React.useState(false);

  // The screen opened for full review (thread + decision) in a focused dialog —
  // keeps the dashboard itself to compact summary cards.
  const [reviewingId, setReviewingId] = React.useState<string | null>(null);
  const reviewing = queue.find((r) => r.id === reviewingId) ?? null;

  return (
    <SidebarProvider>
      <AppSidebar active="approvals" />
      <SidebarInset className="bg-card">
        <Toaster />

        {/* Header — only the consultant's own tracker keeps the Pending Approvals
            chrome bar. The approver dashboards (Tax Expert, Developer) and the
            admin overview read as clean pages, their own welcome header standing
            in; the sidebar carries its own trigger and rail. */}
        {role === "consultant" ? (
          <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
            <div className={`${PAGE_FRAME} flex items-center justify-between gap-4 py-4`}>
              <div className="flex items-center gap-3">
                <SidebarTrigger className="text-muted-foreground [&_svg]:size-5!" />
                <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <ClipboardCheck className="size-4 text-primary" /> Pending Approvals
                  </span>
                  {group && activeFilter ? (
                    <>
                      <ChevronRight className="size-3.5" />
                      <span className="text-foreground">
                        {queueCountries.find((c) => c.code === activeFilter)?.country}
                      </span>
                    </>
                  ) : null}
                </nav>
              </div>
              {group ? (
                <div className="hidden items-center gap-2.5 rounded-full border border-brand-edge bg-brand-quiet px-3 py-1.5 sm:flex">
                  <Avatar person={ROLE_PERSON[role]} className="size-7" />
                  <div className="leading-tight">
                    <div className="text-xs font-medium text-foreground">
                      Reviewing as {ROLE_PERSON[role].name}
                    </div>
                    <div className="text-[11px] text-muted-foreground">{GROUP_LABEL[group]} group</div>
                  </div>
                </div>
              ) : null}
            </div>
          </header>
        ) : null}

        {/* Body */}
        <main className={`${PAGE_FRAME} flex-1 py-6`}>
          {!group ? (
            role === "admin" ? (
              <AdminApprovals requests={requests} />
            ) : (
              <ConsultantApprovals role={role} requests={requests} />
            )
          ) : (
            <div className="flex flex-col gap-8">
              {/* Welcome header — greets the approver, Fin on top */}
              <div className="flex flex-col gap-3">
                <Fin state="idle" size={52} title="Fin" className="text-primary" />
                <div className="flex flex-col gap-1">
                  <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
                    Welcome back, {ROLE_PERSON[role].name.split(" ")[0]}.
                  </h1>
                  <p className="text-[15px] text-muted-foreground">
                    Review the screens assigned to the {GROUP_LABEL[group]} group, then approve them
                    or send them back with a note.
                  </p>
                </div>
              </div>

              {/* Overview tiles. The first two also switch the view: "Awaiting
                  review" shows the screen queue, "Maintenance" shows the runs —
                  maintenance is its own task, not a screen status. (Only the Tax
                  Expert group handles maintenance, so the switch is theirs.) */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <StatTile
                  label="Pending approval"
                  value={pendingN}
                  tone="attention"
                  icon={<Clock />}
                  onClick={group === "tax_expert" ? () => setShowMaintenance(false) : undefined}
                  active={group === "tax_expert" && !showMaintenance}
                />
                <StatTile
                  label="Maintenance"
                  value={maintN}
                  tone="neutral"
                  icon={<Wrench />}
                  onClick={group === "tax_expert" ? () => setShowMaintenance(true) : undefined}
                  active={group === "tax_expert" && showMaintenance}
                />
                <StatTile label="Rejected" value={rejectedN} tone="risk" icon={<RotateCcw />} />
                <StatTile label="Approved" value={approvedN} tone="settled" icon={<Check />} />
              </div>

              {/* The body switches between the two tasks, driven by the tiles:
                  the screen review queue, or the maintenance runs on their own. */}
              {showMaintenance ? (
                <section className="flex flex-col gap-4">
                  <button
                    type="button"
                    onClick={() => setShowMaintenance(false)}
                    className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <ArrowLeft className="size-4" /> Back to review queue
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
              ) : (
                <section className="flex flex-col gap-3">
                  <h2 className="text-lg font-semibold text-foreground">Screens awaiting review</h2>
                  {queue.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
                      <Inbox className="size-8 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Nothing is waiting for the {GROUP_LABEL[group]} group right now.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {/* Country filter chips — "All" is the default dashboard view */}
                      {queueCountries.length > 1 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <FilterChip active={!activeFilter} onClick={() => setCountryFilter(null)}>
                            All <ChipCount>{queue.length}</ChipCount>
                          </FilterChip>
                          {queueCountries.map((c) => (
                            <FilterChip
                              key={c.code}
                              active={activeFilter === c.code}
                              onClick={() => setCountryFilter(c.code)}
                            >
                              {c.country}{" "}
                              <ChipCount>{queue.filter((r) => r.code === c.code).length}</ChipCount>
                            </FilterChip>
                          ))}
                        </div>
                      ) : null}

                      <ScreenQueueTable rows={shown} onReview={setReviewingId} />
                    </div>
                  )}
                </section>
              )}
            </div>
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

function ConsultantApprovals({ role, requests }: { role: Role; requests: ApprovalRequest[] }) {
  const me = ROLE_PERSON[role];
  const countries = consultantCountries(requests, me);
  const mine = requests.filter((r) => r.submittedBy.email === me.email);
  const awaiting = mine.filter((r) => r.status === "pending").length;
  const approved = mine.filter((r) => r.status === "approved").length;
  const sentBack = mine.filter((r) => r.status === "rejected").length;

  return (
    <div className="flex flex-col gap-8">
      {/* Welcome header */}
      <div className="flex flex-col gap-3">
        <Fin state="idle" size={52} title="Fin" className="text-primary" />
        <div className="flex flex-col gap-1">
          <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
            Welcome back, {me.name.split(" ")[0]}.
          </h1>
          <p className="text-[15px] text-muted-foreground">
            The countries you&rsquo;ve submitted for approval, and where each step stands.
          </p>
        </div>
      </div>

      {countries.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
          <Inbox className="size-8 text-muted-foreground" />
          <p className="max-w-[46ch] text-sm text-muted-foreground">
            You haven&rsquo;t sent any screens for approval yet. Open a country from Countries and
            submit a step to track its status here.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatTile label="Pending approval" value={awaiting} tone="attention" icon={<Clock />} />
            <StatTile label="Rejected" value={sentBack} tone="risk" icon={<RotateCcw />} />
            <StatTile label="Approved" value={approved} tone="settled" icon={<Check />} />
          </div>

          <div className="flex flex-col gap-10">
            {countries.map((c) => (
              <CountryApprovalSection
                key={c.code}
                code={c.code}
                country={c.country}
                requests={requests}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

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

/* One country's roll-up across its approvable steps — the numbers the overview
   table needs, plus a single derived status so the admin can read the whole
   programme at a glance. */
function countryRollup(code: string, country: string, requests: ApprovalRequest[]) {
  // Count the Query Builder step only where that country actually has one.
  const hasQueryBuilder = requests.some((r) => r.id === `${code}:step6`);
  const steps = hasQueryBuilder ? APPROVABLE_STEPS : onboardingApprovableSteps();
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

function AdminApprovals({ requests }: { requests: ApprovalRequest[] }) {
  const me = ROLE_PERSON.admin;
  // Every country with any submitted screen, A–Z.
  const countries = [...new Map(requests.map((r) => [r.code, r.country] as const))].map(
    ([code, country]) => ({ code, country }),
  );
  const awaiting = requests.filter((r) => r.status === "pending").length;
  const approved = requests.filter((r) => r.status === "approved").length;
  const sentBack = requests.filter((r) => r.status === "rejected").length;

  // The overview reads as a priority list: countries needing attention first
  // (sent back, then pending), the finished ones last, A–Z within each.
  const overallRank: Record<CountryOverall, number> = {
    rejected: 0,
    pending: 1,
    progress: 2,
    approved: 3,
  };
  const rollups = countries
    .map((c) => countryRollup(c.code, c.country, requests))
    .sort(
      (a, b) =>
        overallRank[a.overall] - overallRank[b.overall] || a.country.localeCompare(b.country),
    );

  // Two levels: the country overview (null), or one country drilled open. The
  // overview is the admin's dashboard; a row opens that country's full table.
  const [selected, setSelected] = React.useState<string | null>(null);
  const current = selected ? (rollups.find((r) => r.code === selected) ?? null) : null;

  return (
    <div className="flex flex-col gap-8">
      {current ? (
        /* Drill-in — one country's full approval table, read-only, with a way back
           to the overview. CountryApprovalSection carries its own country heading. */
        <div className="flex flex-col gap-5">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ArrowLeft className="size-4" /> All countries
          </button>
          <CountryApprovalSection
            code={current.code}
            country={current.country}
            requests={requests}
            steps={current.steps}
            readOnly
          />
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
              <p className="text-[15px] text-muted-foreground">
                Every country in the approval process, across the Approver and Developer groups.
                Open a country to see where each step stands.
              </p>
            </div>
          </div>

          {countries.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
              <Inbox className="size-8 text-muted-foreground" />
              <p className="max-w-[46ch] text-sm text-muted-foreground">
                No screens have been submitted for approval yet. Once a consultant sends a step for
                review, it&rsquo;ll show up here.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatTile
                  label="Pending approval"
                  value={awaiting}
                  tone="attention"
                  icon={<Clock />}
                />
                <StatTile label="Rejected" value={sentBack} tone="risk" icon={<RotateCcw />} />
                <StatTile label="Approved" value={approved} tone="settled" icon={<Check />} />
              </div>

              <CountryOverviewTable rows={rollups} onOpen={setSelected} />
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
        <p className="text-sm text-settled-foreground">
          Approved this screen{m.body ? <> — &ldquo;{m.body}&rdquo;</> : "."}
        </p>
      );
    case "rejected":
      return (
        <p className="text-sm text-risk-foreground">
          Sent back for changes — &ldquo;{m.body}&rdquo;
        </p>
      );
    default:
      return <p className="text-sm text-foreground">{m.body}</p>;
  }
}
