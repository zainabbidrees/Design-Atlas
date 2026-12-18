"use client";

import * as React from "react";
import { STEP_ROUTES } from "@/components/onboard-stepper";

/* ── Approval workflow store ───────────────────────────────────────────────────
   A country is onboarded one screen at a time, and each screen the consultant
   fills is submitted for approval on its own. A submitted screen locks and waits
   for one approver — from the group assigned to that screen — to review it and
   either approve it or send it back. This records the whole hand-off so every
   view stays in step:

     • the step itself, which locks "Continue" until its screen is approved,
     • the Pending Approvals screen, where an approver reviews and decides,
     • the consultant's progress tracker, and the sidebar badge.

   It's a front-end stand-in for what the back end really does: one browser
   session plays all three seats (consultant, Tax Expert, Developer) via the role
   switcher, so the team can walk the whole flow. Persisted to sessionStorage
   (same store the wizard overlay uses), with a parse-guard so a stale value is
   dropped, not crashed on. Writes dispatch a window event so every mounted reader
   re-reads — sessionStorage doesn't fire `storage` in the same tab.

   Approval is SCREEN-LEVEL: one decision finalizes a whole screen (not each row).
   The reviewer group per screen is an admin Setting (out of scope here), so until
   that's built the default below stands: every screen → Tax Expert, except the
   Query Builder → Developer. ─────────────────────────────────────────────────── */

export type Person = { name: string; title: string; email: string; initials: string };

/* ── Roles & people ───────────────────────────────────────────────────────────
   Three seats. The consultant fills and submits; the two approver groups sign
   off the screens assigned to them. Same @fintua.io domain the rest uses. */
export type Role = "consultant" | "tax_expert" | "developer" | "admin";
export type Group = "tax_expert" | "developer"; // the approver groups

export const CONSULTANT: Person = {
  name: "Marco Rossi",
  title: "Editor",
  email: "marco.rossi@fintua.io",
  initials: "MR",
};

export const TAX_EXPERT: Person = {
  name: "Elena Fischer",
  title: "Approver",
  email: "elena.fischer@fintua.io",
  initials: "EF",
};

export const DEVELOPER: Person = {
  name: "Lars Pedersen",
  title: "Developer",
  email: "lars.pedersen@fintua.io",
  initials: "LP",
};

/* The admin seat. Only an Administrator can see the Configuration area, so this
   seat exists for walking that perspective in the prototype. */
export const ADMINISTRATOR: Person = {
  name: "Annelies Vermeulen",
  title: "Administrator",
  email: "annelies.vermeulen@fintua.io",
  initials: "AV",
};

/* Back-compat aliases for earlier code: the "expert" who filled the wizard is the
   consultant; the "approver" is the Tax Expert. */
export const EXPERT = CONSULTANT;
export const APPROVER = TAX_EXPERT;

export const ROLE_PERSON: Record<Role, Person> = {
  consultant: CONSULTANT,
  tax_expert: TAX_EXPERT,
  developer: DEVELOPER,
  admin: ADMINISTRATOR,
};

export const ROLE_LABEL: Record<Role, string> = {
  consultant: "Editor",
  tax_expert: "Approver",
  developer: "Developer",
  admin: "Administrator",
};

export const GROUP_LABEL: Record<Group, string> = {
  tax_expert: "Approver",
  developer: "Developer",
};

/* The approver who represents a group (one acting member stands in for the group
   in this demo — one decision is enough, so the rest never need a face). */
export function personForGroup(group: Group): Person {
  return group === "developer" ? DEVELOPER : TAX_EXPERT;
}

/* Which seat a person sits in — used to tag their messages by role. */
export function roleOf(p: Person): Role {
  if (p.email === DEVELOPER.email) return "developer";
  if (p.email === TAX_EXPERT.email) return "tax_expert";
  return "consultant";
}

/* ── Approvable screens + their reviewer group ────────────────────────────────
   Return Types and Tax Form Retrieval carry no judgement, so they're never
   reviewed. `step` is the number the store keys a request by (`${code}:step${n}`);
   `route` is the screen's own page. `group` is the DEFAULT assignment that stands
   in for the admin Setting — every screen to the Tax Expert, bar the Query
   Builder, which goes to the Developer. */
