"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Fin } from "@/components/brand/fin";
import {
  ClipboardCheck,
  Check,
  Clock,
  Mail,
  Eye,
  ChevronRight,
  CornerUpLeft,
  Inbox,
  ListChecks,
  CircleCheck,
  Layers,
  FileText,
  Lock,
} from "lucide-react";
import {
  APPROVER,
  type ApprovalRequest,
  type ApprovalStatus,
  useApprovals,
  decideApproval,
  fmtWhen,
} from "@/lib/approvals";

/* ───────────────────────────────────────────────────────────────────────────
   Approvals — the approver's dashboard.

   The other seat in the hand-off: the expert submits a step for sign-off from
   inside the onboarding wizard, and it lands here for Elena (the approver) to
   read, comment on, and either approve or send back. Reworked into a full review
   dashboard — queue, request header with the decision buttons, queue stats, a
   review-progress track, the item under review, and a right rail (status,
   details, activity) — in the ATLAS language: black-and-white chrome, purple for
   the one primary action, and the alert layer (attention / settled / risk) doing
   the status colour. Still a front-end stand-in for a real reviewer role, backed
   by the shared approval store, so approving here unlocks the blocked step.
   ─────────────────────────────────────────────────────────────────────────── */

const doneIcon = <Fin state="done" size={18} decorative className="text-settled" />;

type Tone = "neutral" | "attention" | "settled" | "risk";

const STATUS_META: Record<
  ApprovalStatus,
  { label: string; badge: "attention" | "settled" | "risk"; tone: Tone }
> = {
  pending: { label: "Pending", badge: "attention", tone: "attention" },
  approved: { label: "Approved", badge: "settled", tone: "settled" },
  changes_requested: { label: "Changes requested", badge: "risk", tone: "risk" },
};

const TONE_FILL: Record<Tone, string> = {
  neutral: "bg-primary",
  attention: "bg-attention",
  settled: "bg-settled",
  risk: "bg-risk",
};

const TONE_SOFT: Record<Tone, string> = {
  neutral: "bg-muted text-foreground",
  attention: "bg-attention-quiet text-attention-foreground",
  settled: "bg-settled-quiet text-settled-foreground",
  risk: "bg-risk-quiet text-risk-foreground",
};

