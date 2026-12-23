"use client";

import * as React from "react";
import { FREQUENCIES, RETURN_TYPES, DEADLINES } from "@/lib/fixed-fields";
import { MANDATORY_FIELDS } from "@/lib/mandatory-fields";
import { parseEopOffset } from "@/lib/eop";
import { GERMANY_RETURNS } from "@/lib/country-returns";

/* ── Fixed-fields catalogues (Settings) ────────────────────
   The editable copy of the canonical option sets: filing frequencies, return
   types, deadline models, payment deadlines, and subcategories. Seeded from src/lib/fixed-fields.ts
   (payment deadlines and subcategories start empty — no source list shared yet).

   A front-end prototype — kept in sessionStorage behind a versioned key with a
   window-event bus, like the invites store. The Comply sync is not wired. ───── */

export type CatalogueKey =
  | "frequencies"
  | "returnTypes"
  | "deadlines"
  | "subcategories"
  | "mandatoryFields";

/* `group` is the return-type group — set only on mandatory fields. `months`,
   `days` and `before` are the EOP rule — set on deadline models whose name is a
   plain months/days offset (the name is built from them). */

export type CatalogueItem = {
  id: string;
  name: string;
  group?: string;
  months?: number;
  days?: number;
  before?: boolean;
  /** Absent = active. An inactive item stays in Settings but is no longer offered
   *  as a choice in the onboarding steps. */
  active?: boolean;
};

/* The extra fields an add / edit can carry beyond the name. */
export type ItemExtra = Pick<CatalogueItem, "group" | "months" | "days" | "before">;

export type Catalogues = Record<CatalogueKey, CatalogueItem[]>;

const seed = (names: readonly string[], prefix: string): CatalogueItem[] =>
  names.map((name, i) => ({ id: `${prefix}-${i}`, name }));

/* Deadline names that are a plain months/days offset carry their rule, so they
   edit as months + days; the few that don't ("EOP + 15 Working Days") stay name-only. */
const seedRules = (names: readonly string[], prefix: string): CatalogueItem[] =>
  names.map((name, i) => {
    const e = parseEopOffset(name);
    const ruled = e.months !== "" || e.days !== "";
    return ruled
      ? { id: `${prefix}-${i}`, name, months: Number(e.months || 0), days: Number(e.days || 0), before: e.before }
      : { id: `${prefix}-${i}`, name };
  });

const SEED: Catalogues = {
  frequencies: seed(FREQUENCIES, "fr"),
  returnTypes: seed(RETURN_TYPES, "rt"),
  deadlines: seedRules(DEADLINES, "dl"),
  subcategories: [],
  mandatoryFields: MANDATORY_FIELDS.map((f) => ({ id: f.id, name: f.field, group: f.group })),
};

const KEY = "atlas:config:fixed-fields:v4";
const EVENT = "atlas:config:fixed-fields:change";

function isCatalogues(v: unknown): v is Catalogues {
  if (!v || typeof v !== "object") return false;
  return (Object.keys(SEED) as CatalogueKey[]).every((k) => {
    const list = (v as Catalogues)[k];
    return (
      Array.isArray(list) &&
      list.every((i) => i && typeof i.id === "string" && typeof i.name === "string")
    );
  });
}

let cache: Catalogues | null = null;

function read(): Catalogues {
  if (cache) return cache;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isCatalogues(parsed)) return (cache = parsed);
    }
  } catch {
    /* storage unavailable or malformed — fall back to the seed */
  }
  return (cache = SEED);
}

function write(next: Catalogues) {
  cache = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore — the in-memory copy still serves this session */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export function useCatalogues(): Catalogues {
  return React.useSyncExternalStore(subscribe, read, () => SEED);
}

const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();

/** True when another item in the list already carries this name — ignoring case
 *  and extra spaces. Mandatory fields are compared within their group. */
export function nameTaken(
  list: CatalogueItem[],
  name: string,
  ignoreId?: string,
  group?: string,
) {
  const n = norm(name);
  return list.some((i) => i.id !== ignoreId && i.group === group && norm(i.name) === n);
}

/* add / edit refuse a duplicate themselves, so no caller can slip the same
   thing in twice; they return false when nothing was written. */
export function addItem(key: CatalogueKey, name: string, extra: ItemExtra = {}): boolean {
  const all = read();
  if (nameTaken(all[key], name, undefined, extra.group)) return false;
  const item = { id: `${key}-${Date.now().toString(36)}`, name: name.trim(), ...extra };
  write({ ...all, [key]: [item, ...all[key]] });
  return true;
}

export function editItem(key: CatalogueKey, id: string, name: string, extra: ItemExtra = {}): boolean {
  const all = read();
  if (nameTaken(all[key], name, id, extra.group)) return false;
  write({
    ...all,
    [key]: all[key].map((i) => (i.id === id ? { ...i, name: name.trim(), ...extra } : i)),
  });
  return true;
}

export function setActive(key: CatalogueKey, id: string, active: boolean) {
  const all = read();
  write({ ...all, [key]: all[key].map((i) => (i.id === id ? { ...i, active } : i)) });
}

export function deleteItem(key: CatalogueKey, id: string) {
  const all = read();
  write({ ...all, [key]: all[key].filter((i) => i.id !== id) });
}

/* How many rows in the current return schedules use this deadline model. Only
   the filing deadline is carried on the seeded rows, so a payment use isn't
   counted yet. Rows store the deadline by name, so the count is by name. */
export function usageCount(key: CatalogueKey, name: string): number {
  if (key !== "deadlines") return 0;
  return GERMANY_RETURNS.filter((r) => r.deadline === name).length;
}
