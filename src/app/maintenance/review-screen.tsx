"use client";

import * as React from "react";
import {
  ChevronLeft,
  ExternalLink,
  Check,
  Undo2,
  Eye,
  Lock,
  CircleCheck,
  Send,
  Upload,
  Sparkles,
  ArrowRight,
  Layers,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { EmptyState } from "@/components/states/empty-state";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useRole } from "@/lib/approvals";
import {
  useMaintenance,
  decideChange,
  decideAll,
  sendForApproval,
  decideApproval,
  publishRun,
} from "./maint-store";
import { ViewInDepth } from "./view-in-depth";
import {
  AREA_LABEL,
  CHANGE_TYPE_LABEL,
  bumpVersion,
  allDecided,
  acceptedCount,
  needsNewRuleSet,
  validFromLabel,
  fmtDateTime,
  fmtDate,
  type Decision,
  type ChangeType,
  type MaintChange,
} from "./maint-data";

/* R6/R8 — the review screen for one maintenance run. The decided table of
   changes, per-row Accept / Keep original, Accept all / Keep all, the progress
   counter, and the footer that sends for approval, approves/sends back, and
   publishes. Each change's View in depth opens R7. */

export function ReviewScreen({
  code,
  runId,
  onBack,
}: {
  code: string;
  runId: string;
  onBack: () => void;
}) {
  const store = useMaintenance();
  const [role] = useRole();
  const [depthId, setDepthId] = React.useState<string | null>(null);
  // The change whose full AI context is shown in the right-side drawer.
  const [contextOf, setContextOf] = React.useState<MaintChange | null>(null);
  // Approver's comment for Send back / Approve.
  const [note, setNote] = React.useState("");

  const country = store.countries.find((c) => c.code === code);
  const run = country?.runs.find((r) => r.id === runId);

  // Still loading the store on a deep link — show a quiet placeholder rather than
  // the "not available" message, which would otherwise flash on first paint.
  if (!store.hydrated) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink onBack={onBack} />
        <div className="h-64 animate-pulse rounded-xl border border-border bg-muted/30" />
      </div>
    );
  }

  if (!country || !run) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink onBack={onBack} />
        <p className="text-sm text-muted-foreground">This maintenance run is no longer available.</p>
      </div>
    );
  }

  // A re-check that turned up nothing — no changes to decide, so show that plainly
  // instead of an empty changes table (maint-no-changes).
  if (run.changes.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink onBack={onBack} />
        <EmptyState
          fin="done"
          title="No changes since the last publish"
          description={`This re-check of ${country.name} found nothing to update — ${code.toUpperCase()} is still current at ${country.version}.`}
        />
      </div>
    );
  }

  const isApprover = role === "tax_expert" || role === "admin";
  // A Tax Expert reaching a consultant's run that's waiting on approval acts as
  // the approver; everyone else sees it read-only while it waits.
  const approveMode = !!run.sentForApproval && run.approval === "pending" && isApprover;
  const published = !!run.publishedAt;
  const waiting = !!run.sentForApproval && run.approval === "pending";
  const readOnly = published || (waiting && !approveMode);
  const canDecide = !approveMode && !readOnly;

  const everyDecided = allDecided(run);
  const accepted = acceptedCount(run);

  // R8 state: a consultant's run needs a Tax Expert's approval
  // before it can be published; everyone else publishes directly.
  const needsApproval = role === "consultant";
  const canPublish = everyDecided && accepted > 0 && (!needsApproval || run.approval === "approved");
  const allKept = everyDecided && accepted === 0;
  const canSend = needsApproval && everyDecided && accepted > 0 && run.approval !== "approved";
  const statusMsg = !everyDecided
    ? "Decide every change to continue."
    : needsApproval && run.approval !== "approved"
      ? "All changes decided — send to an Approver for approval."
      : "All changes decided — ready to publish.";

  // View in depth (R7) replaces the list.
  if (depthId) {
    const change = run.changes.find((c) => c.id === depthId);
    if (change) {
      return (
        <ViewInDepth
          code={code}
          change={change}
          canDecide={canDecide}
          onDecide={(d) => {
            decideChange(code, runId, change.id, d, role);
            setDepthId(null); // back to the list with the decision reflected
          }}
          onBack={() => setDepthId(null)}
        />
      );
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <BackLink onBack={onBack} />

      {/* Header — title + run date on the left, the run's decisions / publish
          actions on the right. */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
              {country.name}
            </h1>
            {readOnly && (
              <Badge variant="neutral" className="gap-1">
                <Lock className="size-3" /> Read-only
              </Badge>
            )}
            {approveMode && (
              <Badge variant="attention" className="gap-1">
                <Eye className="size-3" /> For your approval
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Maintenance run · {fmtDateTime(new Date(run.runAt))}
          </p>
        </div>

        {/* Decisions / publish — the status line and the actions for this state. */}
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            {approveMode ? (
              <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center">
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add a comment (required to send back)…"
                  className="min-h-9 w-full py-2 sm:w-64"
                />
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => {
                      if (!note.trim()) {
                        toast.error("Add a comment to send the run back.");
                        return;
                      }
                      decideApproval(code, runId, "sent-back", role, note.trim());
                      toast.success("Run sent back to the consultant.");
                      onBack();
                    }}
                  >
                    <Undo2 className="size-4" /> Send back
                  </Button>
                  <Button
                    size="sm"
                    className="gap-1.5"
                    onClick={() => {
                      decideApproval(code, runId, "approved", role, note.trim());
                      toast.success("Run approved — ready to publish.");
                      onBack();
                    }}
                  >
                    <Check className="size-4" /> Approve
                  </Button>
                </div>
              </div>
            ) : canDecide && !everyDecided ? (
              <>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5">
                      <Undo2 className="size-4" /> Keep all
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Keep all {run.changes.length} changes as original?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Every change in this run is kept at its original value — nothing from this
                        re-check is applied.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => decideAll(code, runId, "kept", role)}>
                        Keep all
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" className="gap-1.5">
                      <Check className="size-4" /> Accept all
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Accept all {run.changes.length} changes?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Every change in this run is accepted and replaces its original value when you
                        publish.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => decideAll(code, runId, "accepted", role)}>
                        Accept all
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            ) : canDecide && canSend ? (
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  sendForApproval(code, runId, role, note.trim());
                  toast.success("Sent to an Approver for approval.");
                  onBack();
                }}
              >
                <Send className="size-4" /> Send for approval
              </Button>
            ) : canDecide && canPublish ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" className="gap-1.5">
                    <Upload className="size-4" /> Publish
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Publish {code.toUpperCase()} as {bumpVersion(country.version)}?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This applies the accepted changes and bumps {code.toUpperCase()} from{" "}
                      {country.version} to {bumpVersion(country.version)} for Comply users.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        publishRun(code, runId, role);
                        toast.success("Maintenance changes published.");
                        onBack();
                      }}
                    >
                      Publish
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </div>
          {published ? (
            <span className="flex items-center gap-2 text-sm text-settled-foreground">
              <CircleCheck className="size-4" /> Changes applied — {code.toUpperCase()} is now{" "}
              {run.publishedVersion}.
            </span>
          ) : approveMode ? null : readOnly && waiting ? (
            <span className="flex items-center gap-2 text-sm text-primary">
              <Lock className="size-4" /> Waiting for Approver sign-off.
            </span>
          ) : allKept ? (
            <span className="text-sm text-muted-foreground">
              Every change kept as original — nothing to publish.
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">{statusMsg}</span>
          )}
        </div>
      </div>

      {/* Changes table (R6) — fixed layout so each column keeps its width and the
          long AI-context text wraps instead of pushing the other columns out. */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <Table className="w-full min-w-[1120px] table-fixed [&_tbody_tr:nth-child(even)]:bg-muted/40">
            <colgroup>
              <col className="w-[11%]" />
              <col className="w-[9%]" />
              <col className="w-[24%]" />
              <col className="w-[16%]" />
              <col className="w-[16%]" />
              <col className="w-[10%]" />
              <col className="w-[14%]" />
            </colgroup>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-6 pr-2">Area</TableHead>
                <TableHead className="px-6 text-center">Status</TableHead>
                <TableHead className="px-6">AI context</TableHead>
                <TableHead className="px-6">Original value</TableHead>
                <TableHead className="px-6">Updated value</TableHead>
                <TableHead className="px-6">Decision</TableHead>
                <TableHead className="px-6 text-right">Review</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {run.changes.map((ch) => (
                <TableRow
                  key={ch.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Preview ${ch.target.label}`}
                  onClick={() => setDepthId(ch.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setDepthId(ch.id);
                    }
                  }}
                  className="cursor-pointer align-top hover:bg-muted/40"
                >
                  <TableCell className="pl-6 pr-2 py-4 align-top font-medium whitespace-normal text-foreground">
                    <span className="break-words">{AREA_LABEL[ch.area]}</span>
                  </TableCell>
                  <TableCell className="px-6 py-4 text-center align-top">
                    <ChangeTypeBadge type={ch.changeType} />
                  </TableCell>
                  <TableCell className="px-6 py-4 align-top whitespace-normal">
                    <div className="flex flex-col items-start gap-1.5">
                      <p className="break-words text-sm font-medium text-foreground">
                        {ch.target.label}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setContextOf(ch);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md bg-brand-quiet px-2.5 py-1 text-sm font-medium text-primary transition-colors hover:bg-brand-quiet/70"
                      >
                        <Eye className="size-4 shrink-0" /> View context
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="px-6 py-4 align-top whitespace-normal text-sm text-muted-foreground">
                    <span className="break-words">
                      <Value v={ch.original} />
                    </span>
                  </TableCell>
                  <TableCell className="px-6 py-4 align-top whitespace-normal text-sm text-foreground">
                    <span className="break-words">
                      <Value v={ch.updated} />
                    </span>
                    {needsNewRuleSet(ch) ? <NewRuleSetChip change={ch} /> : null}
                  </TableCell>
                  <TableCell className="px-6 py-4 align-top">
                    <DecisionCell decision={ch.decision} />
                  </TableCell>
                  <TableCell className="px-6 py-4 align-top">
                    <div className="flex flex-col items-end gap-1.5">
                      {canDecide && ch.decision === "pending" ? (
                        <>
                          <Button
                            size="sm"
                            className="w-full"
                            onClick={(e) => {
                              e.stopPropagation();
                              decideChange(code, runId, ch.id, "accepted", role);
                            }}
                          >
                            Accept
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full"
                            onClick={(e) => {
                              e.stopPropagation();
                              decideChange(code, runId, ch.id, "kept", role);
                            }}
                          >
                            Keep original
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Click row to preview</span>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* AI context drawer — the full detail behind a row's "View context" eye. */}
      <ContextDrawer change={contextOf} onClose={() => setContextOf(null)} />
    </div>
  );
}

/* The back link above the review — a little larger than the default breadcrumb. */
function BackLink({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <ChevronLeft className="size-4" /> Back
    </button>
  );
}

/* The right-side drawer that holds a change's full AI context — the same Sheet
   pattern the Audit and onboarding steps use for their detail panels. */
function ContextDrawer({
  change,
  onClose,
}: {
  change: MaintChange | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!change} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl"
      >
        <SheetHeader className="gap-1 border-b border-border p-5">
          <SheetTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" /> AI context
          </SheetTitle>
          <SheetDescription>
            What the AI found for this field, and its source.
          </SheetDescription>
        </SheetHeader>
        {change ? (
          <div className="flex-1 overflow-y-auto p-5">
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral">{AREA_LABEL[change.area]}</Badge>
                  <ChangeTypeBadge type={change.changeType} />
                </div>
                <h3 className="text-base font-semibold leading-snug tracking-tight text-foreground">
                  {change.target.label}
                </h3>
              </div>

              <p className="text-sm leading-relaxed text-foreground">{change.aiContext}</p>

              {/* Original → Updated */}
              <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-4">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  The change
                </span>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">
                    <Value v={change.original} />
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
                  <span className="font-medium text-foreground">
                    <Value v={change.updated} />
                  </span>
                </div>
              </div>

              {needsNewRuleSet(change) ? <RuleSetNote change={change} /> : null}

              <a
                href={change.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-fit items-center gap-1.5 text-sm text-primary hover:underline"
              >
                <ExternalLink className="size-3.5 shrink-0" /> {change.sourceLabel} ·{" "}
                {fmtDate(change.foundAt)}
              </a>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Value({ v }: { v: string | null }) {
  if (v === null || v === "") return <span className="text-muted-foreground/60">—</span>;
  return <span>{v}</span>;
}

/* The recommendation chip under a newly-required box/form: accepting it creates a
   new rule-set version effective from its period, not an edit to the current set. */
function NewRuleSetChip({ change }: { change: MaintChange }) {
  return (
    <span className="mt-2 flex w-fit items-center gap-1 rounded-full bg-brand-quiet px-2 py-0.5 text-[11px] font-medium text-primary">
      <Layers className="size-3" aria-hidden /> New rule set
      {change.validFrom ? <> · from {validFromLabel(change)}</> : null}
    </span>
  );
}

/* The fuller explanation of the new-rule-set recommendation, for the detail
   drawer: why a new set rather than an in-place edit, and from which period. */
function RuleSetNote({ change }: { change: MaintChange }) {
  const kind =
    change.area === "tax-forms" || change.area === "return-types" ? "form" : "box";
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-brand-edge bg-brand-quiet/60 p-4">
      <span className="flex items-center gap-2 text-sm font-medium text-primary">
        <Layers className="size-4 shrink-0" aria-hidden /> Recommendation — create a new rule set
      </span>
      <p className="text-sm leading-relaxed text-foreground">
        This {kind} is newly required. Accepting it creates a new mapping-rule set
        {change.validFrom ? (
          <>
            {" "}
            effective from <span className="font-medium">{validFromLabel(change)}</span>
          </>
        ) : null}
        , rather than editing the current rules. The existing set stays valid for
        earlier periods, so returns for those periods keep filing on the form
        version in force then.
      </p>
      {change.validFrom ? (
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarClock className="size-3.5 shrink-0" aria-hidden /> Effective from{" "}
          {validFromLabel(change)}
        </span>
      ) : null}
    </div>
  );
}

function ChangeTypeBadge({ type }: { type: ChangeType }) {
  const variant = type === "added" ? "settled" : type === "removed" ? "risk" : "attention";
  return <Badge variant={variant}>{CHANGE_TYPE_LABEL[type]}</Badge>;
}

function DecisionCell({ decision }: { decision: Decision }) {
  if (decision === "accepted")
    return (
      <Badge variant="settled" className="gap-1">
        <Check className="size-3" /> Accepted
      </Badge>
    );
  if (decision === "kept")
    return (
      <Badge variant="neutral" className="gap-1">
        <Undo2 className="size-3" /> Kept original
      </Badge>
    );
  return <Badge variant="outline">Pending</Badge>;
}
