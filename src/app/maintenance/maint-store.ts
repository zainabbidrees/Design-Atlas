"use client";

/**
 * Maintenance store — the writable, sessionStorage-backed source of truth for the
 * Maintenance tool, following the same shape as the approvals store
 * (`src/lib/approvals.ts`): a KEY + EVENT + parse-guarded load/save + a
 * `useMaintenance()` hook that subscribes to the change event.
 *
 * It owns the live state: each published country's schedule, its runs, every
 * change's decision, the approval round-trip, and the published version. It is
 * also where the two "fire live" side effects happen (per Zainab's choice):
 * maintenance actions append real Audit log entries (read back by the Audit page)
 * and real notifications (read back by the bell), alongside a few seeds so the
 * screens aren't empty on first load.
 *
 * All front-end scaffolding — no backend. The seed values are Zainab's to adjust.
 */

import * as React from "react";
import {
  ROLE_PERSON,
  fmtWhen,
  type Role,
  type Person,
  type Message,
  type MessageKind,
} from "@/lib/approvals";
import type { AuditEntry } from "../audit/audit-data";
import type { Notification, NotifIcon, NotifTone } from "@/lib/notifications";
import { countryName } from "@/lib/countries";
import {
  maintainedCountries,
  bumpVersion,
  fmtDateTime,
  nextScheduledLabel,
  type MaintCountry,
  type MaintRun,
  type MaintChange,
  type Decision,
  type Schedule,
} from "./maint-data";

/* A notification tagged with the seat it's for, so the bell can filter by role. */
export type StoredNotif = Notification & { role: Role };

export type MaintStore = {
  countries: MaintCountry[];
  /** Maintenance-stage audit entries, newest last; merged into the Audit page. */
  auditLog: AuditEntry[];
  /** Role-targeted notifications fired by maintenance actions. */
  notifs: StoredNotif[];
  seeded: boolean;
  /** Transient (not persisted): true once this session has read the store, so
     screens can tell "still loading" from "genuinely empty". */
  hydrated?: boolean;
};

const KEY = "atlas:maintenance:v1";
const EVENT = "atlas:maintenance:change";

/* ── Seed ─────────────────────────────────────────────────────────────────────
   One country per published country, each in a distinct state so the table and
   alerts show a real spread without any interaction: Belgium is the hero (updates
   found, all pending — drive the whole flow from here), Portugal is waiting for a
   Tax Expert's approval, Austria has already had its changes applied, Australia's
   last run failed and it has no schedule. In-progress, no-updates and
   ready-to-publish are reached live by running maintenance and deciding.
   Dates sit in late Nov / early Dec 2026 (today is 03 Dec 2026). */

