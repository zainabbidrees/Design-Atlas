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
  Maximize2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useRole, type Role } from "@/lib/approvals";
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
  allDecided,
  acceptedCount,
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

  const country = store.countries.find((c) => c.code === code);
  const run = country?.runs.find((r) => r.id === runId);

  // Still loading the store on a deep link — show a quiet placeholder rather than
  // the "not available" message, which would otherwise flash on first paint.
  if (!store.hydrated) {
    return (
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-3.5" /> All countries
        </button>
        <div className="h-64 animate-pulse rounded-xl border border-border bg-muted/30" />
      </div>
    );
  }

  if (!country || !run) {
    return (
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-3.5" /> All countries
        </button>
        <p className="text-sm text-muted-foreground">This maintenance run is no longer available.</p>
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
      {/* Header */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-3.5" /> All countries
        </button>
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

          {/* Accept all / Keep all (R6) — only over the still-pending rows. */}
          {canDecide && !everyDecided && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => decideAll(code, runId, "kept", role)}
              >
                <Undo2 className="size-4" /> Keep all
              </Button>
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => decideAll(code, runId, "accepted", role)}
              >
                <Check className="size-4" /> Accept all
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Changes table (R6) — fixed layout so each column keeps its width and the
          long AI-context text wraps instead of pushing the other columns out. */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <Table className="w-full min-w-[1120px] table-fixed [&_tbody_tr:nth-child(even)]:bg-muted/40">
            <colgroup>
              <col className="w-[10%]" />
              <col className="w-[9%]" />
              <col className="w-[25%]" />
              <col className="w-[16%]" />
              <col className="w-[16%]" />
              <col className="w-[10%]" />
              <col className="w-[14%]" />
            </colgroup>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4 pr-1">Area</TableHead>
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
                <TableRow key={ch.id} className="align-top hover:bg-transparent">
                  <TableCell className="pl-4 pr-1 py-4 align-top font-medium whitespace-normal text-foreground">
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
                        onClick={() => setContextOf(ch)}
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
                            onClick={() => decideChange(code, runId, ch.id, "accepted", role)}
                          >
                            Accept
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full"
                            onClick={() => decideChange(code, runId, ch.id, "kept", role)}
                          >
                            Keep original
                          </Button>
                        </>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full gap-1.5"
                        onClick={() => setDepthId(ch.id)}
                      >
                        <Maximize2 className="size-4" /> Preview
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Footer (R8) */}
      <Footer
        code={code}
        runId={runId}
        role={role}
        approveMode={approveMode}
        readOnly={readOnly}
        published={published}
        waiting={waiting}
        everyDecided={everyDecided}
        accepted={accepted}
        approval={run.approval}
        publishedVersion={run.publishedVersion}
        onDone={onBack}
      />

      {/* AI context drawer — the full detail behind a row's "View context" eye. */}
      <ContextDrawer change={contextOf} onClose={() => setContextOf(null)} />
    </div>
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
            What the AI found for this field, and the source it read it from.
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

/* ── The action footer — the R8 unlock/approve/publish logic ──────────────────── */

function Footer({
  code,
  runId,
  role,
  approveMode,
  readOnly,
  published,
  waiting,
  everyDecided,
  accepted,
  approval,
  publishedVersion,
  onDone,
}: {
  code: string;
  runId: string;
  role: Role;
  approveMode: boolean;
  readOnly: boolean;
  published: boolean;
  waiting: boolean;
  everyDecided: boolean;
  accepted: number;
  approval?: "pending" | "approved" | "sent-back";
  publishedVersion?: string;
  onDone: () => void;
}) {
  const [note, setNote] = React.useState("");

  // Published — nothing left to do.
  if (published) {
    return (
      <FooterBar tone="settled">
        <span className="flex items-center gap-2 text-sm text-settled-foreground">
          <CircleCheck className="size-4" /> Changes applied — {code.toUpperCase()} is now{" "}
          {publishedVersion}.
        </span>
        <Button variant="outline" onClick={onDone}>
          Back to Maintenance
        </Button>
      </FooterBar>
    );
  }

  // Approver (Tax Expert) deciding a consultant's run.
  if (approveMode) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a comment (required to send back)…"
          className="min-h-20"
        />
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            className="gap-1.5"
            onClick={() => {
              if (!note.trim()) {
                toast.error("Add a comment to send the run back.");
                return;
              }
              decideApproval(code, runId, "sent-back", role, note.trim());
              toast.success("Run sent back to the consultant.");
              onDone();
            }}
          >
            <Undo2 className="size-4" /> Send back
          </Button>
          <Button
            className="gap-1.5"
            onClick={() => {
              decideApproval(code, runId, "approved", role, note.trim());
              toast.success("Run approved — ready to publish.");
              onDone();
            }}
          >
            <Check className="size-4" /> Approve
          </Button>
        </div>
      </div>
    );
  }

  // Consultant's own run, waiting on a Tax Expert.
  if (readOnly && waiting) {
    return (
      <FooterBar tone="brand">
        <span className="flex items-center gap-2 text-sm text-primary">
          <Lock className="size-4" /> Waiting for Tax Expert approval — read-only until they
          respond.
        </span>
        <Button variant="outline" onClick={onDone}>
          Back to Maintenance
        </Button>
      </FooterBar>
    );
  }

  // Editable: decide → (send for approval if consultant) → publish.
  const needsApproval = role === "consultant";
  const canPublish = everyDecided && accepted > 0 && (!needsApproval || approval === "approved");
  const allKept = everyDecided && accepted === 0;

  if (allKept) {
    return (
      <FooterBar tone="neutral">
        <span className="text-sm text-muted-foreground">
          Every change kept as original — nothing to publish. This run is closed.
        </span>
        <Button variant="outline" onClick={onDone}>
          Back to Maintenance
        </Button>
      </FooterBar>
    );
  }

  // Consultant who's decided everything (with ≥1 accepted) but not yet sent.
  const canSend = needsApproval && everyDecided && accepted > 0 && approval !== "approved";

  return (
    <FooterBar tone="card">
      <span className="text-sm text-muted-foreground">
        {!everyDecided
          ? "Decide every change to continue."
          : accepted === 0
            ? "No changes accepted."
            : needsApproval && approval !== "approved"
              ? "All changes decided — send to a Tax Expert for approval."
              : "All changes decided and approved — ready to publish."}
      </span>
      <div className="flex items-center gap-2">
        {canSend && (
          <Button
            className="gap-1.5"
            onClick={() => {
              sendForApproval(code, runId, role, note.trim());
              toast.success("Sent to a Tax Expert for approval.");
              onDone();
            }}
          >
            <Send className="size-4" /> Send for approval
          </Button>
        )}
        {!needsApproval || approval === "approved" ? (
          <Button
            className="gap-1.5"
            disabled={!canPublish}
            onClick={() => {
              publishRun(code, runId, role);
              toast.success("Maintenance changes published.");
              onDone();
            }}
          >
            <Upload className="size-4" /> Publish
          </Button>
        ) : null}
      </div>
    </FooterBar>
  );
}

function FooterBar({
  tone,
  children,
}: {
  tone: "settled" | "brand" | "neutral" | "card";
  children: React.ReactNode;
}) {
  const toneClass =
    tone === "settled"
      ? "border-settled-edge bg-settled-quiet"
      : tone === "brand"
        ? "border-brand-edge bg-brand-quiet"
        : tone === "neutral"
          ? "border-border bg-muted/40"
          : "border-border bg-card";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5",
        toneClass,
      )}
    >
      {children}
    </div>
  );
}
