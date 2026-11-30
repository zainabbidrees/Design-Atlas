"use client";

import * as React from "react";
import type { Confidence } from "@/components/confidence";

/* ── Approval store ────────────────────────────────────────────────────────────
   A step the expert submits for sign-off doesn't advance on its own — it waits
   for an approver to approve it or send it back with changes. This records that
   hand-off so three screens stay in step with one another:

     • the step itself (Step 4), which blocks "Continue" until it's approved,
     • the Approvals screen, where the approver reviews and decides,
     • the sidebar badge, which counts what's still pending.

   It's a front-end stand-in for what the back end really does: the same browser
   session plays the expert on the step and the approver on /approvals, so the
   team can walk the whole flow. Persisted to sessionStorage (same store Step 3's
   drafts and the wizard overlay use), with the same parse-guard so a stale or
   malformed value is discarded, not crashed on. Writes dispatch a window event
   so every mounted reader re-reads — sessionStorage doesn't fire `storage` in the
   same tab. */

export type Person = { name: string; title: string; email: string; initials: string };

/* The two people in the demo. One session, two hats: the expert builds the step,
   the approver signs it off. Same @fintua.io domain the rest of the app uses. */
export const EXPERT: Person = {
  name: "Marco Rossi",
  title: "Tax expert",
  email: "marco.rossi@fintua.io",
  initials: "MR",
};

export const APPROVER: Person = {
  name: "Elena Fischer",
  title: "Senior Approver",
  email: "elena.fischer@fintua.io",
  initials: "EF",
};

/* The steps that go through sign-off, in order. Select Country and Tax Form
   Retrieval carry no judgement, so they're never reviewed. `step` is the number
   the store keys a request by (`${code}:step${step}`); `route` is the step's own
   page, so the progress tracker can link back to it to edit and resubmit. */
export const APPROVABLE_STEPS: { step: number; label: string; route: string }[] = [
  { step: 2, label: "Return Types", route: "returns" },
  { step: 4, label: "Form Annotations & Box Mapping", route: "rules" },
  { step: 5, label: "Tax Rules Generation", route: "build" },
  { step: 6, label: "Query Builder", route: "approval" },
];

export type ApprovalStatus = "pending" | "changes_requested" | "approved";

export type ApprovalDecision = {
  action: "approved" | "changes_requested";
  by: Person;
  comment: string;
  at: string; // ISO
};

/* ── Line items ────────────────────────────────────────────────────────────────
   A submission isn't approved whole — the approver signs off the individual
   things inside it (each return type, each box mapping) one at a time. An item
   starts `pending`; the approver either `approved` it (a note is optional) or
   `rejected` it (a note is required, so the expert knows what to fix). The
   request's own status is DERIVED from its items — never set directly — so the
   step page and the sidebar badge stay honest without a second source of truth. */
export type ItemStatus = "pending" | "approved" | "rejected";

export type ApprovalItem = {
  id: string; // stable within the request
  title: string; // the thing being signed off ("VAT Return")
  detail: string; // one line of what it is
  confidence?: Confidence; // how sure Fin was, when it filled this
  reason?: string; // the "why" behind that confidence
  status: ItemStatus;
  note?: string; // the approver's comment — optional on approve, required on reject
  decidedBy?: Person;
  decidedAt?: string; // ISO
};

/* What a step hands to the store when it submits — items without their review
   state yet (they all start pending). */
export type ApprovalItemSeed = Pick<ApprovalItem, "id" | "title" | "detail" | "confidence" | "reason">;

export type ApprovalRequest = {
  id: string; // `${code}:step${step}` — one live request per step per country
  code: string; // country code ("de"), or "" for the illustrative seed rows
  country: string; // display name
  step: number;
  stepLabel: string;
  status: ApprovalStatus; // derived from items
  submittedBy: Person;
  submittedAt: string; // ISO
  returnTypesCount: number;
  summary: string; // one line describing what's being approved
  items: ApprovalItem[]; // the things to sign off, one row each
  viewHref?: string; // read-only link to the step, for the approver to inspect
  returnHref?: string; // where the flow returns to once reviewed
  decision?: ApprovalDecision; // set once every item is resolved
};

type Store = { requests: ApprovalRequest[]; seeded: boolean };

/* v2: the store now carries per-item review state. A pre-item value from an
   earlier session has no `items`, so the suffix lets `loadApprovals` ignore it
   and reseed rather than render a request with nothing to review. */
const KEY = "atlas:approvals:v2";
const EVENT = "atlas:approvals:change";

/* A couple of illustrative requests from other desks so the queue isn't empty
   before Germany's Step 4 lands — they match the "2" the sidebar badge starts on
   and can be approved or sent back like any other row. Timed into the recent
   past at seed time so the list reads naturally. */
