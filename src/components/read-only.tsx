"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, ArrowRight, ArrowLeft } from "lucide-react";
import { cn } from "cn";

/* Read-only review mode. When a step is reached from the Query Builder (step 6)
   through the stepper, the link carries `?view`, and the step renders as a
   read-only snapshot: you can read everything and jump between steps, but every
   control is disabled so nothing is edited by mistake. The signal is the
   presence of the `view` search param (its value is not used). */

/** True when the current step was opened in review mode (`?view` present). */
export function useReviewMode(): boolean {
  const params = useSearchParams();
  return params.has("view");
}

/** True when the agent's opening animation should be skipped — either review
 *  mode, or a plain back/forward jump via the stepper (`?jump`). The agent only
 *  "works" on the genuine first arrival (Continue); navigating the step bar just
 *  views or edits the step, so the intro is skipped. Unlike review mode this
 *  does NOT make the step read-only. */
export function useSkipIntro(): boolean {
  const params = useSearchParams();
  return params.has("view") || params.has("jump");
}

/**
 * Disables every form control inside it when `active`, using a native disabled
 * <fieldset> — so buttons, inputs, checkboxes and selects all go inert without
 * touching each one. Links (navigation) are not form controls, so the stepper
 * and Back keep working. When inactive it is a transparent passthrough.
 */
export function ReadOnlyFieldset({
  active,
  className,
  children,
}: {
  active: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset
      disabled={active}
      className={cn(
        "m-0 min-w-0 border-0 p-0",
        // In review mode the step is read-only: the native `disabled` fieldset
        // makes every form control (buttons, inputs, checkboxes, selects) inert,
        // and links are frozen too, while every edit affordance greys out and the
        // data stays legible. We deliberately do NOT blanket `pointer-events-none`
        // on the whole fieldset — that would also kill wheel/scrollbar scrolling,
        // so the reviewer could never reach the off-screen columns of a wide
        // table. Blocking only links keeps scroll containers scrollable.
        active &&
          "[&_a]:pointer-events-none [&_a]:opacity-45 [&_button]:opacity-45 [&_input]:opacity-45 [&_textarea]:opacity-45 [&_[role=checkbox]]:opacity-45 [&_[role=switch]]:opacity-45",
        className,
      )}
    >
      {children}
    </fieldset>
  );
}

/** True when the step was opened from the approvals screen (`?from=approvals`),
 *  so it can offer a way straight back there. */
export function useFromApprovals(): boolean {
  return useSearchParams().get("from") === "approvals";
}

/** A quiet "back to approvals" link, shown on a step opened from the approvals
 *  screen so the consultant can return to where they came from. */
export function BackToApprovalsLink() {
  return (
    <Link
      href="/approvals"
      className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <ArrowLeft className="size-4" aria-hidden /> Back to approvals
    </Link>
  );
}

/** The strip that tells the approver this step is being reviewed, not edited,
 *  with a way straight back to the Pending Approvals dashboard. (`code` is kept
 *  for callers but no longer used — the review seat belongs to the approver.) */
export function ViewOnlyBanner(_: { code?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-edge bg-brand-quiet px-4 py-3">
      <p className="inline-flex items-center gap-2 text-sm text-primary">
        <Eye className="size-4 shrink-0" aria-hidden />
        <span>
          <span className="font-medium">Review mode</span> — this step is read-only.
        </span>
      </p>
      <Link
        href="/approvals"
        className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        Back to approval dashboard <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );
}