let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${seq++}`;

function personFor(role: Role): Person {
  return ROLE_PERSON[role];
}

function message(role: Role, kind: MessageKind, body: string, at: string): Message {
  return { id: uid("m"), by: personFor(role), role, kind, body, at };
}

function seedCountries(): MaintCountry[] {
  const MAINTAINED = maintainedCountries();
  const byCode = (code: string) =>
    MAINTAINED.find((c) => c.code === code) ?? { code, name: code.toUpperCase() };

  // ── Belgium — hero: updates found across all four areas, all pending ──────────
  const beChanges: MaintChange[] = [
    {
      id: "be-c1",
      area: "return-types",
      changeType: "changed",
      aiContext:
        "From 2027 the periodic VAT return filing deadline moves to the 15th of the following month (was the 10th), per the FPS Finance 2026 circular.",
      sourceUrl: "https://finance.belgium.be/en/vat/returns",
      sourceLabel: "finance.belgium.be",
      foundAt: "2026-12-02",
      original: "Deadline: 10th of following month",
      updated: "Deadline: 15th of following month",
      decision: "pending",
      target: { returnType: "VAT Return", label: "Periodic VAT return — filing deadline" },
    },
    {
      id: "be-c2",
      area: "return-types",
      changeType: "added",
      aiContext:
        "A new annual client listing obligation applies to taxpayers above the small-enterprise threshold, filed once a year.",
      sourceUrl: "https://finance.belgium.be/en/vat/annual-client-listing",
      sourceLabel: "finance.belgium.be",
      foundAt: "2026-12-02",
      original: null,
      updated: "Annual client listing (yearly)",
      decision: "pending",
      target: { label: "Annual client listing" },
      // A new return → a new rule-set version effective from the 2027 period, not
      // an edit to the current set (which stays valid for earlier periods).
      validFrom: "2027-01-01",
    },
    {
      id: "be-c3",
      area: "box-mapping",
      changeType: "added",
      aiContext:
        "New box 47 for reverse-charge services received from outside the EU — the net amount is reported separately from box 44.",
      sourceUrl: "https://finance.belgium.be/en/vat/box-structure",
      sourceLabel: "finance.belgium.be",
      foundAt: "2026-12-02",
      original: null,
      updated: "box_47_net",
      decision: "pending",
      target: { returnType: "VAT Return", label: "Box 47 — reverse-charge services (net)" },
      // A new box → a new mapping-rule set effective from 2027, so returns for
      // earlier periods keep filing on the current box structure.
      validFrom: "2027-01-01",
    },
    {
      id: "be-c4",
      area: "box-mapping",
      changeType: "changed",
      aiContext:
        "The rounding rule for the 19% VAT on box 177's net base changes from round-half-even to round-half-up from 2027, altering the box's calculation.",
      sourceUrl: "https://finance.belgium.be/en/vat/box-structure",
      sourceLabel: "finance.belgium.be",
      foundAt: "2026-12-02",
      original: "19% VAT on box 177 net (round half-even)",
      updated: "19% VAT on box 177 net (round half-up)",
      decision: "pending",
      // An accepted calculation change flags this box's Query Builder row (R8).
      target: { returnType: "Annual VAT Return", label: "Box 177 — VAT at 19% (calculation)" },
      flagsCalcBoxId: "box_177_vat",
    },
    {
      id: "be-c5",
      area: "tax-forms",
      changeType: "removed",
      aiContext:
        "The legacy intra-community annex (form 723) was withdrawn; its data is now carried in the periodic return.",
      sourceUrl: "https://finance.belgium.be/en/vat/forms",
      sourceLabel: "finance.belgium.be",
      foundAt: "2026-12-01",
      original: "form_723_intra_community.pdf",
      updated: null,
      decision: "pending",
      target: { label: "Form 723 — intra-community annex" },
    },
    {
      id: "be-c6",
      area: "tax-rules",
      changeType: "changed",
      aiContext:
        "The small-enterprise VAT exemption threshold rises from €25,000 to €27,500 of annual turnover from 1 Jan 2027.",
      sourceUrl: "https://finance.belgium.be/en/vat/exemption",
      sourceLabel: "finance.belgium.be",
      foundAt: "2026-12-01",
      original: "Exemption threshold: €25,000",
      updated: "Exemption threshold: €27,500",
      decision: "pending",
      target: { label: "Small-enterprise exemption threshold" },
    },
  ];
  const belgium: MaintCountry = {
    ...byCode("be"),
    schedule: { type: "monthly", startDate: "2026-06-15", startTime: "06:00" },
    version: "v1.0",
    runs: [
      {
        id: "be-r1",
        code: "be",
        runAt: "2026-12-02T06:00:00",
        status: "updates-found",
        changes: beChanges,
      },
    ],
  };

  // ── Portugal — decided by a consultant, waiting for a Tax Expert's approval ──
  const ptChanges: MaintChange[] = [
    {
      id: "pt-c1",
      area: "return-types",
      changeType: "changed",
      aiContext:
        "The recapitulative statement (VIES) moves from monthly to quarterly for taxpayers below the €50,000 intra-EU supplies threshold.",
      sourceUrl: "https://info.portaldasfinancas.gov.pt",
      sourceLabel: "portaldasfinancas.gov.pt",
      foundAt: "2026-11-28",
      original: "VIES: Monthly",
      updated: "VIES: Quarterly",
      decision: "pending",
      target: { returnType: "EC Sales List", label: "Recapitulative statement frequency" },
    },
    {
      id: "pt-c2",
      area: "tax-rules",
      changeType: "changed",
      aiContext:
        "Autonomous taxation rate on certain expenses adjusted in the 2027 state budget proposal — not yet enacted.",
      sourceUrl: "https://info.portaldasfinancas.gov.pt",
      sourceLabel: "portaldasfinancas.gov.pt",
      foundAt: "2026-11-28",
      original: "Rate: 23%",
      updated: "Rate: 25%",
      decision: "pending",
      target: { label: "Autonomous taxation rate" },
    },
  ];
  const portugal: MaintCountry = {
    ...byCode("pt"),
    schedule: { type: "weekly", startDate: "2026-09-07", startTime: "07:30" },
    version: "v1.1",
    runs: [
      {
        id: "pt-r1",
        code: "pt",
        runAt: "2026-11-28T07:30:00",
        status: "updates-found",
        changes: ptChanges,
      },
    ],
  };

  // ── Austria — changes already decided, approved and applied ──────────────────
  const atChanges: MaintChange[] = [
    {
      id: "at-c1",
      area: "box-mapping",
      changeType: "changed",
      aiContext:
        "U30 pre-registration box 022 (20% rate base) renamed and its grid position shifted in the 2026 UVA form.",
      sourceUrl: "https://www.bmf.gv.at",
      sourceLabel: "bmf.gv.at",
      foundAt: "2026-11-20",
      original: "Box 022 → grid 4a",
      updated: "Box 022 → grid 4",
      decision: "pending",
      target: { returnType: "VAT Return", label: "Box 022 — standard-rate base" },
    },
  ];
  const austria: MaintCountry = {
    ...byCode("at"),
    schedule: { type: "quarterly", startDate: "2026-04-01", startTime: "08:00" },
    version: "v1.2",
    runs: [
      {
        id: "at-r1",
        code: "at",
        runAt: "2026-11-20T08:00:00",
        status: "updates-found",
        changes: atChanges,
      },
    ],
  };

  // ── Australia — updates found, all pending (demo values, adjust freely) ───────
  const auChanges: MaintChange[] = [
    {
      id: "au-c1",
      area: "return-types",
      changeType: "changed",
      aiContext:
        "From the 2027–28 financial year, businesses with turnover under A$20m may lodge their BAS quarterly instead of monthly, per the ATO's updated reporting thresholds.",
      sourceUrl: "https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst",
      sourceLabel: "ato.gov.au",
      foundAt: "2026-12-01",
      original: "BAS lodgment: Monthly",
      updated: "BAS lodgment: Quarterly",
      decision: "pending",
      target: { returnType: "BAS", label: "BAS lodgment frequency" },
    },
    {
      id: "au-c2",
      area: "tax-rules",
      changeType: "changed",
      aiContext:
        "The GST registration turnover threshold rises from A$75,000 to A$85,000 from 1 July 2027.",
      sourceUrl:
        "https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/registering-for-gst",
      sourceLabel: "ato.gov.au",
      foundAt: "2026-12-01",
      original: "GST registration threshold: A$75,000",
      updated: "GST registration threshold: A$85,000",
      decision: "pending",
      target: { label: "GST registration threshold" },
    },
  ];
  const australia: MaintCountry = {
    ...byCode("au"),
    schedule: { type: "monthly", startDate: "2026-10-01", startTime: "11:00" },
    version: "v1.2",
    runs: [
      {
        id: "au-r1",
        code: "au",
        runAt: "2026-12-01T11:00:00",
        status: "updates-found",
        changes: auChanges,
      },
    ],
  };

  // Keep only the countries that are actually published (derived), in a stable order.
  const built = [belgium, portugal, austria, australia].filter((c) =>
    MAINTAINED.some((m) => m.code === c.code),
  );
  // Any published country without a hand-written seed gets a plain scheduled stub.
  for (const m of MAINTAINED) {
    if (!built.some((c) => c.code === m.code)) {
      built.push({
        ...m,
        schedule: { type: "monthly", startDate: "2026-10-01", startTime: "06:00" },
        version: "v1.0",
        runs: [],
      });
    }
  }
  return built;
}

function seedAudit(): AuditEntry[] {
  // Every seeded run starts fresh (all changes pending), so there's no decided
  // history to show yet — maintenance audit entries are written live as the user
  // accepts, keeps, sends for approval and publishes during the session.
  return [];
}

function seedNotifs(): StoredNotif[] {
  // See seedAudit: nothing has been decided yet, so maintenance notifications
  // are generated live as the user acts this session.
  return [];
}

function freshStore(): MaintStore {
  return { countries: seedCountries(), auditLog: seedAudit(), notifs: seedNotifs(), seeded: true };
}

function isValid(s: unknown): s is MaintStore {
  return (
    !!s &&
    typeof s === "object" &&
    Array.isArray((s as MaintStore).countries) &&
    Array.isArray((s as MaintStore).auditLog) &&
    Array.isArray((s as MaintStore).notifs)
  );
}

export function loadMaintenance(): MaintStore {
  if (typeof window === "undefined")
    return { countries: [], auditLog: [], notifs: [], seeded: false };
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) {
      const s = freshStore();
      sessionStorage.setItem(KEY, JSON.stringify(s));
      return s;
    }
    const parsed = JSON.parse(raw) as MaintStore;
    if (!isValid(parsed)) throw new Error("malformed");
    return parsed;
  } catch {
    sessionStorage.removeItem(KEY);
    const s = freshStore();
    sessionStorage.setItem(KEY, JSON.stringify(s));
    return s;
  }
}

function save(store: MaintStore) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* private mode — the event still updates live readers */
  }
  window.dispatchEvent(new Event(EVENT));
}

/* ── Internal helpers for mutations ───────────────────────────────────────────── */

function findCountry(store: MaintStore, code: string): MaintCountry | undefined {
  return store.countries.find((c) => c.code === code);
}
function findRun(store: MaintStore, code: string, runId: string): MaintRun | undefined {
  return findCountry(store, code)?.runs.find((r) => r.id === runId);
}

function logAudit(
  store: MaintStore,
  e: Omit<AuditEntry, "id" | "stage" | "at"> & { at?: string },
) {
  store.auditLog.push({
    id: uid("ma"),
    stage: "maintenance",
    at: e.at ?? new Date().toISOString(),
    countryCode: e.countryCode,
    user: e.user,
    action: e.action,
    before: e.before,
    after: e.after,
    field: e.field,
    comment: e.comment,
  });
}

function notify(
  store: MaintStore,
  roles: Role[],
  n: { title: string; body: string; icon: NotifIcon; tone: NotifTone },
) {
  for (const role of roles) {
    store.notifs.push({
      role,
      id: uid("mn"),
      title: n.title,
      body: n.body,
      time: fmtWhen(new Date().toISOString()),
      bucket: "today",
      icon: n.icon,
      tone: n.tone,
    });
  }
}

/* Seats that hold Maintenance View — who hears run/publish events (R9). */
const MAINTENANCE_VIEWERS: Role[] = ["consultant", "tax_expert", "admin"];

/* ── Mutations ────────────────────────────────────────────────────────────────── */

/** Publish-through: once a country finishes onboarding and is published (via the
 *  dashboard → Comply → Query Builder → publish pipeline), give it a Maintenance
 *  row so the tool can re-check it. Adds a fresh, scheduled country with no runs
 *  yet; no-op if it's already tracked (seeded or added earlier). The Maintenance
 *  table calls this for every newly-published country on load. */
export function ensureMaintCountry(code: string) {
  const lc = code.toLowerCase();
  const store = loadMaintenance();
  if (findCountry(store, lc)) return;
  store.countries.push({
    code: lc,
    name: countryName(lc),
    schedule: { type: "monthly", startDate: "2026-12-01", startTime: "06:00" },
    version: "v1.0",
    runs: [],
  });
  save(store);
}

/** R5 — save a country's schedule. Logs "Schedule changed" with before/after. */
export function saveSchedule(code: string, schedule: Schedule, byRole: Role) {
  const store = loadMaintenance();
  const c = findCountry(store, code);
  if (!c) return;
  const before = describeSchedule(c.schedule);
  c.schedule = schedule;
  logAudit(store, {
    countryCode: code,
    user: personFor(byRole).name,
    action: "Schedule changed",
    before,
    after: describeSchedule(schedule),
    field: `${c.name} — maintenance schedule`,
  });
  save(store);
}

export function describeSchedule(s: Schedule): string {
  if (s.type === "none") return "None";
  const label = s.type.charAt(0).toUpperCase() + s.type.slice(1);
  return `${label} · next ${nextScheduledLabel(s)}`;
}

/** R4 — start a manual run. Appends an in-progress run and logs it. The caller
    simulates the AI working, then calls `finishRun`. Returns the new run id. */
export function startRun(code: string, byRole: Role): string | null {
  const store = loadMaintenance();
  const c = findCountry(store, code);
  if (!c) return null;
  const runId = uid("run");
  c.runs.push({ id: runId, code, runAt: new Date().toISOString(), status: "in-progress", changes: [] });
  logAudit(store, {
    countryCode: code,
    user: personFor(byRole).name,
    action: "Maintenance started",
    after: "In progress",
    field: `${c.name} — manual run`,
  });
  save(store);
  return runId;
}

/** Finish an in-progress run with a demo outcome. Fires the run-finished
    notification (R9) to everyone with Maintenance View. */
export function finishRun(code: string, runId: string, outcome: "updates" | "none" | "failed") {
  const store = loadMaintenance();
  const run = findRun(store, code, runId);
  const c = findCountry(store, code);
  if (!run || !c) return;
  if (outcome === "failed") {
    run.status = "failed";
  } else if (outcome === "none") {
    run.status = "no-updates";
  } else {
    run.status = "updates-found";
    run.changes = demoChangesFor(code, runId);
  }
  const result =
    outcome === "failed"
      ? "Maintenance failed"
      : outcome === "none"
        ? "No updates found"
        : `${run.changes.length} update${run.changes.length === 1 ? "" : "s"} found`;
  notify(store, MAINTENANCE_VIEWERS, {
    title: `Maintenance run finished — ${c.name}`,
    body: `${result} on the ${fmtDateTime(new Date(run.runAt))} run.`,
    icon: outcome === "failed" ? "rejected" : outcome === "none" ? "system" : "data",
    tone: outcome === "failed" ? "risk" : outcome === "none" ? "neutral" : "attention",
  });
  save(store);
}

/* A small, generic set of found changes for a manually-triggered run, so the
   prototype always has something to review after a run. */
function demoChangesFor(code: string, runId: string): MaintChange[] {
  return [
    {
      id: `${runId}-c1`,
      area: "return-types",
      changeType: "changed",
      aiContext:
        "A filing-frequency threshold was adjusted in the latest guidance; some taxpayers move from monthly to quarterly filing.",
      sourceUrl: "https://example.gov",
      sourceLabel: "official source",
      foundAt: new Date().toISOString().slice(0, 10),
      original: "Frequency: Monthly",
      updated: "Frequency: Quarterly",
      decision: "pending",
      target: { returnType: "VAT Return", label: "Filing frequency" },
    },
    {
      id: `${runId}-c2`,
      area: "tax-rules",
      changeType: "changed",
      aiContext: "The standard VAT registration threshold was indexed for inflation.",
      sourceUrl: "https://example.gov",
      sourceLabel: "official source",
      foundAt: new Date().toISOString().slice(0, 10),
      original: "Registration threshold: 35,000",
      updated: "Registration threshold: 37,500",
      decision: "pending",
      target: { label: "VAT registration threshold" },
    },
  ];
}

/** R6 — set one change's decision (final). Logs Accepted/Kept with before/after. */
export function decideChange(
  code: string,
  runId: string,
  changeId: string,
  decision: Exclude<Decision, "pending">,
  byRole: Role,
) {
  const store = loadMaintenance();
  const run = findRun(store, code, runId);
  const c = findCountry(store, code);
  if (!run || !c) return;
  const change = run.changes.find((ch) => ch.id === changeId);
  if (!change || change.decision !== "pending") return;
  change.decision = decision;
  if (allDecidedRun(run)) run.decidedByRole = byRole;
  logAudit(store, {
    countryCode: code,
    user: personFor(byRole).name,
    action: decision === "accepted" ? "Accepted change" : "Kept original",
    before: decision === "accepted" ? change.original ?? "—" : change.updated ?? "—",
    after: decision === "accepted" ? change.updated ?? "—" : change.original ?? "—",
    field: `${c.name} — ${change.target.label}`,
  });
  save(store);
}

/** R6 — Accept all / Keep all over the rows still pending. */
export function decideAll(
  code: string,
  runId: string,
  decision: Exclude<Decision, "pending">,
  byRole: Role,
) {
  const store = loadMaintenance();
  const run = findRun(store, code, runId);
  const c = findCountry(store, code);
  if (!run || !c) return;
  for (const change of run.changes) {
    if (change.decision !== "pending") continue;
    change.decision = decision;
    logAudit(store, {
      countryCode: code,
      user: personFor(byRole).name,
      action: decision === "accepted" ? "Accepted change" : "Kept original",
      before: decision === "accepted" ? change.original ?? "—" : change.updated ?? "—",
      after: decision === "accepted" ? change.updated ?? "—" : change.original ?? "—",
      field: `${c.name} — ${change.target.label}`,
    });
  }
  if (allDecidedRun(run)) run.decidedByRole = byRole;
  save(store);
}

function allDecidedRun(run: MaintRun): boolean {
  return run.changes.length > 0 && run.changes.every((ch) => ch.decision !== "pending");
}

/** R8 — a consultant sends a decided run for a Tax Expert's approval. */
export function sendForApproval(code: string, runId: string, byRole: Role, note: string) {
  const store = loadMaintenance();
  const run = findRun(store, code, runId);
  const c = findCountry(store, code);
  if (!run || !c || !allDecidedRun(run)) return;
  run.status = "waiting-approval";
  run.sentForApproval = true;
  run.approval = "pending";
  run.decidedByRole = byRole;
  const at = new Date().toISOString();
  run.approvalThread = [...(run.approvalThread ?? []), message(byRole, "submit", note, at)];
  logAudit(store, {
    countryCode: code,
    user: personFor(byRole).name,
    action: "Sent for approval",
    before: "Pending decisions",
    after: "Waiting for approval",
    field: `${c.name} — maintenance run`,
    comment: note || undefined,
  });
  notify(store, ["tax_expert"], {
    title: "Maintenance run awaiting approval",
    body: `${personFor(byRole).name} sent ${c.name}'s maintenance changes for your approval.`,
    icon: "pending",
    tone: "attention",
  });
  save(store);
}