function seedRequests(): ApprovalRequest[] {
  const now = Date.now();
  const ago = (mins: number) => new Date(now - mins * 60_000).toISOString();
  const pending = (items: ApprovalItemSeed[]): ApprovalItem[] =>
    items.map((it) => ({ ...it, status: "pending" }));

  return [
    // A Step 2 submission (Return Types) — waiting since before Germany's lands.
    recompute({
      id: "nl:step2",
      code: "nl",
      country: "Netherlands",
      step: 2,
      stepLabel: "Return Types",
      status: "pending",
      submittedBy: { name: "Priya Shah", title: "Tax expert", email: "priya.shah@fintua.io", initials: "PS" },
      submittedAt: ago(52),
      returnTypesCount: 3,
      summary: "Return types and filing frequencies for the Netherlands",
      items: pending([
        {
          id: "vat",
          title: "VAT Return",
          detail: "Monthly · standard periodic VAT return",
          confidence: "high",
          reason: "Frequency and deadline matched a confirmed source.",
        },
        {
          id: "esl",
          title: "EC Sales List (VIES)",
          detail: "Quarterly · intra-Community supplies",
          confidence: "medium",
          reason: "Threshold rule inferred — monthly vs. quarterly needs a check.",
        },
        {
          id: "annual",
          title: "Annual VAT Return",
          detail: "Annually · year-end reconciliation",
          confidence: "high",
          reason: "Deadline resolved from the filing calendar.",
        },
      ]),
    }),
    // A Step 4 submission (Box Mapping) from another desk.
    recompute({
      id: "at:step4",
      code: "at",
      country: "Austria",
      step: 4,
      stepLabel: "Form Annotations & Box Mapping",
      status: "pending",
      submittedBy: { name: "Niamh Brennan", title: "Tax expert", email: "niamh.brennan@fintua.io", initials: "NB" },
      submittedAt: ago(140),
      returnTypesCount: 4,
      summary: "Box mapping across 4 return types for Austria",
      items: pending([
        {
          id: "vat",
          title: "VAT Return — box mapping",
          detail: "Taxable turnover and input-tax boxes mapped to source fields",
          confidence: "high",
          reason: "Every target box resolved to a schema field.",
        },
        {
          id: "annual",
          title: "Annual VAT Return — box mapping",
          detail: "Year-end boxes mapped from the periodic returns",
          confidence: "medium",
          reason: "Two carry-forward boxes matched by label, not schema id.",
        },
        {
          id: "esl",
          title: "EC Sales List (VIES) — box mapping",
          detail: "Customer VAT number and supply-value boxes",
          confidence: "high",
          reason: "All boxes matched the recapitulative schema.",
        },
        {
          id: "intrastat",
          title: "Intrastat — box mapping",
          detail: "Dispatch boxes mapped to the statistical schema",
          confidence: "low",
          reason: "No schema match for the commodity-code box — needs review.",
        },
      ]),
    }),
  ];
}

function freshStore(): Store {
  return { requests: seedRequests(), seeded: true };
}

/* A loaded request is trustworthy only if it carries an items array; anything
   older is from before v2 and gets dropped so the store reseeds cleanly. */
function isValidRequest(r: unknown): r is ApprovalRequest {
  return !!r && typeof r === "object" && Array.isArray((r as ApprovalRequest).items);
}

export function loadApprovals(): Store {
  if (typeof window === "undefined") return { requests: [], seeded: false };
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) {
      const s = freshStore();
      sessionStorage.setItem(KEY, JSON.stringify(s));
      return s;
    }
    const parsed = JSON.parse(raw) as Store;
    if (!parsed || !Array.isArray(parsed.requests) || !parsed.requests.every(isValidRequest)) {
      throw new Error("malformed");
    }
    return parsed;
  } catch {
    sessionStorage.removeItem(KEY);
    const s = freshStore();
    sessionStorage.setItem(KEY, JSON.stringify(s));
    return s;
  }
}

function save(store: Store) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable (private mode) — the in-memory event still updates
       mounted readers for this session. */
  }
  window.dispatchEvent(new Event(EVENT));
}

/* Re-read a request's status (and decision) from its items — the single rule the
   whole app trusts. Still anything pending → the request is pending. Otherwise
   anything rejected → changes are needed; else it's fully approved. The request
   decision is a rollup so the step page can show one line without re-deriving it:
   the lone rejection's note, or a count when several were sent back. */
