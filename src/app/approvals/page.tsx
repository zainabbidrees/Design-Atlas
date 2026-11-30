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
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "cn";
import { type Confidence } from "@/components/confidence";
import {
  Check,
  CheckCheck,
  X,
  Undo2,
  MessageSquarePlus,
  Eye,
  Inbox,
  Globe,
  Calendar,
  Clock,
  User,
  ScrollText,
  TriangleAlert,
  ArrowRight,
  FileText,
  Boxes,
} from "lucide-react";
import {
  APPROVER,
  type ApprovalRequest,
  type ApprovalItem,
  type ItemStatus,
  useApprovals,
  decideItem,
  reopenItem,
  approveRemaining,
  fmtWhen,
} from "@/lib/approvals";

/* ───────────────────────────────────────────────────────────────────────────
   Approvals — the approver's workspace.

   Laid out as a dashboard: a welcome + quick actions up top, then the review
   queue (the submissions waiting, which double as the filter), then the actual
   things to sign off as cards, with a progress rail down the side. An expert
   submits a step from the wizard and its items land here; Elena approves a thing
   (a note is optional) or rejects it (a note is required so the expert knows
   what to fix). Each status is said once, on the card it belongs to; the rail
   carries the running totals. ATLAS language: black-and-white chrome, purple for
   the primary action, the alert layer (settled / attention / risk) for meaning.
   ─────────────────────────────────────────────────────────────────────────── */

/* Category label + grouping for a step. */
function kindLabel(req: ApprovalRequest): string {
  if (req.step === 2) return "Return type";
  if (req.step === 4) return "Box mapping";
  return req.stepLabel;
}
function kindGroup(req: ApprovalRequest): string {
  if (req.step === 2) return "Return Types";
  if (req.step === 4) return "Box Mapping";
  return req.stepLabel;
}
function kindIcon(req: ApprovalRequest): typeof FileText {
  if (req.step === 2) return FileText;
  if (req.step === 4) return Boxes;
  return FileText;
}

/* Confidence → the dot + pill a pending card leads with. */
const CONF: Record<Confidence, { dot: string; pill: string; label: string }> = {
  high: { dot: "bg-settled", pill: "bg-settled-quiet text-settled-foreground", label: "High confidence" },
  medium: { dot: "bg-attention", pill: "bg-attention-quiet text-attention-foreground", label: "Medium confidence" },
  low: { dot: "bg-risk", pill: "bg-risk-quiet text-risk-foreground", label: "Needs review" },
};

type Card = { req: ApprovalRequest; item: ApprovalItem };
const confRank: Record<Confidence | "none", number> = { low: 0, medium: 1, high: 2, none: 3 };
const statusRank: Record<ItemStatus, number> = { pending: 0, rejected: 1, approved: 1 };
const isLowPending = (i: ApprovalItem) => i.status === "pending" && i.confidence === "low";