/** R8 — a Tax Expert approves a run, or sends it back with a comment. */
export function decideApproval(
  code: string,
  runId: string,
  action: "approved" | "sent-back",
  byRole: Role,
  comment: string,
) {
  const store = loadMaintenance();
  const run = findRun(store, code, runId);
  const c = findCountry(store, code);
  if (!run || !c) return;
  if (action === "sent-back" && !comment.trim()) return; // sending back requires a note
  const at = new Date().toISOString();
  run.approval = action === "approved" ? "approved" : "sent-back";
  run.status = "updates-found"; // back to the reviewable list; ready-to-publish derives from approval
  run.approvalThread = [
    ...(run.approvalThread ?? []),
    message(byRole, action === "approved" ? "approved" : "rejected", comment, at),
  ];
  logAudit(store, {
    countryCode: code,
    user: personFor(byRole).name,
    action: action === "approved" ? "Approved" : "Sent back",
    before: "Waiting for approval",
    after: action === "approved" ? "Approved" : "Sent back",
    field: `${c.name} — maintenance run`,
    comment: comment || undefined,
  });
  notify(store, ["consultant"], {
    title: action === "approved" ? "Maintenance run approved" : "Maintenance run sent back",
    body:
      action === "approved"
        ? `${personFor(byRole).name} approved ${c.name}'s maintenance changes — ready to publish.`
        : `${personFor(byRole).name} sent ${c.name}'s maintenance run back: "${comment}"`,
    icon: action === "approved" ? "approved" : "rejected",
    tone: action === "approved" ? "settled" : "risk",
  });
  save(store);
}

