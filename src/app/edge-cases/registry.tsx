"use client";

import * as React from "react";
import Link from "next/link";
import { toast as sonnerToast } from "sonner";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { type FinState } from "@/components/brand/fin";
import { FinStatus } from "@/components/brand/fin-status";
import { PageState } from "@/components/states/page-state";
import { UnknownCountry } from "@/components/states/unknown-country";
import { EmptyState } from "@/components/states/empty-state";
import {
  NoticeBanner,
  StorageUnavailableBanner,
  ReadOnlyBanner,
} from "@/components/states/notice-banner";
import { globalState } from "@/lib/ui-strings";

/* ─────────────────────────────────────────────────────────────────────────────
   Edge-case catalog — the data behind the /edge-cases gallery.

   Fin leads every state (as if the agent is telling you what happened): the
   full-page and empty states show a Fin expression, loading shows Fin working.
   Inline states (empty, loading, validation, banner) render in place; pop-up
   states (confirm dialogs, toasts) render a trigger that opens the REAL
   component on click. `status`: "built" = the reusable component exists;
   "spec" = a preview of the state for a specific screen, before it's wired in.

   Categories: Global states (reusable), one per screen, then the "stuck"
   dead-ends (built last).
   ──────────────────────────────────────────────────────────────────────────── */

export type EntryStatus = "built" | "spec";

export type EdgeEntry = {
  id: string;
  title: string;
  blurb: string;
  status: EntryStatus;
  preview: React.ReactNode;
};

export type EdgeCategory = {
  id: string;
  label: string;
  entries: EdgeEntry[];
};

/* ── Preview chrome ────────────────────────────────────────────────────────── */

/** Centering wrapper for an inline preview. */
function Stage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[320px] w-full flex-col items-center justify-center gap-4 p-8">
      {children}
    </div>
  );
}

/** Wrapper for a pop-up preview: a hint plus the live trigger. */
function TriggerStage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[320px] w-full flex-col items-center justify-center gap-3 p-8">
      <p className="text-sm text-muted-foreground">Click to see it live.</p>
      {children}
    </div>
  );
}

/** A button that opens the real confirm dialog. Optional reason textarea. The
 *  trigger button carries the destructive colour; the dialog's confirm uses the
 *  app's standard AlertDialogAction styling. */