export function recompute(r: ApprovalRequest): ApprovalRequest {
  const pending = r.items.filter((i) => i.status === "pending");
  const rejected = r.items.filter((i) => i.status === "rejected");

  if (pending.length > 0) {
    r.status = "pending";
    r.decision = undefined;
    return r;
  }

  // Everything is resolved — stamp the decision with the latest item time.
  const at =
    r.items
      .map((i) => i.decidedAt)
      .filter(Boolean)
      .sort()
      .at(-1) ?? new Date().toISOString();

  if (rejected.length > 0) {
    const comment =
      rejected.length === 1 && rejected[0].note
        ? rejected[0].note
        : `${rejected.length} of ${r.items.length} items sent back for changes.`;
    r.status = "changes_requested";
    r.decision = { action: "changes_requested", by: APPROVER, comment, at };
  } else {
    r.status = "approved";
    r.decision = { action: "approved", by: APPROVER, comment: "", at };
  }
  return r;
}

/* Submit (or re-submit) a step for approval. Every item starts `pending`, which
   makes the request pending, and a fresh request jumps to the top of the queue.
   Items are passed as seeds (no review state) so a step can't accidentally
   pre-decide its own rows. */
export function submitForApproval(
  req: Omit<ApprovalRequest, "status" | "submittedAt" | "decision" | "items"> & {
    items: ApprovalItemSeed[];
  },
): void {
  const store = loadApprovals();
  const full = recompute({
    ...req,
    items: req.items.map((it) => ({ ...it, status: "pending" })),
    status: "pending",
    submittedAt: new Date().toISOString(),
    decision: undefined,
  });
  const idx = store.requests.findIndex((r) => r.id === req.id);
  if (idx >= 0) store.requests.splice(idx, 1);
  store.requests.unshift(full);
  save(store);
}

/* The approver's per-item call — sign off one thing, or send just that one back.
   A rejection carries the required note; an approval's note is optional. The
   request's status follows from `recompute`. */
export function decideItem(
  requestId: string,
  itemId: string,
  action: "approved" | "rejected",
  note: string,
): void {
  const store = loadApprovals();
  const r = store.requests.find((x) => x.id === requestId);
  if (!r) return;
  const item = r.items.find((i) => i.id === itemId);
  if (!item) return;
  item.status = action;
  item.note = note.trim() || undefined;
  item.decidedBy = APPROVER;
  item.decidedAt = new Date().toISOString();
  recompute(r);
  save(store);
}

/* Reopen a decided item — back to pending, note and stamp cleared. Lets the
   approver change their mind, and re-derives the request. */
export function reopenItem(requestId: string, itemId: string): void {
  const store = loadApprovals();
  const r = store.requests.find((x) => x.id === requestId);
  if (!r) return;
  const item = r.items.find((i) => i.id === itemId);
  if (!item) return;
  item.status = "pending";
  item.note = undefined;
  item.decidedBy = undefined;
  item.decidedAt = undefined;
  recompute(r);
  save(store);
}

/* Approve every item still pending in one go — the only bulk action, and it
   never needs a note (approvals don't). Rejections stay one at a time, because
   each needs its own reason. */
export function approveRemaining(requestId: string): void {
  const store = loadApprovals();
  const r = store.requests.find((x) => x.id === requestId);
  if (!r) return;
  const now = new Date().toISOString();
  for (const item of r.items) {
    if (item.status === "pending") {
      item.status = "approved";
      item.decidedBy = APPROVER;
      item.decidedAt = now;
    }
  }
  recompute(r);
  save(store);
}

/* ── React bindings ─────────────────────────────────────────────────────────── */

export function useApprovals(): Store {
  const [store, setStore] = React.useState<Store>({ requests: [], seeded: false });
  React.useEffect(() => {
    const read = () => setStore(loadApprovals());
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  return store;
}

export function useApprovalRequest(id: string): ApprovalRequest | undefined {
  const { requests } = useApprovals();
  return requests.find((r) => r.id === id);
}

export function pendingCount(requests: ApprovalRequest[]): number {
  return requests.filter((r) => r.status === "pending").length;
}

/* How many individual things are still waiting on a decision, across the queue —
   the number the Approvals header leads with. */
export function pendingItemCount(requests: ApprovalRequest[]): number {
  return requests.reduce(
    (n, r) => n + r.items.filter((i) => i.status === "pending").length,
    0,
  );
}

/* ── Formatting ─────────────────────────────────────────────────────────────── */

/* A compact "when" — relative for the last hour, otherwise a dated stamp that
   matches the System activity screen's `d MMM yyyy · HH:mm`. */
export function fmtWhen(iso: string): string {
  const then = new Date(iso);
  const mins = Math.round((Date.now() - then.getTime()) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const date = then.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const time = then.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${date} · ${time}`;
}
