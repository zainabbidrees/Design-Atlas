"use client";

import * as React from "react";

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

export type ApprovalStatus = "pending" | "changes_requested" | "approved";

export type ApprovalDecision = {
  action: "approved" | "changes_requested";
  by: Person;
  comment: string;
  at: string; // ISO
};

export type ApprovalRequest = {
  id: string; // `${code}:step${step}` — one live request per step per country
  code: string; // country code ("de"), or "" for the illustrative seed rows
  country: string; // display name
  step: number;
  stepLabel: string;
  status: ApprovalStatus;
  submittedBy: Person;
  submittedAt: string; // ISO
  returnTypesCount: number;
  summary: string; // one line describing what's being approved
  viewHref?: string; // read-only link to the step, for the approver to inspect
  returnHref?: string; // where "Approve" / "Request changes" sends the flow back to
  decision?: ApprovalDecision;
};

type Store = { requests: ApprovalRequest[]; seeded: boolean };

const KEY = "atlas:approvals";
const EVENT = "atlas:approvals:change";

/* A couple of illustrative requests from other desks so the queue isn't empty
   before Germany's Step 4 lands — they match the "2" the sidebar badge starts on
   and can be approved or sent back like any other row. Timed into the recent
   past at seed time so the list reads naturally. */
function seedRequests(): ApprovalRequest[] {
  const now = Date.now();
  const ago = (mins: number) => new Date(now - mins * 60_000).toISOString();
  return [
    {
      id: "nl:step2",
      code: "nl",
      country: "Netherlands",
      step: 2,
      stepLabel: "Return Types",
      status: "pending",
      submittedBy: { name: "Priya Shah", title: "Tax expert", email: "priya.shah@fintua.io", initials: "PS" },
      submittedAt: ago(52),
      returnTypesCount: 3,
      summary: "3 return types confirmed for the Netherlands",
    },
    {
      id: "at:step4",
      code: "at",
      country: "Austria",
      step: 4,
      stepLabel: "Form Annotations & Box Mapping",
      status: "pending",
      submittedBy: { name: "Niamh Brennan", title: "Tax expert", email: "niamh.brennan@fintua.io", initials: "NB" },
      submittedAt: ago(140),
      returnTypesCount: 4,
      summary: "Box mapping for 4 return types in Austria",
    },
  ];
}

function freshStore(): Store {
  return { requests: seedRequests(), seeded: true };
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
    if (!parsed || !Array.isArray(parsed.requests)) throw new Error("malformed");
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

/* Submit (or re-submit) a step for approval — moves it to `pending` and clears
   any prior decision. A fresh request jumps to the top of the queue. */
export function submitForApproval(
  req: Omit<ApprovalRequest, "status" | "submittedAt" | "decision">,
): void {
  const store = loadApprovals();
  const full: ApprovalRequest = {
    ...req,
    status: "pending",
    submittedAt: new Date().toISOString(),
    decision: undefined,
  };
  const idx = store.requests.findIndex((r) => r.id === req.id);
  if (idx >= 0) {
    store.requests.splice(idx, 1);
  }
  store.requests.unshift(full);
  save(store);
}

/* The approver's call — approve, or send it back with required notes. */
export function decideApproval(
  id: string,
  action: "approved" | "changes_requested",
  comment: string,
): void {
  const store = loadApprovals();
  const r = store.requests.find((x) => x.id === id);
  if (!r) return;
  r.status = action;
  r.decision = { action, by: APPROVER, comment: comment.trim(), at: new Date().toISOString() };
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