function DialogTrigger({
  triggerLabel,
  title,
  body,
  cancel,
  confirm,
  destructive,
  reasonPlaceholder,
}: {
  triggerLabel: string;
  title: string;
  body: string;
  cancel: string;
  confirm: string;
  destructive?: boolean;
  reasonPlaceholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button
        variant={destructive ? "destructive" : "default"}
        onClick={() => setOpen(true)}
      >
        {triggerLabel}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{body}</AlertDialogDescription>
          </AlertDialogHeader>
          {reasonPlaceholder ? (
            <textarea
              placeholder={reasonPlaceholder}
              className="h-20 w-full resize-none rounded-md border bg-background px-3 py-2 text-sm text-foreground outline-none"
            />
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{cancel}</AlertDialogCancel>
            <AlertDialogAction>{confirm}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** A button that fires the real toast. */
function ToastTrigger({
  tone,
  text,
  action,
}: {
  tone: "error" | "success" | "info";
  text: string;
  action?: string;
}) {
  const fire = () => {
    if (tone === "success") sonnerToast.success(text);
    else if (tone === "error")
      sonnerToast.error(
        text,
        action ? { action: { label: action, onClick: () => {} } } : undefined,
      );
    else sonnerToast(text);
  };
  return (
    <Button variant="outline" onClick={fire}>
      Show toast
    </Button>
  );
}

/** A form field in its error state. */
function FieldError({
  label,
  value,
  error,
}: {
  label: string;
  value: string;
  error: string;
}) {
  return (
    <div className="w-full max-w-sm text-left">
      <label className="text-sm font-medium text-foreground">{label}</label>
      <input
        defaultValue={value}
        aria-invalid
        readOnly
        className="mt-1.5 w-full rounded-md border border-destructive/60 bg-background px-3 py-2 text-sm text-foreground outline-none"
      />
      <p className="mt-1.5 text-xs text-destructive">{error}</p>
    </div>
  );
}

/** A blocked action: the control is disabled, with the reason shown. */
function BlockedAction({ label, reason }: { label: string; reason: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <Button size="sm" disabled>
        {label}
      </Button>
      <p className="text-xs text-muted-foreground">{reason}</p>
    </div>
  );
}

/** A table/list skeleton. */
function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="w-full max-w-2xl space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-4 rounded" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/** A spec-only entry: the scenario and what we'll build, no live wiring yet. */
function SpecCard({ scenario, build }: { scenario: string; build: string }) {
  return (
    <div className="flex min-h-[320px] items-center justify-center p-8">
      <div className="w-full max-w-3xl rounded-xl border border-dashed bg-card p-6 text-left">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Scenario
        </p>
        <p className="mt-1 text-sm text-foreground">{scenario}</p>
        <p className="mt-4 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          What to build
        </p>
        <p className="mt-1 text-sm text-foreground">{build}</p>
      </div>
    </div>
  );
}

const PREVIEW_FIT = "min-h-0 py-14";

/* ── Preview builders (keep the catalog readable) ──────────────────────────── */

const empty = (
  fin: FinState,
  title: string,
  description?: string,
  action?: React.ReactNode,
) => (
  <Stage>
    <EmptyState fin={fin} title={title} description={description} action={action} />
  </Stage>
);

const loading = (label: string, state: FinState = "working") => (
  <Stage>
    <FinStatus variant="panel" state={state} title={label} />
  </Stage>
);

const toast = (tone: "error" | "success" | "info", text: string, action?: string) => (
  <TriggerStage>
    <ToastTrigger tone={tone} text={text} action={action} />
  </TriggerStage>
);

const dialog = (
  title: string,
  body: string,
  cancel: string,
  confirm: string,
  destructive?: boolean,
) => (
  <TriggerStage>
    <DialogTrigger
      triggerLabel={confirm}
      title={title}
      body={body}
      cancel={cancel}
      confirm={confirm}
      destructive={destructive}
    />
  </TriggerStage>
);

const reasonDialog = (
  title: string,
  body: string,
  placeholder: string,
  confirm: string,
  destructive?: boolean,
) => (
  <TriggerStage>
    <DialogTrigger
      triggerLabel={confirm}
      title={title}
      body={body}
      cancel="Cancel"
      confirm={confirm}
      destructive={destructive}
      reasonPlaceholder={placeholder}
    />
  </TriggerStage>
);

const field = (label: string, value: string, error: string) => (
  <Stage>
    <FieldError label={label} value={value} error={error} />
  </Stage>
);

const blocked = (label: string, reason: string) => (
  <Stage>
    <BlockedAction label={label} reason={reason} />
  </Stage>
);

const skeleton = () => (
  <Stage>
    <SkeletonRows />
  </Stage>
);

const spec = (scenario: string, build: string) => (
  <SpecCard scenario={scenario} build={build} />
);

/* ── The catalog ───────────────────────────────────────────────────────────── */

export const CATALOG: EdgeCategory[] = [
  {
    id: "global",
    label: "Global states",
    entries: [
      {
        id: "route-error",
        title: "Route error",
        blurb: "An unexpected error while rendering a page.",
        status: "built",
        preview: (
          <PageState
            className={PREVIEW_FIT}
            fin="error"
            title={globalState.routeError.title}
            body={globalState.routeError.body}
            actions={<Button>{globalState.routeError.retry}</Button>}
          />
        ),
      },
      {
        id: "not-found",
        title: "404 — page not found",
        blurb: "An unmatched URL or a missing record.",
        status: "built",
        preview: (
          <PageState
            className={PREVIEW_FIT}
            fin="needs-input"
            title={globalState.notFound.title}
            body={globalState.notFound.body}
            actions={
              <Button asChild>
                <Link href="/countries">{globalState.notFound.action}</Link>
              </Button>
            }
          />
        ),
      },
      {
        id: "unknown-country",
        title: "Unknown country code",
        blurb: "A /countries/[code] route for a code we don't recognise.",
        status: "built",
        preview: <UnknownCountry code="zz" className={PREVIEW_FIT} />,
      },
      {
        id: "storage-unavailable",
        title: "Storage unavailable",
        blurb: "Private mode or full storage blocks saving.",
        status: "built",
        preview: (
          <Stage>
            <StorageUnavailableBanner className="max-w-2xl" onDismiss={() => {}} />
          </Stage>
        ),
      },
      {
        id: "unsaved-leave",
        title: "Leave with unsaved changes",
        blurb: "Confirm before navigating away from unsaved edits.",
        status: "built",
        preview: dialog(
          globalState.unsavedLeave.title,
          globalState.unsavedLeave.body,
          globalState.unsavedLeave.stay,
          globalState.unsavedLeave.leave,
        ),
      },
      {
        id: "action-error",
        title: "Action failed",
        blurb: "A save / approve / publish / generate didn't go through.",
        status: "built",
        preview: toast(
          "error",
          globalState.actionError.message("publish Germany"),
          globalState.actionError.retry,
        ),
      },
      {
        id: "conflict",
        title: "Already done elsewhere",
        blurb: "The item was decided or changed in another view.",
        status: "built",
        preview: toast("info", globalState.conflict.message("approved", "Marco Rossi")),
      },
      {
        id: "no-results",
        title: "No search results",
        blurb: "A search or filter matched nothing (not a truly empty list).",
        status: "built",
        preview: empty(
          "idle",
          globalState.noResults.title("intrastat"),
          globalState.noResults.body,
          <Button variant="outline" size="sm">
            {globalState.noResults.action}
          </Button>,
        ),
      },
      {
        id: "empty-first-run",
        title: "First-run empty list",
        blurb: "A list with no records yet — point to the first action.",
        status: "built",
        preview: empty(
          "needs-input",
          "No jurisdictions yet",
          "Add your first country to start onboarding.",
          <Button size="sm">Add country</Button>,
        ),
      },
      {
        id: "success",
        title: "Success toast",
        blurb: "A meaningful action completed — specific, never a bare 'Saved'.",
        status: "built",
        preview: toast("success", globalState.success.sentForApproval("Germany")),
      },
      {
        id: "notifications-empty",
        title: "Notifications — empty",
        blurb: "Nothing in the notifications tray.",
        status: "built",
        preview: empty("done", globalState.notifications.emptyToday),
      },
      {
        id: "read-only",
        title: "Read-only / wrong role",
        blurb: "The viewer can see the screen but not edit it.",
        status: "built",
        preview: (
          <Stage>
            <ReadOnlyBanner role="Approver" className="max-w-2xl" />
          </Stage>
        ),
      },
    ],
  },

  /* ── Per-screen ──────────────────────────────────────────────────────────── */
  {
    id: "countries",
    label: "Countries list",
    entries: [
      {
        id: "countries-empty",
        title: "No countries yet",
        blurb: "First run — nothing onboarded.",
        status: "built",
        preview: empty(
          "needs-input",
          "No jurisdictions yet",
          "Add your first country to start onboarding.",
          <Button size="sm">Add country</Button>,
        ),
      },
      {
        id: "countries-no-match",
        title: "Search — no match",
        blurb: "A filter or search matched nothing.",
        status: "built",
        preview: empty(
          "idle",
          "No jurisdictions match",
          "Clear filters to see all.",
          <Button variant="outline" size="sm">
            Clear filters
          </Button>,
        ),
      },
      {
        id: "countries-remove",
        title: "Remove a country",
        blurb: "Destructive — confirm first.",
        status: "spec",
        preview: dialog(
          "Remove Germany?",
          "Its onboarding data will be deleted and can't be recovered.",
          "Cancel",
          "Remove",
          true,
        ),
      },
      {
        id: "countries-publish",
        title: "Publish from the list",
        blurb: "Confirm the version going live.",
        status: "built",
        preview: dialog(
          "Publish Germany v1.2?",
          "Its rules and queries go live for filing.",
          "Cancel",
          "Publish",
        ),
      },
      {
        id: "countries-confirmed",
        title: "Confirmed above found",
        blurb: "A cross-field validation error.",
        status: "spec",
        preview: field("Confirmed", "9", "Confirmed can't be more than found (5)."),
      },
      {
        id: "countries-stage",
        title: "Stage/status not in the list",
        blurb: "A value the dropdown doesn't include.",
        status: "spec",
        preview: spec(
          "A country sits at a stage or status the edit dropdown doesn't list, so saving silently resets it.",
          "Include every stage and status value; never fall back to the first option.",
        ),
      },
    ],
  },
  {
    id: "new",
    label: "Add country",
    entries: [
      {
        id: "new-already",
        title: "Already onboarded",
        blurb: "Picked a country that's already in progress.",
        status: "built",
        preview: dialog(
          "You've already onboarded Germany",
          "Resume it instead of starting over?",
          "Cancel",
          "Resume",
        ),
      },
      {
        id: "new-researching",
        title: "AI researching",
        blurb: "The agent is pulling the country's rules.",
        status: "built",
        preview: loading("Researching Germany's tax rules…", "thinking"),
      },
      {
        id: "new-research-failed",
        title: "Research failed",
        blurb: "Automatic research couldn't complete.",
        status: "built",
        preview: (
          <Stage>
            <NoticeBanner
              tone="warning"
              icon={<TriangleAlert aria-hidden />}
              className="max-w-2xl"
            >
              We couldn't pull rules automatically. Add return types and sources by
              hand.
            </NoticeBanner>
          </Stage>
        ),
      },
      {
        id: "new-dupe-type",
        title: "Duplicate return type",
        blurb: "Adding a type that's already listed.",
        status: "built",
        preview: field(
          "Return type",
          "VAT Return",
          "That return type is already in the list.",
        ),
      },
      {
        id: "new-url",
        title: "Add source URL",
        blurb: "An invalid or duplicate source link.",
        status: "built",
        preview: field("Source URL", "not a url", "Enter a valid URL."),
      },
      {
        id: "new-attach",
        title: "Attach supporting files",
        blurb: "Accepted types and size limits.",
        status: "built",
        preview: spec(
          "The user attaches supporting files of any type or size.",
          "Accept PDF or spreadsheet, up to 10 MB each and 5 files max; reject others with a reason.",
        ),
      },
    ],
  },
  {
    id: "returns",
    label: "Returns (Step 1)",
    entries: [
      {
        id: "returns-loading",
        title: "AI identifying return types",
        blurb: "The agent is working.",
        status: "built",
        preview: loading("Identifying return types…", "thinking"),
      },
      {
        id: "returns-empty",
        title: "No return types",
        blurb: "Everything was deselected.",
        status: "built",
        preview: empty(
          "needs-input",
          "No return types selected",
          "Add one, or go back a step.",
          <Button size="sm">Add return type</Button>,
        ),
      },
      {
        id: "returns-validate",
        title: "Edit — missing deadline",
        blurb: "A required field left blank on save.",
        status: "built",
        preview: field("Deadline", "", "Enter a deadline."),
      },
      {
        id: "returns-remove",
        title: "Remove a row",
        blurb: "Capture a reason for the audit trail.",
        status: "built",
        preview: reasonDialog(
          "Remove VAT Return?",
          "Say why — it's kept with the record.",
          "Reason for removing…",
          "Remove",
          true,
        ),
      },
      {
        id: "returns-continue-empty",
        title: "Continue with 0 rows",
        blurb: "Nothing to submit yet.",
        status: "built",
        preview: blocked("Continue", "Add at least one return type before continuing."),
      },
      {
        id: "returns-evidence",
        title: "Evidence with no sources",
        blurb: "A 'View evidence' link with nothing behind it.",
        status: "built",
        preview: spec(
          "A return type advertises 'View evidence' but no sources were recorded.",
          "Hide the link when there are no sources, or show 'No sources recorded yet.'",
        ),
      },
    ],
  },
  {
    id: "forms",
    label: "Forms (Step 2)",
    entries: [
      {
        id: "forms-loading",
        title: "Retrieving a form",
        blurb: "Per-return retrieval in progress.",
        status: "built",
        preview: loading("Looking for the VAT Return form…", "thinking"),
      },
      {
        id: "forms-attached",
        title: "Form attached",
        blurb: "A missing form was supplied by hand.",
        status: "built",
        preview: toast("success", "Form attached."),
      },
      {
        id: "forms-export-disabled",
        title: "Nothing selected to export",
        blurb: "Export is unavailable until a page is picked.",
        status: "built",
        preview: blocked("Export", "Select at least one page."),
      },
      {
        id: "forms-reason",
        title: "Discard a form",
        blurb: "Capture a reason for the audit trail.",
        status: "built",
        preview: reasonDialog(
          "Discard this form?",
          "Say why — it's kept with the record.",
          "Reason for discarding…",
          "Discard",
          true,
        ),
      },
      {
        id: "forms-jump",
        title: "Flagged form hidden by paging",
        blurb: "The 'next to review' jump can't reach it.",
        status: "built",
        preview: spec(
          "A flagged form is on another page of the in-card pager, so the 'next to review' jump no-ops.",
          "Page to and open the flagged form when the jump is used.",
        ),
      },
    ],
  },
  {
    id: "rules",
    label: "Rules (Step 3)",
    entries: [
      {
        id: "rules-empty-form",
        title: "No published form",
        blurb: "A return type with no form to map.",
        status: "built",
        preview: empty("idle", "No published form for Annual VAT Return yet"),
      },
      {
        id: "rules-empty-tab",
        title: "Empty mapping tab",
        blurb: "A tab with nothing mapped yet.",
        status: "built",
        preview: empty("idle", "No mapping yet for this return type"),
      },
      {
        id: "rules-add-box-dupe",
        title: "Duplicate box name",
        blurb: "A box name that already exists.",
        status: "built",
        preview: field("Box name", "box_81", "A box named box_81 already exists."),
      },
      {
        id: "rules-add-box-invalid",
        title: "Invalid box name",
        blurb: "Characters outside the allowed set.",
        status: "built",
        preview: field("Box name", "box 81!", "Use letters, numbers and underscores."),
      },
      {
        id: "rules-delete",
        title: "Delete a mapping",
        blurb: "Capture a reason, like Build does.",
        status: "built",
        preview: reasonDialog(
          "Delete this mapping?",
          "Say why — it's kept with the record.",
          "Reason for deleting…",
          "Delete",
          true,
        ),
      },
      {
        id: "rules-long-cell",
        title: "Long cell value",
        blurb: "A value longer than the cell shows.",
        status: "built",
        preview: spec(
          "A mapped value is longer than the cell, so it's truncated and unreadable.",
          "Truncate with a tooltip or click-to-expand; never hide the value entirely.",
        ),
      },
    ],
  },
  {
    id: "build",
    label: "Build (Step 4)",
    entries: [
      {
        id: "build-loading",
        title: "Generating rules",
        blurb: "The agent is generating the sheet.",
        status: "built",
        preview: loading("Generating rules…"),
      },
      {
        id: "build-cell-type",
        title: "Cell — wrong type",
        blurb: "A number column given non-numeric text.",
        status: "built",
        preview: field("Rate (%)", "abc", "Enter a number."),
      },
      {
        id: "build-col-dupe",
        title: "Duplicate column name",
        blurb: "Two columns with the same name corrupt edits.",
        status: "built",
        preview: field("Column name", "Rate", "A column named Rate already exists."),
      },
      {
        id: "build-discard",
        title: "Discard changes",
        blurb: "Revert to the generated rules.",
        status: "built",
        preview: dialog(
          "Discard all changes on this sheet?",
          "Your edits will be reverted to the generated rules.",
          "Cancel",
          "Discard",
          true,
        ),
      },
      {
        id: "build-send",
        title: "Send for approval",
        blurb: "Lock the sheet pending review.",
        status: "built",
        preview: dialog(
          "Send Germany rules for approval?",
          "You won't be able to edit while it's pending.",
          "Cancel",
          "Send",
        ),
      },
      {
        id: "build-resubmit",
        title: "Edit after submitting",
        blurb: "Changes made while pending approval.",
        status: "built",
        preview: dialog(
          "Resend for approval?",
          "You've changed rules that are pending approval.",
          "Cancel",
          "Resend",
        ),
      },
      {
        id: "build-readonly",
        title: "Approver viewing",
        blurb: "The approver can review but not edit.",
        status: "built",
        preview: (
          <Stage>
            <ReadOnlyBanner role="Approver" className="max-w-2xl" />
          </Stage>
        ),
      },
    ],
  },
  {
    id: "qb",
    label: "Query Builder",
    entries: [
      {
        id: "qb-empty",
        title: "No published countries",
        blurb: "Nothing is ready to query yet.",
        status: "built",
        preview: empty("idle", "No published countries yet"),
      },
      {
        id: "qb-generating",
        title: "Generating queries",
        blurb: "Building SQL for each box.",
        status: "built",
        preview: loading("Generating query for box_81…"),
      },
      {
        id: "qb-publish",
        title: "Publish queries",
        blurb: "Confirm the queries going live.",
        status: "spec",
        preview: dialog(
          "Publish Germany's queries?",
          "They go live for filing.",
          "Cancel",
          "Publish",
        ),
      },
      {
        id: "qb-republish",
        title: "Already published",
        blurb: "Re-publishing a live country.",
        status: "spec",
        preview: dialog(
          "These queries are already live",
          "Re-publish anyway?",
          "Cancel",
          "Re-publish",
        ),
      },
      {
        id: "qb-leave",
        title: "Leave with unsaved SQL",
        blurb: "Client-side nav must guard too.",
        status: "built",
        preview: spec(
          "Leaving via the sidebar skips the unsaved-changes guard, so edited SQL is lost silently.",
          "Apply the unsaved-changes leave guard to in-app links, not just browser close.",
        ),
      },
    ],
  },
  {
    id: "maint",
    label: "Maintenance",
    entries: [
      {
        id: "maint-empty",
        title: "No countries to maintain",
        blurb: "Nothing published to re-check.",
        status: "built",
        preview: empty("idle", "No published countries to re-check yet"),
      },
      {
        id: "maint-running",
        title: "Running a re-check",
        blurb: "Scanning for changes.",
        status: "built",
        preview: loading("Re-checking Germany…"),
      },
      {
        id: "maint-no-changes",
        title: "No changes detected",
        blurb: "Everything still matches.",
        status: "built",
        preview: empty("done", "No changes since the last publish"),
      },
      {
        id: "maint-bulk",
        title: "Accept all / Keep all",
        blurb: "A bulk decision — confirm first.",
        status: "built",
        preview: dialog(
          "Accept all 6 changes?",
          "This applies every detected change to Germany.",
          "Cancel",
          "Accept all",
        ),
      },
      {
        id: "maint-publish",
        title: "Publish a run",
        blurb: "Bump the version and go live.",
        status: "built",
        preview: dialog(
          "Publish Germany as v1.3?",
          "The version bumps and the changes go live.",
          "Cancel",
          "Publish",
        ),
      },
      {
        id: "maint-schedule",
        title: "Schedule — past date",
        blurb: "A start date in the past.",
        status: "built",
        preview: field("Start date", "01 Jan 2026", "Start date can't be in the past."),
      },
      {
        id: "maint-undo",
        title: "Undo a decision",
        blurb: "Re-open a decided row before publish.",
        status: "spec",
        preview: spec(
          "A row's Accept/Keep decision is permanent for the session, so a mis-click can't be undone.",
          "Let a decided row be re-opened until the run is published.",
        ),
      },
    ],
  },
  {
    id: "approvals",
    label: "Approvals",
    entries: [
      {
        id: "approvals-loading",
        title: "Queue loading",
        blurb: "Don't flash the empty state first.",
        status: "built",
        preview: skeleton(),
      },
      {
        id: "approvals-empty",
        title: "Nothing to approve",
        blurb: "An empty queue for this role.",
        status: "built",
        preview: empty("done", "Nothing is waiting for your review"),
      },
      {
        id: "approvals-reject",
        title: "Send back — reason required",
        blurb: "A rejection needs a reason.",
        status: "built",
        preview: reasonDialog(
          "Send back for changes?",
          "Add a reason so the consultant knows what to fix.",
          "What needs changing…",
          "Send back",
          true,
        ),
      },
      {
        id: "approvals-conflict",
        title: "Already decided elsewhere",
        blurb: "Decided in another view or seat.",
        status: "built",
        preview: toast("info", "This screen was already decided. Refreshing."),
      },
      {
        id: "approvals-seat",
        title: "Seat switch mid-review",
        blurb: "An unsent note is at risk.",
        status: "built",
        preview: dialog(
          "Switch seat?",
          "Your unsent note on this review will be lost.",
          "Stay",
          "Switch",
          true,
        ),
      },
      {
        id: "approvals-comment",
        title: "Long comment",
        blurb: "Length and wrapping limits.",
        status: "built",
        preview: spec(
          "A comment is very long or carries a long unbroken token (a URL), overflowing the thread.",
          "Cap the length and wrap long tokens; show the author and time.",
        ),
      },
    ],
  },
  {
    id: "audit",
    label: "Audit log",
    entries: [
      {
        id: "audit-loading",
        title: "Log loading",
        blurb: "A skeleton until entries arrive.",
        status: "built",
        preview: skeleton(),
      },
      {
        id: "audit-empty",
        title: "No history yet",
        blurb: "Nothing has been recorded.",
        status: "built",
        preview: empty("idle", "No changes recorded yet"),
      },
      {
        id: "audit-filter-empty",
        title: "Filter — no match",
        blurb: "Filters exclude everything.",
        status: "built",
        preview: empty(
          "idle",
          "No changes match these filters",
          undefined,
          <Button variant="outline" size="sm">
            Clear filters
          </Button>,
        ),
      },
      {
        id: "audit-denied",
        title: "Access denied",
        blurb: "The viewer can't see the audit log.",
        status: "built",
        preview: (
          <PageState
            className={PREVIEW_FIT}
            fin="needs-input"
            title="You don't have access to the audit log."
            body="Ask an administrator for access in Configuration."
          />
        ),
      },
      {
        id: "audit-beforeafter",
        title: "Before → after",
        blurb: "Show the real change, not a collapsed label.",
        status: "built",
        preview: (
          <Stage>
            <div className="flex w-fit max-w-2xl items-center gap-3 rounded-lg border bg-card px-4 py-3 text-sm">
              <span className="text-muted-foreground line-through">
                SUM(iva_vendite)
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="font-medium text-foreground">
                SUM(iva_vendite) − note_credito
              </span>
            </div>
          </Stage>
        ),
      },
      {
        id: "audit-kinds",
        title: "Added / removed / updated",
        blurb: "Each change kind reads distinctly.",
        status: "built",
        preview: spec(
          "A field was added (no before), removed (no after), or updated (both).",
          "Render each distinctly — added shows no before, removed shows no after, updated shows both.",
        ),
      },
    ],
  },
  {
    id: "config",
    label: "Configuration",
    entries: [
      {
        id: "config-loading",
        title: "Directory loading",
        blurb: "A skeleton for the user list.",
        status: "built",
        preview: skeleton(),
      },
      {
        id: "config-empty",
        title: "No users match",
        blurb: "A filter excludes everyone.",
        status: "built",
        preview: empty("idle", "No users match"),
      },
      {
        id: "config-deactivate",
        title: "Deactivate a user",
        blurb: "Confirm a user being switched off.",
        status: "built",
        preview: dialog(
          "Deactivate Marco Rossi?",
          "They keep their history but can't sign in.",
          "Cancel",
          "Deactivate",
          true,
        ),
      },
      {
        id: "config-last-admin",
        title: "Last admin guard",
        blurb: "Can't lock out the only admin.",
        status: "built",
        preview: blocked("Deactivate", "You can't deactivate the only administrator."),
      },
      {
        id: "config-saved",
        title: "Permissions saved",
        blurb: "A real save with feedback.",
        status: "built",
        preview: toast("success", "Permissions updated."),
      },
      {
        id: "config-zero-screens",
        title: "Non-admin with 0 screens",
        blurb: "A user who'd see an empty workspace.",
        status: "built",
        preview: (
          <Stage>
            <NoticeBanner
              tone="warning"
              icon={<TriangleAlert aria-hidden />}
              className="max-w-2xl"
            >
              This user will have an empty workspace.
            </NoticeBanner>
          </Stage>
        ),
      },
    ],
  },

  /* ── The dead-ends — built last ──────────────────────────────────────────── */
  {
    id: "stuck",
    label: "Where users get stuck",
    entries: [
      {
        id: "stuck-form-not-found",
        title: "Forms — form not found",
        blurb: "Attach does nothing and retry fails, so Continue is blocked.",
        status: "spec",
        preview: spec(
          "A tax form can't be retrieved. Today 'Attach the form' does nothing and Retry always fails, so Continue stays blocked with no recovery.",
          "Make Attach actually attach and mark the form found; let Retry succeed; allow Skip with a reason.",
        ),
      },
      {
        id: "stuck-skip-all-forms",
        title: "Forms — every return skipped",
        blurb: "Continue blocked even when skipping was deliberate.",
        status: "spec",
        preview: spec(
          "The user deliberately skips every form, but Continue is blocked by 'Select at least one page'.",
          "Allow Continue behind a confirm: 'You've skipped all forms. Continue anyway?'",
        ),
      },
      {
        id: "stuck-required-gate",
        title: "Rules / Build — required-field gate",
        blurb: "Blank-in-source cells must be filled before continuing.",
        status: "spec",
        preview: spec(
          "Opening a row whose cells are blank in the source forces you to fill them before you can continue.",
          "Require only truly mandatory fields; let known-empty source cells pass the gate.",
        ),
      },
      {
        id: "stuck-zero-boxes",
        title: "Approval / QB — 0 calculated boxes",
        blurb: "Send gated on 'generate all', but there are none to generate.",
        status: "spec",
        preview: spec(
          "A country has 0 calculated boxes, so send is gated on '0 of 0' queries and can never go through.",
          "Detect the 0-box case and allow send, or show a clear 'nothing to generate' complete state.",
        ),
      },
      {
        id: "stuck-changed-flag",
        title: "QB / Maintenance — changed flag never clears",
        blurb: "Publish blocked by pending changes with no way to resolve.",
        status: "spec",
        preview: spec(
          "Publish is blocked while there are pending changes, but nothing lets you clear them, so the country can never publish.",
          "Add an action to review and clear the changed flag so publish unblocks.",
        ),
      },
      {
        id: "stuck-ai-hang",
        title: "Any AI step — research never finishes",
        blurb: "The 'working' animation never signals done.",
        status: "spec",
        preview: spec(
          "If the AI 'working' animation never signals done, the step hangs on 'researching…' forever with no retry.",
          "Add a timeout plus a 'Taking longer than usual — Retry' fallback on every AI step.",
        ),
      },
      {
        id: "stuck-onboarded",
        title: "Approvals — can't reach 'Onboarded'",
        blurb: "Completion needs a step some countries never submit.",
        status: "spec",
        preview: spec(
          "Completion needs a step-6 approval that some countries never submit, so they stay stuck short of done.",
          "Define completion without a mandatory step 6, or clearly show which step is outstanding.",
        ),
      },
    ],
  },
];

/** Flat lookup for the detail pane and deep links. */
export function findEntry(
  id: string,
): { category: EdgeCategory; entry: EdgeEntry } | null {
  for (const category of CATALOG) {
    const entry = category.entries.find((e) => e.id === id);
    if (entry) return { category, entry };
  }
  return null;
}

export const FIRST_ENTRY_ID = CATALOG[0].entries[0].id;
