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
 * Read-only wrapper for review mode, in two flavours:
 *
 * - `freeze` (default): the whole thing is inert and greyed — the native
 *   `disabled` fieldset makes every control inert and links are frozen too. Use
 *   it for action bars / footers, where nothing should be reachable.
 *
 * - `explore`: the step BODY for an approver. It stays full-colour and fully
 *   explorable — open rows, search, switch tabs, view evidence, scroll — so the
 *   reviewer can actually see everything that was done; only the editing
 *   affordances go inert (see `.review-explore` in globals.css). This is the fix
 *   for the old blanket freeze, which greyed the data and blocked the very
 *   disclosures a reviewer needs.
 *
 * When inactive it is a transparent passthrough.
 */
/* Explore-mode read-only styling, as Tailwind arbitrary variants (underscores
   become spaces). Editing affordances — matched by their action labels or an
   explicit [data-edit] — go inert and dim; value fields can't be typed into; the
   search box and every disclosure/navigation control stay live. */
const EXPLORE_READONLY = [
  "[&_[aria-label^='Edit_']]:pointer-events-none [&_[aria-label^='Edit_']]:opacity-40",
  "[&_[aria-label^='Delete_']]:pointer-events-none [&_[aria-label^='Delete_']]:opacity-40",
  "[&_[aria-label^='Remove_']]:pointer-events-none [&_[aria-label^='Remove_']]:opacity-40",
  "[&_[aria-label^='Add_']]:pointer-events-none [&_[aria-label^='Add_']]:opacity-40",
  "[&_[aria-label^='Select_']]:pointer-events-none [&_[aria-label^='Select_']]:opacity-40",
  "[&_[aria-label*='date_for_']]:pointer-events-none [&_[aria-label*='date_for_']]:opacity-40",
  "[&_[data-edit]]:pointer-events-none [&_[data-edit]]:opacity-40",
  "[&_input:not([type=search]):not([placeholder*='Search'])]:pointer-events-none",
  "[&_textarea]:pointer-events-none",
  "[&_select]:pointer-events-none",
].join(" ");

export function ReadOnlyFieldset({
  active,
  mode = "freeze",
  className,
  children,
}: {
  active: boolean;
  mode?: "freeze" | "explore";
  className?: string;
  children: React.ReactNode;
}) {
  const freeze = active && mode === "freeze";
  const explore = active && mode === "explore";
  return (
    <fieldset
      disabled={freeze}
      className={cn(
        "m-0 min-w-0 border-0 p-0",
        // Freeze: a disabled fieldset makes every form control inert; links are
        // frozen and every edit affordance greys out. No blanket
        // `pointer-events-none` — that would also kill wheel/scrollbar scrolling.
        freeze &&
          "[&_a]:pointer-events-none [&_a]:opacity-45 [&_button]:opacity-45 [&_input]:opacity-45 [&_textarea]:opacity-45 [&_[role=checkbox]]:opacity-45 [&_[role=switch]]:opacity-45",
        // Explore: the body stays live and full-colour; only editing controls go
        // inert, matched by the action labels the app gives them ("Edit …",
        // "Delete …", "Add …", "Select …", the date setters) or a [data-edit] hook.
        // Disclosures (Show detail / View evidence), search, filters, tabs and
        // pagination are untouched, so the reviewer can open and see everything.
        explore && EXPLORE_READONLY,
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