/** R8 — publish the accepted changes: bump the version, write it onto the run and
    country, flag any calculation changes for Query Builder, notify viewers. */
export function publishRun(code: string, runId: string, byRole: Role) {
  const store = loadMaintenance();
  const run = findRun(store, code, runId);
  const c = findCountry(store, code);
  if (!run || !c || !allDecidedRun(run)) return;
  if (run.changes.filter((ch) => ch.decision === "accepted").length === 0) return;
  const newVersion = bumpVersion(c.version);
  const at = new Date().toISOString();
  logAudit(store, {
    countryCode: code,
    user: personFor(byRole).name,
    action: "Published",
    before: c.version,
    after: newVersion,
    field: `${c.name} — maintenance changes applied`,
  });
  c.version = newVersion;
  run.publishedAt = at;
  run.publishedVersion = newVersion;
  notify(store, MAINTENANCE_VIEWERS, {
    title: "Maintenance changes published",
    body: `${c.name}'s accepted changes were applied — now ${newVersion}.`,
    icon: "data",
    tone: "settled",
  });
  save(store);
}

/** R3 — acknowledge an alert (hide it early for everyone) and log it. */
export function acknowledgeAlert(code: string, runId: string, byRole: Role) {
  const store = loadMaintenance();
  const run = findRun(store, code, runId);
  const c = findCountry(store, code);
  if (!run || !c) return;
  run.acknowledgedAt = new Date().toISOString();
  logAudit(store, {
    countryCode: code,
    user: personFor(byRole).name,
    action: "Alert acknowledged",
    after: "Acknowledged",
    field: `${c.name} — maintenance alert`,
  });
  save(store);
}