export const APPROVABLE_STEPS: {
  step: number;
  label: string;
  route: string;
  group: Group;
}[] = [
  { step: 2, label: "Frequencies & Deadlines", route: "returns", group: "tax_expert" },
  { step: 4, label: "Form Annotations & Return Boxes", route: "rules", group: "tax_expert" },
  { step: 5, label: "Tax Rules Generation", route: "build", group: "tax_expert" },
  { step: 6, label: "Query Builder", route: "approval", group: "developer" },
];

export function stepMeta(step: number) {
  return APPROVABLE_STEPS.find((s) => s.step === step);
}

/* The approvable screens that belong to the onboarding flow (the stepper) — the
   Query Builder is approvable too but lives on its own in the sidebar, so it's
   not one of a country's onboarding steps. Keyed off the stepper's own routes so
   it follows the flow if it changes. */
export function onboardingApprovableSteps() {
  return APPROVABLE_STEPS.filter((s) => (STEP_ROUTES as readonly string[]).includes(s.route));
}

export function groupForStep(step: number): Group {
  return stepMeta(step)?.group ?? "tax_expert";
}

/* Where an approvable screen opens for its reviewer. Every onboarding screen is
   its own step page under /countries/[code]; the Query Builder is the exception —
   it moved out of the flow to its own /query-builder tool, so it never lives at
   /countries/[code]/approval (that route no longer exists). Centralised here so a
   screen that moves again is one edit, never a dead "Open" link in the queue. */
export function screenHref(code: string, route: string, view = false): string {
  if (route === "approval") return `/query-builder?country=${code}`;
  return `/countries/${code}/${route}${view ? "?view" : ""}`;
}

/* ── Status & the comment thread ──────────────────────────────────────────────
   A screen with no request is a Draft (editable). Once submitted it's Pending
   (locked), then Approved (locked) or Rejected (editable, back to the consultant
   — who can edit and resubmit, or just add a message, after which the approver
   can still approve it). `edit_requested` is reserved for the edit-request flow. */
export type ScreenStatus = "pending" | "approved" | "rejected" | "edit_requested";

/* Kept for the progress tracker's status map — the three it renders. */
export type ApprovalStatus = ScreenStatus;

export type MessageKind =
  | "submit"
  | "resubmit"
  | "comment"
  | "approved"
  | "rejected"
  | "edit_request"
  | "edit_approved"
  | "edit_rejected";

export type Message = {
  id: string;
  by: Person;
  role: Role;
  kind: MessageKind;
  body: string; // the comment text; "" for a bare submit/approve
  at: string; // ISO
};

export type ApprovalRequest = {
  id: string; // `${code}:step${step}` — one live request per screen per country
  code: string; // country code ("de"), or a seed's code
  country: string; // display name
  step: number;
  stepLabel: string;
  route: string;
  group: Group; // the reviewer group for this screen
  status: ScreenStatus;
  submittedBy: Person; // the consultant who submitted
  submittedAt: string; // ISO — last submit/resubmit
  decidedBy?: Person; // who approved/rejected, once decided
  decidedAt?: string; // ISO
  returnTypesCount?: number;
  summary?: string; // one line describing what's under review
  messages: Message[]; // the comment thread, oldest first
  viewHref?: string; // read-only link to the screen, for the approver
  returnHref?: string; // where the step page lives, for the consultant
};

type Store = { requests: ApprovalRequest[]; seeded: boolean };

/* v3: screen-level model (one decision per screen) with a comment thread —
   replaces the earlier per-item shape, so the key bump drops any stale value. */
/* v4: drops any request cached with the Query Builder's old /countries/[code]/approval
   link (that route is gone) so the queue reseeds with /query-builder links. */
const KEY = "atlas:approvals:v4";
const EVENT = "atlas:approvals:change";

let msgSeq = 0;
function msg(by: Person, kind: MessageKind, body: string, at: string): Message {
  return { id: `m${Date.now().toString(36)}-${msgSeq++}`, by, role: roleOf(by), kind, body, at };
}

