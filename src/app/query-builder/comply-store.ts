"use client";

/**
 * Comply pipeline store — the writable, sessionStorage-backed bridge between the
 * Countries dashboard and the Query Builder, following the same KEY + EVENT +
 * parse-guarded load/save + hook shape as the approvals and maintenance stores.
 *
 * It owns one thing: how far each country has got along the *after-onboarding*
 * pipeline the dashboard button walks through —
 *
 *   (5 steps approved) → Send to Comply → queries built → sent for approval →
 *   developer approves → Publish.
 *
 * A country is "in the pipeline" once Send to Comply is pressed; its stage then
 * mirrors the Query Builder's own status for that country. Both screens read this
 * store, so pressing Send to Comply on the dashboard makes the country appear in
 * the Query Builder, and a developer approving its queries there flips the
 * dashboard button to Publish — live, across screens.
 *
 * All front-end scaffolding, no backend. The seed stages are Zainab's to adjust.
 */

import * as React from "react";
import { COUNTRIES } from "../countries/page";
import { ROLE_PERSON, fmtWhen, type Role } from "@/lib/approvals";
import type { Notification, NotifIcon, NotifTone } from "@/lib/notifications";

/* A country's stage in the pipeline — the same set of values as the Query Builder's
   own per-country status, kept as its own union so this store doesn't pull in
   qb-data (which reads COUNTRIES at module load and would form an import cycle with
   the dashboard). Presence in the store means it has been sent to Comply. */
export type ComplyStage =
  | "not-started"
  | "in-progress"
  | "waiting-approval"
  | "ready-to-publish"
  | "published";

/* The country's display name, resolved from the dashboard list at call time (never
   at module load — COUNTRIES is a live binding across the import cycle). */
function countryName(code: string): string {
  const c = COUNTRIES.find((x) => x.code.toLowerCase() === code.toLowerCase());
  return c?.name ?? code.toUpperCase();
}

/* A notification tagged with the seat it's for, so the bell can filter by role. */
type StoredNotif = Notification & { role: Role };

export type ComplyStore = {
  /** code (lowercase) → stage. A code present here has been sent to Comply. */
  stages: Record<string, ComplyStage>;
  /** Role-targeted notifications fired by pipeline actions (for the bell). */
  notifs: StoredNotif[];
  seeded: boolean;
  /** Transient: true once this session has read the store, so screens can tell
     "still loading" from "genuinely empty". */
  hydrated?: boolean;
};

const KEY = "atlas:comply:v1";
const EVENT = "atlas:comply:change";