/* ── Selectors read by other screens ──────────────────────────────────────────── */

/** Maintenance-stage audit entries for the Audit page to merge in. */
export function maintenanceAuditEntries(store: MaintStore): AuditEntry[] {
  return store.auditLog;
}

/** Notifications for a seat, for the bell to merge in (newest first). */
export function maintenanceNotifications(store: MaintStore, role: Role): Notification[] {
  return store.notifs
    .filter((n) => n.role === role)
    .slice()
    .reverse()
    .map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      time: n.time,
      bucket: n.bucket,
      icon: n.icon,
      tone: n.tone,
    }));
}

/** Runs sent for approval and still pending — the Approvals dashboard queue. */
export function pendingMaintenanceApprovals(store: MaintStore): { country: MaintCountry; run: MaintRun }[] {
  const out: { country: MaintCountry; run: MaintRun }[] = [];
  for (const country of store.countries) {
    for (const run of country.runs) {
      if (run.sentForApproval && run.approval === "pending") out.push({ country, run });
    }
  }
  return out;
}

/** Box ids flagged "Calculation changed" by a published maintenance run (R8).
    Reads the store from sessionStorage so the Query Builder's pure row builder can
    fold the flags in (client-only; returns empty on the server). */
export function calcFlaggedBoxIds(code: string): Set<string> {
  const ids = new Set<string>();
  if (typeof window === "undefined") return ids;
  const store = loadMaintenance();
  const c = store.countries.find((x) => x.code === code.toLowerCase());
  if (!c) return ids;
  for (const run of c.runs) {
    if (!run.publishedAt) continue;
    for (const ch of run.changes) {
      if (ch.decision === "accepted" && ch.flagsCalcBoxId) ids.add(ch.flagsCalcBoxId);
    }
  }
  return ids;
}

/** Per-country status/version overrides the Countries list merges in. */
export function maintenanceCountryOverrides(
  store: MaintStore,
): Record<string, { applied: boolean; version: string }> {
  const out: Record<string, { applied: boolean; version: string }> = {};
  for (const c of store.countries) {
    const latest = c.runs[c.runs.length - 1];
    out[c.code] = { applied: !!latest?.publishedAt, version: c.version };
  }
  return out;
}

/* ── Hook ─────────────────────────────────────────────────────────────────────── */

export function useMaintenance(): MaintStore {
  const [store, setStore] = React.useState<MaintStore>(() => ({
    countries: [],
    auditLog: [],
    notifs: [],
    seeded: false,
    hydrated: false,
  }));
  React.useEffect(() => {
    const read = () => setStore({ ...loadMaintenance(), hydrated: true });
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  return store;
}
