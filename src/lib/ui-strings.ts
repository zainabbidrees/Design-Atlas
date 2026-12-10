/**
 * ATLAS UI copy — the single source of truth for shared "state" language.
 *
 * This is the design-system wording for the global states every screen leans on
 * (loading, error, not-found, empty, confirm-to-leave, conflict, read-only…).
 * Components import from here instead of hard-coding copy, so the voice stays
 * consistent and the team edits wording in one place.
 *
 * Voice: short, specific, calm. Say what happened and the one next action.
 * No blame, no jargon.
 *
 * NOTE: every value here is a proposal drawn from the "Edge-Case State & Message
 * Spec" and is meant to be reviewed/approved before it ships. Functions are used
 * wherever a value interpolates (country, action, person, role, query).
 */

export const globalState = {
  /** Route-level error boundary (error.tsx) — an unexpected render error. */
  routeError: {
    title: "Something went wrong on this page.",
    body: "Try reloading.",
    retry: "Reload",
  },

  /** 404 — a page or route that doesn't exist (not-found.tsx). */
  notFound: {
    title: "We couldn't find that page.",
    body: "The page may have moved, or the link may be wrong.",
    action: "Back to Countries",
  },

  /** Unknown country code on a /countries/[code] step. */
  unknownCountry: {
    title: (code: string) => `${code.toUpperCase()} has no data yet.`,
    body: "There's nothing to show for this country — head back to Countries to continue.",
    primary: "Back to Countries",
    secondary: "Add a country",
  },

  /** Browser can't persist (private mode / full storage) — dismissible banner. */
  storageUnavailable: {
    message:
      "Your browser isn't letting us save progress — changes on this page may be lost.",
    dismiss: "Dismiss",
  },

  /** Leaving a screen with unsaved edits — confirm dialog. */
  unsavedLeave: {
    title: "Leave without saving?",
    body: "Your changes on this step will be lost.",
    stay: "Stay",
    leave: "Leave",
  },

  /** An action failed (save / approve / publish / generate) — error toast + Retry. */
  actionError: {
    /** e.g. actionError.message("publish Germany") */
    message: (action: string) => `Couldn't ${action}. Nothing was changed.`,
    retry: "Retry",
  },

  /** Action already done elsewhere (conflict) — notice + refresh. */
  conflict: {
    /** e.g. conflict.message("approved", "Marco Rossi") */
    message: (pastAction: string, who: string) =>
      `This was already ${pastAction} by ${who}. Refreshing to the latest.`,
  },

  /** Search / filter returned nothing (distinct from a truly empty list). */
  noResults: {
    title: (query: string) => `No matches for "${query}".`,
    body: "Clear filters to see everything.",
    action: "Clear filters",
  },

  /** Generic empty list fallback — screens should prefer their own first-run copy. */
  emptyList: {
    title: "Nothing here yet.",
  },

  /** Success of a meaningful action — keep it specific, never a bare "Saved." */
  success: {
    sentForApproval: (country: string) => `${country} sent for approval.`,
    published: (country: string) => `${country} published.`,
    saved: "Changes saved.",
  },

  /** Notifications empty states. */
  notifications: {
    emptyToday: "You're all caught up.",
    emptyOther: "Nothing here.",
  },

  /** Read-only / wrong-role on an editable screen — banner. */
  readOnly: {
    /** e.g. readOnly.banner("Tax Expert") */
    banner: (role: string) => `You're viewing as ${role}.`,
  },
} as const;