/* Illustrative submissions from other desks so the queues aren't empty before
   Germany's screens land — a couple for the Tax Expert group and one for the
   Developer, timed into the recent past so the list reads naturally. */
function seedRequests(): ApprovalRequest[] {
  const now = Date.now();
  const ago = (mins: number) => new Date(now - mins * 60_000).toISOString();
  const consultant = (name: string, initials: string): Person => ({
    name,
    title: "Editor",
    email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@fintua.io`,
    initials,
  });

  const make = (
    code: string,
    country: string,
    step: number,
    by: Person,
    submittedMins: number,
    returnTypesCount: number,
    summary: string,
  ): ApprovalRequest => {
    const meta = stepMeta(step)!;
    const at = ago(submittedMins);
    return {
      id: `${code}:step${step}`,
      code,
      country,
      step,
      stepLabel: meta.label,
      route: meta.route,
      group: meta.group,
      status: "pending",
      submittedBy: by,
      submittedAt: at,
      returnTypesCount,
      summary,
      messages: [msg(by, "submit", "", at)],
      viewHref: screenHref(code, meta.route, true),
      returnHref: screenHref(code, meta.route),
    };
  };

  const priya = consultant("Priya Shah", "PS");
  const lucas = consultant("Lucas Moreau", "LM");

  return [
    // Tax Expert queue — Netherlands has one screen pending.
    make("nl", "Netherlands", 2, priya, 52, 3, "Return types and filing frequencies for the Netherlands"),
    // Developer queue — Italy's Query Builder.
    make("it", "Italy", 6, lucas, 95, 4, "Query Builder SQL for Italy's 4 return types"),
  ];
}

function freshStore(): Store {
  return { requests: seedRequests(), seeded: true };
}

/* A loaded request is trustworthy only if it carries a messages array; anything
   older is from a previous shape and gets dropped so the store reseeds cleanly. */
function isValidRequest(r: unknown): r is ApprovalRequest {
  return !!r && typeof r === "object" && Array.isArray((r as ApprovalRequest).messages);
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
    /* storage unavailable (private mode) — the event still updates live readers. */
  }
  window.dispatchEvent(new Event(EVENT));
}

/* ── Consultant actions ───────────────────────────────────────────────────────── */

export type SubmitInput = {
  id: string;
  code: string;
  country: string;
  step: number;
  stepLabel: string;
  submittedBy: Person;
  returnTypesCount?: number;
  summary?: string;
  viewHref?: string;
  returnHref?: string;
};

/* Submit (new) or resubmit (after a rejection) a screen for approval. Either way
   the screen goes Pending and jumps to the top of its group's queue; a resubmit
   keeps the existing thread and appends a resubmit note. */
export function submitForApproval(input: SubmitInput): void {
  const store = loadApprovals();
  const now = new Date().toISOString();
  const group = groupForStep(input.step);
  const existing = store.requests.find((r) => r.id === input.id);

  if (existing) {
    existing.status = "pending";
    existing.submittedBy = input.submittedBy;
    existing.submittedAt = now;
    existing.decidedBy = undefined;
    existing.decidedAt = undefined;
    existing.returnTypesCount = input.returnTypesCount;
    existing.summary = input.summary;
    existing.messages.push(msg(input.submittedBy, "resubmit", "", now));
    store.requests = [existing, ...store.requests.filter((r) => r.id !== existing.id)];
  } else {
    const full: ApprovalRequest = {
      id: input.id,
      code: input.code,
      country: input.country,
      step: input.step,
      stepLabel: input.stepLabel,
      route: stepMeta(input.step)?.route ?? "",
      group,
      status: "pending",
      submittedBy: input.submittedBy,
      submittedAt: now,
      returnTypesCount: input.returnTypesCount,
      summary: input.summary,
      messages: [msg(input.submittedBy, "submit", "", now)],
      // Fall back to the canonical route for this screen so a submission can never
      // carry a dead link, even if the caller forgot to pass one.
      viewHref: input.viewHref ?? screenHref(input.code, stepMeta(input.step)?.route ?? "", true),
      returnHref: input.returnHref ?? screenHref(input.code, stepMeta(input.step)?.route ?? ""),
    };
    store.requests.unshift(full);
  }
  save(store);
}

/* Post a plain message on a screen's thread without changing its status — lets
   the consultant answer a rejection without editing the data, after which the
   approver can still approve it. Returns false if the body is empty. */
export function postMessage(id: string, by: Person, body: string): boolean {
  if (!body.trim()) return false;
  const store = loadApprovals();
  const r = store.requests.find((x) => x.id === id);
  if (!r) return false;
  r.messages.push(msg(by, "comment", body.trim(), new Date().toISOString()));
  save(store);
  return true;
}

/* ── Approver actions ─────────────────────────────────────────────────────────── */

/* One approver's decision finalizes the whole screen. Approve needs no comment;
   reject requires one (returns false if it's missing). Once decided the screen
   leaves the group's actionable queue (approved) or returns to the consultant
   (rejected) — either way no other group member can still act on a pending item,
   because the status has moved on. */
export function decide(
  id: string,
  action: "approved" | "rejected",
  by: Person,
  comment: string,
): boolean {
  if (action === "rejected" && !comment.trim()) return false;
  const store = loadApprovals();
  const r = store.requests.find((x) => x.id === id);
  if (!r) return false;
  const at = new Date().toISOString();
  r.status = action;
  r.decidedBy = by;
  r.decidedAt = at;
  r.messages.push(msg(by, action, comment.trim(), at));
  save(store);
  return true;
}

/* ── Edit locking (consultant side) ───────────────────────────────────────────── */

export type LockState = "editable" | "locked";

/* A screen is the consultant's to edit only before it's submitted (Draft) or
   after it's sent back (Rejected). Pending and Approved are locked. */
export function lockFor(status: ScreenStatus | undefined): LockState {
  if (status === undefined || status === "rejected") return "editable";
  return "locked";
}

/* ── Queue selectors (approver side) ──────────────────────────────────────────── */

/* A screen still in play for its group — pending review, or rejected (still shown
   so the group can approve it once the consultant resolves the note). Approved
   screens have left the queue. */
export function isActionable(r: ApprovalRequest): boolean {
  return r.status === "pending" || r.status === "rejected";
}

/* Every actionable screen assigned to a group, newest first. */
export function groupQueue(requests: ApprovalRequest[], group: Group): ApprovalRequest[] {
  return requests
    .filter((r) => r.group === group && isActionable(r))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

/* The countries a group has actionable screens in, each with those screens. */
export function groupCountries(
  requests: ApprovalRequest[],
  group: Group,
): { code: string; country: string; screens: ApprovalRequest[] }[] {
  const queue = groupQueue(requests, group);
  const byCode = new Map<string, { code: string; country: string; screens: ApprovalRequest[] }>();
  for (const r of queue) {
    const entry = byCode.get(r.code) ?? { code: r.code, country: r.country, screens: [] };
    entry.screens.push(r);
    byCode.set(r.code, entry);
  }
  // Within a country, list screens by step order.
  for (const e of byCode.values()) e.screens.sort((a, b) => a.step - b.step);
  return [...byCode.values()];
}

/* How many screens a group still has to review (pending only — the badge). */
export function pendingCountForGroup(requests: ApprovalRequest[], group: Group): number {
  return requests.filter((r) => r.group === group && r.status === "pending").length;
}

/* ── Onboarding completion ────────────────────────────────────────────────────
   A country is fully onboarded only once every approvable screen is Approved.
   Such a country drops out of the Return Types picker and joins the Countries
   list. */
export function isCountryOnboarded(requests: ApprovalRequest[], code: string): boolean {
  return APPROVABLE_STEPS.every(
    (s) => requests.find((r) => r.id === `${code}:step${s.step}`)?.status === "approved",
  );
}

/* Every onboarding screen (Frequencies & Deadlines, Form Annotations, Tax Rules) for a
   country is approved. The Query Builder is signed off separately by the Developer
   group and isn't part of this — so this is the moment the editor is told their
   onboarding work has cleared approval, even if a Query Builder is still in review.
   Distinct from `isCountryOnboarded`, which requires every approvable screen. */
export function isOnboardingApproved(requests: ApprovalRequest[], code: string): boolean {
  const steps = onboardingApprovableSteps();
  return (
    steps.length > 0 &&
    steps.every(
      (s) => requests.find((r) => r.id === `${code}:step${s.step}`)?.status === "approved",
    )
  );
}

/* The countries whose onboarding steps have all been approved — with the editor
   who submitted them and when the last step cleared, so the editor's bell can tell
   them (and the confirmation email can be addressed) the moment it's done. */
export function onboardingApprovedCountries(
  requests: ApprovalRequest[],
): { code: string; country: string; submittedBy: Person; decidedAt: string }[] {
  const codes = [...new Set(requests.map((r) => r.code))];
  const steps = onboardingApprovableSteps();
  return codes
    .filter((code) => isOnboardingApproved(requests, code))
    .map((code) => {
      const reqs = steps
        .map((s) => requests.find((r) => r.id === `${code}:step${s.step}`))
        .filter((r): r is ApprovalRequest => !!r);
      const country = reqs[0]?.country ?? code;
      const submittedBy = reqs[0]?.submittedBy ?? CONSULTANT;
      // The latest decision across the onboarding steps — when the whole set cleared.
      const decidedAt =
        reqs
          .map((r) => r.decidedAt ?? r.submittedAt)
          .sort((a, b) => b.localeCompare(a))[0] ?? new Date().toISOString();
      return { code, country, submittedBy, decidedAt };
    });
}

/* The countries a consultant has started the approval process for — any country
   with at least one screen they submitted — with its display name. */
export function consultantCountries(
  requests: ApprovalRequest[],
  person: Person,
): { code: string; country: string }[] {
  const byCode = new Map<string, string>();
  for (const r of requests) {
    if (r.submittedBy.email === person.email && !byCode.has(r.code)) {
      byCode.set(r.code, r.country);
    }
  }
  return [...byCode].map(([code, country]) => ({ code, country }));
}

/* The status of one screen for a country — the store status, or "none" when the
   consultant hasn't submitted that step yet. */
export function screenStatusFor(
  requests: ApprovalRequest[],
  code: string,
  step: number,
): ScreenStatus | "none" {
  return requests.find((r) => r.id === `${code}:step${step}`)?.status ?? "none";
}

/* The countries that are fully onboarded, with their display name (from the
   requests) and the return-type count carried on the submission. */
export function onboardedCountries(
  requests: ApprovalRequest[],
): { code: string; name: string; returnTypesCount: number }[] {
  const codes = [...new Set(requests.map((r) => r.code))];
  return codes
    .filter((code) => isCountryOnboarded(requests, code))
    .map((code) => {
      const own = requests.filter((r) => r.code === code);
      return {
        code,
        name: own[0]?.country ?? code,
        returnTypesCount: own.find((r) => r.returnTypesCount)?.returnTypesCount ?? 0,
      };
    });
}

/* Total pending across every group — the generic sidebar badge fallback. */
export function pendingCount(requests: ApprovalRequest[]): number {
  return requests.filter((r) => r.status === "pending").length;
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

/* ── Current seat (role switcher) ─────────────────────────────────────────────── */

const ROLE_KEY = "atlas:role";
const ROLE_EVENT = "atlas:role:change";

export function loadRole(): Role {
  if (typeof window === "undefined") return "consultant";
  try {
    const r = sessionStorage.getItem(ROLE_KEY) as Role | null;
    return r === "tax_expert" || r === "developer" || r === "consultant" || r === "admin"
      ? r
      : "consultant";
  } catch {
    return "consultant";
  }
}

export function setRole(role: Role): void {
  try {
    sessionStorage.setItem(ROLE_KEY, role);
  } catch {
    /* ignore — the event still updates live readers */
  }
  window.dispatchEvent(new Event(ROLE_EVENT));
}

/* The seat the session is currently acting as. Starts as the consultant; the
   switcher moves it to an approver group so the team can walk every perspective. */
export function useRole(): [Role, (r: Role) => void] {
  const [role, setRoleState] = React.useState<Role>("consultant");
  React.useEffect(() => {
    const read = () => setRoleState(loadRole());
    read();
    window.addEventListener(ROLE_EVENT, read);
    return () => window.removeEventListener(ROLE_EVENT, read);
  }, []);
  return [role, setRole];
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
