"use client";

import * as React from "react";
import Link from "next/link";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  ChevronRight,
  ChevronLeft,
  MessageSquare,
  Check,
  Clock,
  RotateCcw,
  Minus,
} from "lucide-react";
import {
  APPROVER,
  APPROVABLE_STEPS,
  type ApprovalRequest,
  type ApprovalStatus,
  useApprovals,
  fmtWhen,
} from "@/lib/approvals";

/* ───────────────────────────────────────────────────────────────────────────
   Approval progress — the expert's side of the hand-off.

   Submitting a step for sign-off doesn't take the expert out of the flow; the
   step keeps waiting while they work on the next. This is where they keep a
   check on it: every step that goes through review, its standing, and — once the
   approver decides — the note they left. Reads the same shared store the
   Approvals dashboard writes to, so an approval or a sent-back change shows up
   here the moment it happens.

   Built on the ATLAS list pattern (the Countries index): black-and-white chrome,
   the bordered zebra table, Badge for the status (the alert layer — attention
   waiting, settled approved, risk changes, neutral not-sent), purple reserved
   for the link accent on hover.
   ─────────────────────────────────────────────────────────────────────────── */

type StepState = "none" | ApprovalStatus;

const STATE_META: Record<
  StepState,
  { label: string; variant: "outline" | "attention" | "settled" | "risk"; icon: React.ReactNode }
> = {
  none: { label: "Not sent yet", variant: "outline", icon: <Minus /> },
  pending: { label: "Waiting for review", variant: "attention", icon: <Clock /> },
  rejected: { label: "Sent back", variant: "risk", icon: <RotateCcw /> },
  edit_requested: { label: "Edit requested", variant: "attention", icon: <Clock /> },
  approved: { label: "Approved", variant: "settled", icon: <Check /> },
};

type Country = { code: string; name: string };

export function ProgressView({ country }: { country: Country }) {
  const { requests } = useApprovals();

  // This country's approvable steps, paired with their live request (if any).
  const rows = APPROVABLE_STEPS.map((s) => ({
    ...s,
    request: requests.find((r) => r.id === `${country.code}:step${s.step}`),
  }));

  const total = rows.length;
  const approved = rows.filter((r) => r.request?.status === "approved").length;
  const pct = total ? Math.round((approved / total) * 100) : 0;

  // The most recent submission across the country's steps — "Sent by …, when".
  const lastSent = rows
    .map((r) => r.request)
    .filter((r): r is ApprovalRequest => !!r)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];

  // Which rows have their reviewer note expanded (only rows that have one).
  const [open, setOpen] = React.useState<Set<number>>(new Set());
  const toggle = (step: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(step) ? next.delete(step) : next.add(step);
      return next;
    });

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset>
        <div className="px-5 py-6 sm:px-8 lg:px-10">
          <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6">
            {/* Back to where they came from — Step 4, where the waiting pop-up
                reopens on arrival (the step is still pending). `jump` skips the
                step's opening animation so the pop-up shows straight away. */}
            <Link
              href={`/countries/${country.code}/rules?jump=1`}
              className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ChevronLeft className="size-4" />
              Back to the step
            </Link>

            {/* Breadcrumb */}
            <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Link href="/countries" className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50">
                Countries
              </Link>
              <ChevronRight className="size-3.5" />
              <Link
                href={`/countries/${country.code}/rules`}
                className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {country.name}
              </Link>
              <ChevronRight className="size-3.5" />
              <span className="text-foreground">Approval</span>
            </nav>

            {/* Header — title + the review-progress summary */}
            <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex max-w-2xl flex-col gap-1.5">
                <h1 className="text-2xl">Approval</h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Each step is reviewed on its own, so you can keep working while it waits. Read the
                  reviewer&rsquo;s comments here, open a step to change it, then send it again.
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                <span className="text-sm font-medium text-foreground" data-numeric>
                  {approved} of {total} steps approved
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
            </header>

            {/* Steps */}
            <div className="flex flex-col gap-3">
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
                      const state: StepState = r.request?.status ?? "none";
                      const meta = STATE_META[state];
                      // The reviewer's note comes off the latest decision message.
                      const decision = r.request?.messages
                        ?.slice()
                        .reverse()
                        .find((m) => m.kind === "approved" || m.kind === "rejected");
                      const note = decision?.body?.trim();
                      const by = decision?.by ?? r.request?.decidedBy ?? APPROVER;
                      const isOpen = open.has(r.step);
                      const editHref = `/countries/${country.code}/${r.route}?jump=1`;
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
                              {/* Disclosure — only where there's a comment to reveal.
                                  Expands in place; it does NOT leave the page (opening
                                  the step to edit it is the step title's job). */}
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
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