let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${seq++}`;

/* ── Seed ─────────────────────────────────────────────────────────────────────
   Seed the store from the dashboard fixtures so the pipeline shows a real spread
   without any interaction:
     · every published country                      → published
     · a country sitting at the Query Builder stage  → waiting-approval (queries
                                                        built, with a developer)
     · Ireland (approved, a resting example)         → ready-to-publish (so the
                                                        dashboard shows a Publish
                                                        at rest)
   Countries that are only "Approved" (e.g. Hungary) are deliberately left out —
   they show "Send to Comply", the start of the loop. These are demo values. */
function seedStages(): Record<string, ComplyStage> {
  const out: Record<string, ComplyStage> = {};
  for (const c of COUNTRIES) {
    const code = c.code.toLowerCase();
    if (c.status === "published") out[code] = "published";
    else if (c.stage === "Query Builder") out[code] = "waiting-approval";
    else if (c.code === "IE") out[code] = "ready-to-publish";
  }
  return out;
}

function freshStore(): ComplyStore {
  return { stages: seedStages(), notifs: [], seeded: true };
}

function isValid(s: unknown): s is ComplyStore {
  return (
    !!s &&
    typeof s === "object" &&
    typeof (s as ComplyStore).stages === "object" &&
    Array.isArray((s as ComplyStore).notifs)
  );
}

export function loadComply(): ComplyStore {
  if (typeof window === "undefined") return { stages: {}, notifs: [], seeded: false };
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) {
      const s = freshStore();
      sessionStorage.setItem(KEY, JSON.stringify(s));
      return s;
    }
    const parsed = JSON.parse(raw) as ComplyStore;
    if (!isValid(parsed)) throw new Error("malformed");
    return parsed;
  } catch {
    sessionStorage.removeItem(KEY);
    const s = freshStore();
    sessionStorage.setItem(KEY, JSON.stringify(s));
    return s;
  }
}

function save(store: ComplyStore) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* private mode — the event still updates live readers */
  }
  window.dispatchEvent(new Event(EVENT));
}

function notify(
  store: ComplyStore,
  role: Role,
  n: { title: string; body: string; icon: NotifIcon; tone: NotifTone },
) {
  store.notifs.push({
    role,
    id: uid("cn"),
    title: n.title,
    body: n.body,
    time: fmtWhen(new Date().toISOString()),
    bucket: "today",
    icon: n.icon,
    tone: n.tone,
  });
}

/* ── Mutations ────────────────────────────────────────────────────────────────── */

/** The consultant sends an approved country to Comply: it enters the pipeline and
    becomes visible in the Query Builder, queries not yet begun. */
export function sendToComply(code: string, byRole: Role = "consultant") {
  const store = loadComply();
  const lc = code.toLowerCase();
  if (store.stages[lc]) return; // already in the pipeline
  store.stages[lc] = "not-started";
  notify(store, "developer", {
    title: "Country sent to Comply",
    body: `${ROLE_PERSON[byRole].name} sent ${countryName(lc)} to Comply — ready to build its queries.`,
    icon: "data",
    tone: "attention",
  });
  save(store);
}

/** The Query Builder writes a country's stage as it moves (built, sent, approved,
    published). Keeps the dashboard button in step with the query table. */
export function setComplyStage(code: string, stage: ComplyStage) {
  const store = loadComply();
  const lc = code.toLowerCase();
  if (store.stages[lc] === stage) return;
  store.stages[lc] = stage;
  save(store);
}

/** A developer approves a country's queries: it becomes ready to publish, and the
    consultant hears that the dashboard's Send to Comply has become Publish. */
export function approveQueries(code: string, byRole: Role = "developer") {
  const store = loadComply();
  const lc = code.toLowerCase();
  store.stages[lc] = "ready-to-publish";
  notify(store, "consultant", {
    title: "Queries approved",
    body: `${ROLE_PERSON[byRole].name} approved ${countryName(lc)}'s queries — you can publish it now.`,
    icon: "approved",
    tone: "settled",
  });
  save(store);
}

/** A developer sends a country's queries back to the editor with a note. */
export function sendQueriesBack(code: string, byRole: Role = "developer", note = "") {
  const store = loadComply();
  const lc = code.toLowerCase();
  store.stages[lc] = "in-progress";
  notify(store, "consultant", {
    title: "Queries sent back",
    body: `${ROLE_PERSON[byRole].name} sent ${countryName(lc)}'s queries back${note ? `: "${note}"` : "."}`,
    icon: "rejected",
    tone: "risk",
  });
  save(store);
}

/** The consultant publishes from the dashboard: the pipeline is complete. */
export function publishComply(code: string) {
  const store = loadComply();
  store.stages[code.toLowerCase()] = "published";
  save(store);
}

/* ── Selectors ────────────────────────────────────────────────────────────────── */

/** The stage for a country, or undefined when it hasn't been sent to Comply. */
export function complyStageOf(store: ComplyStore, code: string): ComplyStage | undefined {
  return store.stages[code.toLowerCase()];
}

/** Notifications for a seat, for the bell to merge in (newest first). */
export function complyNotifications(store: ComplyStore, role: Role): Notification[] {
  return store.notifs
    .filter((n) => n.role === role)
    .slice()
    .reverse()
    .map(({ role: _role, ...n }) => n);
}

/* ── Hook ─────────────────────────────────────────────────────────────────────── */

export function useComply(): ComplyStore {
  const [store, setStore] = React.useState<ComplyStore>(() => ({
    stages: {},
    notifs: [],
    seeded: false,
    hydrated: false,
  }));
  React.useEffect(() => {
    const read = () => setStore({ ...loadComply(), hydrated: true });
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  return store;
}