function Avatar({ initials, className = "" }: { initials: string; className?: string }) {
  return (
    <span
      className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-xs font-medium text-sidebar-primary-foreground ${className}`}
    >
      {initials}
    </span>
  );
}

/* ── Loading skeleton ───────────────────────────────────────────────────────── */
function DashboardSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[18.5rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
      <div className="flex flex-col gap-6">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    </div>
  );
}

export default function ApprovalsPage() {
  const router = useRouter();
  const { requests } = useApprovals();
  const [loading, setLoading] = React.useState(true);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [comment, setComment] = React.useState("");

  React.useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, []);

  // Keep a valid selection as the queue loads/changes — prefer something still
  // pending (and Germany's live request first).
  React.useEffect(() => {
    if (requests.length === 0) {
      setSelectedId(null);
      return;
    }
    if (requests.some((r) => r.id === selectedId)) return;
    const first =
      requests.find((r) => r.status === "pending" && r.code === "de") ??
      requests.find((r) => r.status === "pending") ??
      requests[0];
    setSelectedId(first.id);
  }, [requests, selectedId]);

  const selected = requests.find((r) => r.id === selectedId) ?? null;

  function select(id: string) {
    setSelectedId(id);
    setComment("");
  }

  function decide(action: "approved" | "changes_requested") {
    if (!selected) return;
    if (action === "changes_requested" && !comment.trim()) {
      toast.error("Add a note", {
        description: "Let the expert know what needs to change before you send it back.",
      });
      return;
    }
    decideApproval(selected.id, action, comment);
    if (action === "approved") {
      toast.success("Approved", {
        description: `${selected.country} · ${selected.stepLabel}`,
        icon: doneIcon,
      });
    } else {
      toast("Sent back for changes", {
        description: `${selected.country} · ${selected.stepLabel}`,
        icon: doneIcon,
      });
    }
    setComment("");
    if (selected.returnHref) router.push(selected.returnHref);
  }

  // Queue-level tallies for the stat row.
  const total = requests.length;
  const pending = requests.filter((r) => r.status === "pending").length;
  const approved = requests.filter((r) => r.status === "approved").length;
  const changes = requests.filter((r) => r.status === "changes_requested").length;

  return (
    <SidebarProvider>
      <AppSidebar active="approvals" persona="approver" />
      <SidebarInset className="bg-background">
        <Toaster />

        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="text-muted-foreground [&_svg]:size-5!" />
              <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <ClipboardCheck className="size-4 text-primary" /> Approvals
                </span>
                <ChevronRight className="size-3.5" />
                <span>Queue</span>
                {selected ? (
                  <>
                    <ChevronRight className="size-3.5" />
                    <span className="text-foreground">{selected.country}</span>
                  </>
                ) : null}
              </nav>
            </div>
            {/* The seat you're reviewing from — makes the role switch visible. */}
            <div className="hidden items-center gap-2.5 rounded-full border border-brand-edge bg-brand-quiet px-3 py-1.5 sm:flex">
              <Avatar initials={APPROVER.initials} className="size-7" />
              <div className="leading-tight">
                <div className="text-xs font-medium text-foreground">Reviewing as {APPROVER.name}</div>
                <div className="text-[11px] text-muted-foreground">{APPROVER.title}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-7 sm:px-8">
          {loading ? (
            <DashboardSkeleton />
          ) : requests.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
              <Inbox className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Nothing is waiting for approval.</p>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[18.5rem_minmax(0,1fr)]">
              {/* Queue */}
              <aside className="flex flex-col gap-3 lg:sticky lg:top-24 lg:self-start">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Queue
                  </span>
                  <span className="text-xs text-muted-foreground">{pending} pending</span>
                </div>
                {requests.map((r) => (
                  <QueueCard
                    key={r.id}
                    request={r}
                    active={r.id === selectedId}
                    onSelect={() => select(r.id)}
                  />
                ))}
              </aside>

              {/* Detail + rail */}
              {selected ? (
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
                  <RequestDetail
                    key={selected.id}
                    request={selected}
                    comment={comment}
                    setComment={setComment}
                    onApprove={() => decide("approved")}
                    onRequestChanges={() => decide("changes_requested")}
                    stats={{ total, pending, approved, changes }}
                  />
                  <RightRail request={selected} />
                </div>
              ) : null}
            </div>
          )}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

/* ── Queue card ─────────────────────────────────────────────────────────────── */
function QueueCard({
  request,
  active,
  onSelect,
}: {
  request: ApprovalRequest;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? "true" : undefined}
      className={`flex w-full flex-col gap-2 rounded-xl border px-4 py-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 ${
        active
          ? "border-primary bg-brand-quiet/60"
          : "border-border bg-card hover:border-primary/40 hover:bg-muted/40"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">{request.country}</span>
        <Badge variant={STATUS_META[request.status].badge}>
          {STATUS_META[request.status].label}
        </Badge>
      </div>
      <span className="text-xs text-muted-foreground">
        Step {request.step} · {request.stepLabel}
      </span>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">{request.submittedBy.name}</span>
        <span className="shrink-0">{fmtWhen(request.submittedAt)}</span>
      </div>
    </button>
  );
}

/* ── Stat tile ──────────────────────────────────────────────────────────────── */
function StatTile({
  icon: Icon,
  label,
  value,
  total,
  tone,
}: {
  icon: typeof ListChecks;
  label: string;
  value: number;
  total: number;
  tone: Tone;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2.5">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${TONE_SOFT[tone]}`}>
          <Icon className="size-4" />
        </span>
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <span className="text-2xl font-semibold text-foreground" data-numeric>
        {value}
      </span>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${TONE_FILL[tone]}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ── Review-progress track ──────────────────────────────────────────────────── */
type StepState = "done" | "current" | "upcoming" | "risk";

function ProgressStepper({ request }: { request: ApprovalRequest }) {
  const { status, decision } = request;
  const reviewed = status !== "pending";
  const steps: { label: string; sub: string; state: StepState }[] = [
    { label: "Submitted", sub: fmtWhen(request.submittedAt), state: "done" },
    {
      label: "In review",
      sub: reviewed ? "Reviewed" : "Awaiting your decision",
      state: reviewed ? "done" : "current",
    },
    {
      label:
        status === "approved" ? "Approved" : status === "changes_requested" ? "Changes requested" : "Decision",
      sub: decision ? fmtWhen(decision.at) : "Pending",
      state: status === "approved" ? "done" : status === "changes_requested" ? "risk" : "upcoming",
    },
  ];

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <h3 className="mb-5 text-sm font-semibold text-foreground">Review progress</h3>
      <div className="flex items-start">
        {steps.map((s, i) => {
          const dot =
            s.state === "done"
              ? "border-transparent bg-settled text-white"
              : s.state === "risk"
                ? "border-transparent bg-risk text-white"
                : s.state === "current"
                  ? "border-attention-edge bg-attention-quiet text-attention-foreground"
                  : "border-border bg-muted text-muted-foreground";
          // The connector to the NEXT step is "reached" when this step is settled.
          const reached = s.state === "done" || s.state === "risk";
          return (
            <React.Fragment key={s.label}>
              <div className="flex min-w-0 flex-1 flex-col items-center text-center">
                <span
                  className={`flex size-9 items-center justify-center rounded-full border ${dot}`}
                >
                  {s.state === "done" ? (
                    <Check className="size-4" />
                  ) : s.state === "risk" ? (
                    <CornerUpLeft className="size-4" />
                  ) : s.state === "current" ? (
                    <Clock className="size-4" />
                  ) : (
                    <Lock className="size-3.5" />
                  )}
                </span>
                <span className="mt-2 text-sm font-medium text-foreground">{s.label}</span>
                <span className="text-xs text-muted-foreground">{s.sub}</span>
              </div>
              {i < steps.length - 1 ? (
                <div className="mt-[1.1rem] h-0.5 flex-1 rounded-full bg-border">
                  <div className={`h-full rounded-full ${reached ? "bg-settled" : "bg-transparent"}`} />
                </div>
              ) : null}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

/* ── Request detail (centre column) ─────────────────────────────────────────── */
function RequestDetail({
  request,
  comment,
  setComment,
  onApprove,
  onRequestChanges,
  stats,
}: {
  request: ApprovalRequest;
  comment: string;
  setComment: (v: string) => void;
  onApprove: () => void;
  onRequestChanges: () => void;
  stats: { total: number; pending: number; approved: number; changes: number };
}) {
  const decided = request.status !== "pending";
  const meta = STATUS_META[request.status];

  return (
    <div className="flex flex-col gap-6">
      {/* Header card */}
      <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-foreground">{request.stepLabel}</h1>
              <Badge variant={meta.badge}>{meta.label}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {request.country} · Step {request.step} ·{" "}
              {decided
                ? `${meta.label} by you`
                : "Awaiting your sign-off before the step can continue."}
            </p>
          </div>
          {decided ? (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
              <span className={`flex size-6 items-center justify-center rounded-full ${TONE_SOFT[meta.tone]}`}>
                {request.status === "approved" ? <Check className="size-3.5" /> : <CornerUpLeft className="size-3.5" />}
              </span>
              {meta.label}
            </div>
          ) : (
            <div className="flex gap-2.5">
              <Button
                variant="outline"
                onClick={onRequestChanges}
                className="border-risk-edge text-risk-foreground hover:bg-risk-quiet hover:text-risk-foreground"
              >
                <CornerUpLeft /> Request changes
              </Button>
              <Button onClick={onApprove}>
                <Check /> Approve
              </Button>
            </div>
          )}
        </div>

        {/* Requester + meta cells */}
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/30 p-4 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar initials={request.submittedBy.initials} className="size-10" />
            <div className="min-w-0">
              <div className="text-sm">
                <span className="font-medium text-foreground">{request.submittedBy.name}</span>{" "}
                <span className="text-muted-foreground">submitted this step</span>
              </div>
              <div className="truncate text-xs text-muted-foreground">{request.summary}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:w-auto">
            <MetaCell label="Submitted on" value={fmtWhen(request.submittedAt)} />
            <MetaCell label="Step" value={`Step ${request.step}`} />
            <MetaCell label="For approval" value={`${request.returnTypesCount} return types`} />
          </div>
        </div>
      </div>

      {/* Queue stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={ListChecks} label="In queue" value={stats.total} total={stats.total} tone="neutral" />
        <StatTile icon={Clock} label="Pending" value={stats.pending} total={stats.total} tone="attention" />
        <StatTile icon={CircleCheck} label="Approved" value={stats.approved} total={stats.total} tone="settled" />
        <StatTile icon={CornerUpLeft} label="Changes requested" value={stats.changes} total={stats.total} tone="risk" />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="review" className="gap-5">
        <TabsList>
          <TabsTrigger value="review">Review</TabsTrigger>
          <TabsTrigger value="items">Items (1)</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        {/* Review */}
        <TabsContent value="review" className="flex flex-col gap-6">
          <ProgressStepper request={request} />

          <div className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
              <span className="text-sm font-semibold text-foreground">
                {request.stepLabel} review
              </span>
              <Badge variant={meta.badge}>{meta.label}</Badge>
            </div>

            {decided ? (
              <div className="flex flex-col gap-3 p-5">
                <div className="flex items-center gap-3">
                  <Avatar initials={(request.decision?.by ?? APPROVER).initials} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-foreground">
                      {request.status === "approved" ? "Approved" : "Changes requested"} by{" "}
                      {(request.decision?.by ?? APPROVER).name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {request.decision ? fmtWhen(request.decision.at) : ""}
                    </div>
                  </div>
                </div>
                {request.decision?.comment ? (
                  <p className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground">
                    &ldquo;{request.decision.comment}&rdquo;
                  </p>
                ) : null}
                {request.returnHref ? (
                  <Button variant="outline" className="w-fit" asChild>
                    <Link href={request.returnHref}>
                      <CornerUpLeft /> Back to the step
                    </Link>
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col gap-4 p-5">
                {/* Reviewer row */}
                <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-3">
                  <Avatar initials={APPROVER.initials} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-foreground">{APPROVER.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {APPROVER.title} · Pending your review
                    </div>
                  </div>
                  <Badge variant="attention">Pending</Badge>
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="review-comment" className="text-sm font-medium text-foreground">
                    Comments
                    <span className="ml-1 font-normal text-muted-foreground">
                      (required to request changes)
                    </span>
                  </label>
                  <Textarea
                    id="review-comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={`Leave a note for ${request.submittedBy.name.split(" ")[0]}…`}
                    className="min-h-24 resize-y"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Mail className="size-3.5 shrink-0" /> {request.submittedBy.name} is notified either way.
                  </p>
                  <div className="flex items-center gap-2.5">
                    <Button
                      variant="outline"
                      onClick={onRequestChanges}
                      className="border-risk-edge text-risk-foreground hover:bg-risk-quiet hover:text-risk-foreground"
                    >
                      <CornerUpLeft /> Request changes
                    </Button>
                    <Button onClick={onApprove}>
                      <Check /> Approve
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Items */}
        <TabsContent value="items" className="flex flex-col gap-3">
          <div className="rounded-xl border border-border bg-card">
            <div className="flex items-center gap-3 border-b border-border px-5 py-3.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-quiet text-primary">
                <Layers className="size-[1.125rem]" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-foreground">
                  {request.country} · Onboarding
                </div>
                <div className="text-xs text-muted-foreground">1 item for approval</div>
              </div>
            </div>
            <div className="flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <FileText className="size-5 shrink-0 text-muted-foreground" />
                  <div>
                    <div className="text-sm font-medium text-foreground">{request.stepLabel}</div>
                    <div className="text-xs text-muted-foreground">{request.summary}</div>
                  </div>
                </div>
                {request.viewHref ? (
                  <a
                    href={request.viewHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-primary outline-none hover:bg-brand-quiet focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <Eye className="size-3.5" /> View step {request.step} (read-only)
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Activity */}
        <TabsContent value="activity">
          <div className="rounded-xl border border-border bg-card p-5">
            <ActivityFeed request={request} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MetaCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-sm font-medium text-foreground">{value}</div>
    </div>
  );
}

/* ── Right rail ─────────────────────────────────────────────────────────────── */
function RightRail({ request }: { request: ApprovalRequest }) {
  const meta = STATUS_META[request.status];
  const reviewed = request.status !== "pending";
  return (
    <aside className="flex flex-col gap-6 xl:sticky xl:top-24 xl:self-start">
      {/* Status */}
      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-4 text-sm font-semibold text-foreground">Status</h3>
        <ol className="flex flex-col gap-4">
          <StatusRow done label="Submitted" sub={fmtWhen(request.submittedAt)} />
          <StatusRow
            done={reviewed}
            current={!reviewed}
            label="In review"
            sub={reviewed ? "Reviewed" : "Awaiting your decision"}
          />
          <StatusRow
            done={request.status === "approved"}
            risk={request.status === "changes_requested"}
            label={meta.label}
            sub={request.decision ? fmtWhen(request.decision.at) : "Pending"}
            last
          />
        </ol>
      </div>

      {/* Details */}
      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-4 text-sm font-semibold text-foreground">Request details</h3>
        <dl className="flex flex-col gap-3 text-sm">
          <DetailRow label="Country" value={request.country} />
          <DetailRow label="Step" value={`Step ${request.step} · ${request.stepLabel}`} />
          <DetailRow label="Return types" value={String(request.returnTypesCount)} />
          <DetailRow label="Submitted by" value={request.submittedBy.name} />
          <DetailRow label="Submitted" value={fmtWhen(request.submittedAt)} />
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <Badge variant={meta.badge}>{meta.label}</Badge>
            </dd>
          </div>
        </dl>
        {request.viewHref ? (
          <Button variant="outline" className="mt-4 w-full" asChild>
            <a href={request.viewHref} target="_blank" rel="noreferrer">
              <Eye /> View step {request.step}
            </a>
          </Button>
        ) : null}
      </div>

      {/* Activity */}
      <div className="rounded-xl border border-border bg-card p-5">
        <h3 className="mb-4 text-sm font-semibold text-foreground">Activity</h3>
        <ActivityFeed request={request} />
      </div>
    </aside>
  );
}

function StatusRow({
  label,
  sub,
  done,
  current,
  risk,
  last,
}: {
  label: string;
  sub: string;
  done?: boolean;
  current?: boolean;
  risk?: boolean;
  last?: boolean;
}) {
  const dot = done
    ? "bg-settled text-white"
    : risk
      ? "bg-risk text-white"
      : current
        ? "bg-attention-quiet text-attention-foreground"
        : "bg-muted text-muted-foreground";
  return (
    <li className="relative flex gap-3">
      {!last ? <span className="absolute left-[0.6875rem] top-6 h-[calc(100%+0.25rem)] w-px bg-border" /> : null}
      <span className={`z-10 flex size-[1.375rem] shrink-0 items-center justify-center rounded-full ${dot}`}>
        {done ? (
          <Check className="size-3.5" />
        ) : risk ? (
          <CornerUpLeft className="size-3" />
        ) : current ? (
          <Clock className="size-3" />
        ) : (
          <Lock className="size-3" />
        )}
      </span>
      <div className="flex flex-col pb-1">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <span className="text-xs text-muted-foreground">{sub}</span>
      </div>
    </li>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="truncate text-right font-medium text-foreground">{value}</dd>
    </div>
  );
}

/* The submit → decision trail, newest first. */
function ActivityFeed({ request }: { request: ApprovalRequest }) {
  const events = [
    {
      who: request.submittedBy,
      text: "submitted this step for approval",
      at: request.submittedAt,
    },
    ...(request.decision
      ? [
          {
            who: request.decision.by,
            text: request.status === "approved" ? "approved this step" : "requested changes",
            at: request.decision.at,
          },
        ]
      : []),
  ].reverse();

  return (
    <ol className="flex flex-col gap-4">
      {events.map((e, i) => (
        <li key={i} className="flex gap-3">
          <Avatar initials={e.who.initials} className="size-8 text-[11px]" />
          <div className="min-w-0 flex-1">
            <div className="text-sm text-foreground">
              <span className="font-medium">{e.who.name}</span>{" "}
              <span className="text-muted-foreground">{e.text}</span>
            </div>
            <div className="text-xs text-muted-foreground">{fmtWhen(e.at)}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