export default function ApprovalsPage() {
  const { requests } = useApprovals();
  const [loading, setLoading] = React.useState(true);
  const [now, setNow] = React.useState<Date | null>(null);
  const [focusId, setFocusId] = React.useState<string>("all"); // which submission to show
  const [onlyFlagged, setOnlyFlagged] = React.useState(false); // "Needs review" shortcut
  const cardsRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setNow(new Date());
      setLoading(false);
    }, 400);
    return () => clearTimeout(t);
  }, []);

  // Keep the focus valid as the queue changes — derived, not stored, so a
  // submission vanishing never needs a setState-in-effect.
  const validFocus = focusId === "all" || requests.some((r) => r.id === focusId) ? focusId : "all";

  const allItems = requests.flatMap((r) => r.items);
  const pendingItems = allItems.filter((i) => i.status === "pending").length;
  const approvedItems = allItems.filter((i) => i.status === "approved").length;
  const rejectedItems = allItems.filter((i) => i.status === "rejected").length;
  const reviewedItems = approvedItems + rejectedItems;
  const lowPending = allItems.filter(isLowPending).length;

  const focused = validFocus === "all" ? requests : requests.filter((r) => r.id === validFocus);
  const cards: Card[] = focused
    .flatMap((r) => r.items.map((item) => ({ req: r, item })))
    .filter((c) => !onlyFlagged || isLowPending(c.item))
    .sort((a, b) => {
      const s = statusRank[a.item.status] - statusRank[b.item.status];
      if (s !== 0) return s;
      return confRank[a.item.confidence ?? "none"] - confRank[b.item.confidence ?? "none"];
    });

  function scrollToCards() {
    requestAnimationFrame(() => cardsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }
  function focusSubmission(id: string) {
    setOnlyFlagged(false);
    setFocusId((cur) => (cur === id ? "all" : id));
    scrollToCards();
  }
  function approveAll() {
    const targets = requests.filter((r) => r.items.some((i) => i.status === "pending"));
    targets.forEach((r) => approveRemaining(r.id));
    toast.success(`Approved ${pendingItems} item${pendingItems === 1 ? "" : "s"}`);
  }
  function showFlagged() {
    setFocusId("all");
    setOnlyFlagged(true);
    scrollToCards();
  }

  return (
    <SidebarProvider>
      <AppSidebar active="approvals" persona="approver" />
      <SidebarInset className="bg-background">
        <Toaster />

        {/* Slim top bar */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex w-full max-w-[78rem] items-center justify-between gap-4 px-5 py-3 sm:px-8">
            <SidebarTrigger className="text-muted-foreground [&_svg]:size-5!" />
            <div className="flex items-center gap-2.5 rounded-full border border-brand-edge bg-brand-quiet px-3 py-1.5">
              <span className="flex size-7 items-center justify-center rounded-full bg-sidebar-primary text-xs font-medium text-sidebar-primary-foreground">
                {APPROVER.initials}
              </span>
              <div className="hidden leading-tight sm:block">
                <div className="text-xs font-medium text-foreground">Reviewing as {APPROVER.name}</div>
                <div className="text-[11px] text-muted-foreground">{APPROVER.title}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[78rem] flex-1 px-5 py-8 sm:px-8">
          {loading ? (
            <DashSkeleton />
          ) : requests.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
              {/* ── Main column ─────────────────────────────────────────── */}
              <div className="flex min-w-0 flex-col gap-6">
                {/* Welcome */}
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Welcome,</p>
                  <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                    {APPROVER.name}
                  </h1>
                  <p className="mt-2 text-muted-foreground">
                    {now
                      ? now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
                      : " "}
                    {pendingItems > 0 ? (
                      <>
                        {" · "}
                        <span className="font-medium text-foreground" data-numeric>
                          {pendingItems}
                        </span>{" "}
                        thing{pendingItems === 1 ? "" : "s"} to review
                      </>
                    ) : (
                      " · all caught up"
                    )}
                  </p>
                </div>

                {/* Review queue — the overall task, and the filter */}
                <ReviewQueue
                  requests={requests}
                  focusId={validFocus}
                  onFocus={focusSubmission}
                  onViewAll={() => {
                    setFocusId("all");
                    setOnlyFlagged(false);
                  }}
                />

                {/* The things to sign off */}
                <section ref={cardsRef} className="scroll-mt-20">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold text-foreground">
                      {onlyFlagged
                        ? "Flagged for review"
                        : validFocus === "all"
                          ? "Everything to review"
                          : `${focused[0]?.country} · ${kindGroup(focused[0] ?? requests[0])}`}
                      <span className="ml-2 text-muted-foreground" data-numeric>
                        {cards.length}
                      </span>
                    </h2>
                    {(onlyFlagged || validFocus !== "all") && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground"
                        onClick={() => {
                          setFocusId("all");
                          setOnlyFlagged(false);
                        }}
                      >
                        View all
                      </Button>
                    )}
                  </div>

                  {cards.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border py-16 text-center">
                      <CheckCheck className="size-6 text-settled" />
                      <p className="text-sm text-muted-foreground">Nothing here right now.</p>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {cards.map(({ req, item }) => (
                        <ApprovalCard key={`${req.id}:${item.id}`} req={req} item={item} />
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* ── Side column ─────────────────────────────────────────── */}
              <aside className="flex flex-col gap-6 lg:sticky lg:top-20">
                <QuickActions
                  pendingItems={pendingItems}
                  lowPending={lowPending}
                  onApproveAll={approveAll}
                  onShowFlagged={showFlagged}
                />
                <ProgressRail
                  total={allItems.length}
                  reviewed={reviewedItems}
                  pending={pendingItems}
                  approved={approvedItems}
                  rejected={rejectedItems}
                  pendingByConf={{
                    high: allItems.filter((i) => i.status === "pending" && i.confidence === "high").length,
                    medium: allItems.filter((i) => i.status === "pending" && i.confidence === "medium").length,
                    low: lowPending,
                  }}
                />
              </aside>
            </div>
          )}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

/* ── Review queue (the overall task + filter) ───────────────────────────────── */
function ReviewQueue({
  requests,
  focusId,
  onFocus,
  onViewAll,
}: {
  requests: ApprovalRequest[];
  focusId: string;
  onFocus: (id: string) => void;
  onViewAll: () => void;
}) {
  const pendingSubs = requests.filter((r) => r.status === "pending").length;
  return (
    <section className="rounded-2xl border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Your review queue</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {pendingSubs > 0
              ? `${pendingSubs} submission${pendingSubs === 1 ? "" : "s"} waiting — pick one to review, or scroll the cards below.`
              : "Every submission has been reviewed."}
          </p>
        </div>
        {focusId !== "all" ? (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onViewAll}>
            View all
          </Button>
        ) : null}
      </div>
      <ul className="divide-y divide-border">
        {requests.map((r) => {
          const Icon = kindIcon(r);
          const pending = r.items.filter((i) => i.status === "pending").length;
          const total = r.items.length;
          const reviewed = total - pending;
          const pct = total > 0 ? Math.round((reviewed / total) * 100) : 0;
          const done = pending === 0;
          const active = focusId === r.id;
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onFocus(r.id)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex w-full items-center gap-4 px-5 py-4 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
                  active ? "bg-brand-quiet/50" : "hover:bg-muted/40",
                )}
              >
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    done ? "bg-settled-quiet text-settled-foreground" : "bg-muted text-foreground",
                  )}
                >
                  {done ? <Check className="size-5" /> : <Icon className="size-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">
                      {r.country} · {kindGroup(r)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full", done ? "bg-settled" : "bg-primary")}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {done ? (
                        "All reviewed"
                      ) : (
                        <>
                          <span data-numeric>{pending}</span> of <span data-numeric>{total}</span> to review
                        </>
                      )}
                    </span>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
                  {done ? "Revisit" : "Review"} <ArrowRight className="size-4" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ── Quick actions ──────────────────────────────────────────────────────────── */
function QuickActions({
  pendingItems,
  lowPending,
  onApproveAll,
  onShowFlagged,
}: {
  pendingItems: number;
  lowPending: number;
  onApproveAll: () => void;
  onShowFlagged: () => void;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="mb-4 text-sm font-semibold text-foreground">Quick actions</h2>
      <div className="grid grid-cols-2 gap-2">
        <ActionButton icon={CheckCheck} label="Approve all" sub={`${pendingItems} pending`} onClick={onApproveAll} disabled={pendingItems === 0} />
        <ActionButton
          icon={TriangleAlert}
          label="Needs review"
          sub={lowPending > 0 ? `${lowPending} flagged` : "None flagged"}
          onClick={onShowFlagged}
          disabled={lowPending === 0}
        />
        <ActionButton icon={ScrollText} label="Audit log" sub="See history" href="/audit" />
        <ActionButton icon={Globe} label="Countries" sub="Back to work" href="/countries" />
      </div>
    </section>
  );
}

function ActionButton({
  icon: Icon,
  label,
  sub,
  onClick,
  href,
  disabled,
}: {
  icon: typeof Globe;
  label: string;
  sub: string;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
}) {
  const inner = (
    <>
      <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-foreground transition-colors group-hover/qa:bg-brand-quiet group-hover/qa:text-primary">
        <Icon className="size-[1.125rem]" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-foreground">{label}</span>
        <span className="block truncate text-xs text-muted-foreground">{sub}</span>
      </span>
    </>
  );
  const cls =
    "group/qa flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 text-left outline-none transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50";
  if (href) {
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {inner}
    </button>
  );
}

/* ── Progress rail ──────────────────────────────────────────────────────────── */
function ProgressRail({
  total,
  reviewed,
  pending,
  approved,
  rejected,
  pendingByConf,
}: {
  total: number;
  reviewed: number;
  pending: number;
  approved: number;
  rejected: number;
  pendingByConf: Record<Confidence, number>;
}) {
  const pct = total > 0 ? Math.round((reviewed / total) * 100) : 0;
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-foreground">Review progress</h2>
        <span className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground" data-numeric>
            {reviewed}
          </span>
          <span data-numeric>/{total}</span>
        </span>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-settled transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        <span data-numeric>{pct}%</span> reviewed
        {pending > 0 ? (
          <>
            {" · "}
            <span data-numeric>{pending}</span> left
          </>
        ) : null}
      </p>

      <div className="mt-5 flex flex-col gap-2.5">
        <RailRow dot="bg-attention" label="Pending" n={pending} />
        <RailRow dot="bg-settled" label="Approved" n={approved} />
        <RailRow dot="bg-risk" label="Sent back" n={rejected} />
      </div>

      {pending > 0 ? (
        <>
          <div className="my-4 h-px bg-border" />
          <h3 className="mb-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">Still to review</h3>
          <div className="flex flex-col gap-2.5">
            <RailRow dot="bg-settled" label="High confidence" n={pendingByConf.high} muted />
            <RailRow dot="bg-attention" label="Medium confidence" n={pendingByConf.medium} muted />
            <RailRow dot="bg-risk" label="Needs review" n={pendingByConf.low} muted />
          </div>
        </>
      ) : null}
    </section>
  );
}

function RailRow({ dot, label, n, muted }: { dot: string; label: string; n: number; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="inline-flex items-center gap-2 text-sm">
        <span className={cn("size-1.5 rounded-full", dot)} aria-hidden />
        <span className={muted ? "text-muted-foreground" : "text-foreground"}>{label}</span>
      </span>
      <span className={cn("text-sm font-semibold", n === 0 && "text-muted-foreground/60")} data-numeric>
        {n}
      </span>
    </div>
  );
}

/* ── Meta cell ──────────────────────────────────────────────────────────────── */
function Meta({ icon: Icon, children }: { icon: typeof Globe; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {children}
    </span>
  );
}

/* ── Approval card — the unit of review ─────────────────────────────────────── */
function ApprovalCard({ req, item }: { req: ApprovalRequest; item: ApprovalItem }) {
  const [note, setNote] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [needNote, setNeedNote] = React.useState(false);
  const taRef = React.useRef<HTMLTextAreaElement>(null);
  const firstName = req.submittedBy.name.split(" ")[0];

  function approve() {
    decideItem(req.id, item.id, "approved", note);
    toast.success("Approved", { description: item.title });
  }
  function reject() {
    if (!note.trim()) {
      setOpen(true);
      setNeedNote(true);
      requestAnimationFrame(() => taRef.current?.focus());
      return;
    }
    decideItem(req.id, item.id, "rejected", note);
    toast("Sent back", { description: item.title });
  }

  const metaRow = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      <Meta icon={Globe}>{req.country}</Meta>
      <Meta icon={Calendar}>Step {req.step}</Meta>
      <Meta icon={User}>{req.submittedBy.name}</Meta>
      <Meta icon={Clock}>{fmtWhen(req.submittedAt)}</Meta>
      {req.viewHref ? (
        <a
          href={req.viewHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <Eye className="size-3.5 shrink-0" aria-hidden /> View step
        </a>
      ) : null}
    </div>
  );

  // Decided
  if (item.status !== "pending") {
    const approved = item.status === "approved";
    return (
      <article
        className={cn(
          "flex flex-col rounded-2xl border bg-card p-5",
          approved ? "border-settled-edge bg-settled-quiet/20" : "border-risk-edge bg-risk-quiet/20",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className={cn("size-2 rounded-full", approved ? "bg-settled" : "bg-risk")} aria-hidden />
            {kindLabel(req)}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
              approved ? "bg-settled text-white" : "bg-risk text-white",
            )}
          >
            {approved ? <Check className="size-3" /> : <X className="size-3" />}
            {approved ? "Approved" : "Sent back"}
          </span>
        </div>
        <h3 className="mt-3 text-[15px] font-semibold text-foreground">{item.title}</h3>
        {item.note ? (
          <p className="mt-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
            {item.note}
          </p>
        ) : null}
        <div className="mt-4">{metaRow}</div>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/70 pt-4">
          <span className="text-xs text-muted-foreground">
            {approved ? "Approved" : "Sent back"} by {(item.decidedBy ?? APPROVER).name}
            {item.decidedAt ? ` · ${fmtWhen(item.decidedAt)}` : ""}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              reopenItem(req.id, item.id);
              setNote("");
              setOpen(false);
              setNeedNote(false);
            }}
          >
            <Undo2 /> Undo
          </Button>
        </div>
      </article>
    );
  }

  // Pending
  const conf = item.confidence ? CONF[item.confidence] : null;
  return (
    <article className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span className={cn("size-2 rounded-full", conf ? conf.dot : "bg-muted-foreground/40")} aria-hidden />
          {kindLabel(req)}
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
            conf ? conf.pill : "bg-muted text-muted-foreground",
          )}
          title={item.reason}
        >
          {conf ? conf.label : "Pending"}
        </span>
      </div>

      <h3 className="mt-3 text-[15px] font-semibold text-foreground">{item.title}</h3>
      <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
        {item.detail}
        {item.reason ? <span className="text-muted-foreground"> — {item.reason}</span> : null}
      </p>

      <div className="mt-4">{metaRow}</div>

      {open ? (
        <div className="mt-4 flex flex-col gap-1.5">
          <Textarea
            ref={taRef}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              if (e.target.value.trim()) setNeedNote(false);
            }}
            placeholder={`Leave a note for ${firstName}…`}
            aria-invalid={needNote}
            className={cn("min-h-20 resize-y text-sm", needNote && "border-risk focus-visible:ring-risk/40")}
          />
          <p className={cn("text-xs", needNote ? "text-risk-foreground" : "text-muted-foreground")}>
            {needNote ? `Tell ${firstName} what needs to change.` : "Optional on approve · required to reject."}
          </p>
        </div>
      ) : null}

      <div className="mt-5 flex items-center gap-2 border-t border-border pt-4">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={note.trim() ? "Edit note" : "Add a note"}
          aria-pressed={open}
          className={cn("shrink-0 text-muted-foreground", (open || note.trim()) && "text-primary")}
          onClick={() => {
            setOpen((v) => !v);
            if (!open) requestAnimationFrame(() => taRef.current?.focus());
          }}
        >
          <MessageSquarePlus />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={reject}
          className="flex-1 border-risk-edge text-risk-foreground hover:bg-risk-quiet hover:text-risk-foreground"
        >
          <X /> Reject
        </Button>
        <Button size="sm" onClick={approve} className="flex-1">
          <Check /> Approve
        </Button>
      </div>
    </article>
  );
}

/* ── Loading + empty ────────────────────────────────────────────────────────── */
function DashSkeleton() {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="flex flex-col gap-6">
        <Skeleton className="h-12 w-72 rounded-lg" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-56 w-full rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-24 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Inbox className="size-6" />
      </span>
      <p className="text-sm font-medium text-foreground">Nothing is waiting for approval</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        When an expert submits a step for sign-off, its items show up here for you to review.
      </p>
      <Button variant="outline" className="mt-1" asChild>
        <Link href="/countries">Go to countries</Link>
      </Button>
    </div>
  );
}
