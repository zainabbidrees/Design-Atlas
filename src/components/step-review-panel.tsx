"use client";

import * as React from "react";
import { Check, CornerUpLeft, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useReviewMode } from "@/components/read-only";
import {
  useRole,
  useApprovalRequest,
  decide,
  postMessage,
  groupForStep,
  ROLE_PERSON,
  GROUP_LABEL,
  fmtWhen,
  type Message,
  type Person,
} from "@/lib/approvals";

/* ── The approver's in-page review panel ──────────────────────────────────────
   When an approver opens an approvable screen in review mode (`?view`), they can
   act on it right here — read the thread, add a comment, and approve or send it
   back — without bouncing to the Pending Approvals dashboard. It's the same store
   the dashboard writes to (`decide` / `postMessage`), so a comment added here
   shows there and vice versa, and a decision made here clears the dashboard
   queue. It renders only for the approver whose group owns the screen; for anyone
   else (the consultant reviewing their own work, the wrong group) it's nothing,
   and the plain read-only banner stands alone. ──────────────────────────────── */

export function StepReviewPanel({
  code,
  step,
  stepLabel,
  country,
}: {
  code: string;
  step: number;
  stepLabel: string;
  country: string;
}) {
  const review = useReviewMode();
  const [role] = useRole();
  const req = useApprovalRequest(`${code}:step${step}`);
  const [note, setNote] = React.useState("");
  // What the approver just did, so the panel confirms the decision in place
  // instead of snapping back to the controls (or the data) the moment it lands.
  const [justDecided, setJustDecided] = React.useState<null | "approved" | "rejected">(null);

  // Only the approver group that owns this screen reviews it, and only while the
  // screen is actually under review (`?view`) and really submitted.
  const forThisApprover =
    review && role !== "consultant" && !!req && groupForStep(step) === role;
  if (!forThisApprover || !req) return null;

  const me: Person = ROLE_PERSON[role];

  function onApprove() {
    if (decide(req!.id, "approved", me, note)) {
      toast.success("Approved", {
        description: `${country} · ${stepLabel}`,
        icon: <Check className="size-4 text-settled" />,
      });
      setNote("");
      setJustDecided("approved");
    }
  }

  function onReject() {
    if (!note.trim()) {
      toast.error("Add a comment", {
        description: "A rejection needs a note so the consultant knows what to fix.",
      });
      return;
    }
    if (decide(req!.id, "rejected", me, note)) {
      toast("Sent back for changes", {
        description: `${country} · ${stepLabel}`,
        icon: <CornerUpLeft className="size-4" />,
      });
      setNote("");
      setJustDecided("rejected");
    }
  }

  function onComment() {
    if (postMessage(req!.id, me, note)) {
      setNote("");
      toast.success("Comment added", { description: `${country} · ${stepLabel}` });
    }
  }

  // After a decision (just made here, or an earlier approval), confirm it and
  // point back to the dashboard rather than offering the controls again.
  const decidedView = justDecided ?? (req.status === "approved" ? "approved" : null);

  if (decidedView) {
    return (
      <div
        className={`flex flex-col gap-1.5 rounded-xl border px-4 py-3.5 ${
          decidedView === "approved"
            ? "border-settled-edge bg-settled-quiet"
            : "border-risk-edge bg-risk-quiet"
        }`}
      >
        <p
          className={`inline-flex items-center gap-2 text-sm ${
            decidedView === "approved" ? "text-settled-foreground" : "text-risk-foreground"
          }`}
        >
          {decidedView === "approved" ? (
            <Check className="size-4 shrink-0" aria-hidden />
          ) : (
            <CornerUpLeft className="size-4 shrink-0" aria-hidden />
          )}
          <span>
            <span className="font-medium">
              {decidedView === "approved" ? "Approved" : "Sent back for changes"}
            </span>{" "}
            — {country} · {stepLabel}.
          </span>
        </p>
        <p className="pl-6 text-xs text-muted-foreground">
          {decidedView === "approved"
            ? "This screen has left your queue. Head back to the dashboard for the rest."
            : "The consultant has been notified. Use the banner above to head back to the dashboard."}
        </p>
      </div>
    );
  }

  const commentCount = req.messages.filter((m) => m.kind === "comment").length;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-semibold text-foreground">Your review</h3>
          <p className="max-w-[60ch] text-xs text-muted-foreground">
            Approve or send back this screen, and leave a note — right here. Your decision and
            comments stay in sync with the Pending Approvals dashboard.
          </p>
        </div>
        <Badge variant="outline" className="shrink-0">
          {GROUP_LABEL[groupForStep(step)]}
          {req.status === "rejected" ? " · sent back" : ""}
        </Badge>
      </div>

      <Separator />

      <Thread messages={req.messages} />

      <div className="flex flex-col gap-2.5">
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={`Leave a note for ${req.submittedBy.name.split(" ")[0]}…`}
          className="min-h-20 resize-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onComment} disabled={!note.trim()}>
            <MessageSquare /> Add comment{commentCount > 0 ? ` (${commentCount})` : ""}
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

/* ── Thread (self-contained copy of the dashboard's, so this panel needs nothing
   exported from the approvals page) ──────────────────────────────────────────── */

function Avatar({ person, className = "" }: { person: Person; className?: string }) {
  return (
    <span
      className={`flex size-7 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-[11px] font-medium text-sidebar-primary-foreground ${className}`}
    >
      {person.initials}
    </span>
  );
}

function Thread({ messages }: { messages: Message[] }) {
  if (messages.length === 0) {
    return <p className="text-sm text-muted-foreground">No messages yet.</p>;
  }
  return (
    <ol className="flex flex-col gap-3">
      {messages.map((m) => (
        <li key={m.id} className="flex items-start gap-2.5">
          <Avatar person={m.by} />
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
        <p className="text-sm text-risk-foreground">Sent back for changes — &ldquo;{m.body}&rdquo;</p>
      );
    default:
      return <p className="text-sm text-foreground">{m.body}</p>;
  }
}
