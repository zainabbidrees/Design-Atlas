"use client";

import * as React from "react";
import { FREQUENCIES, RETURN_TYPES, DEADLINES } from "@/lib/fixed-fields";
import { MANDATORY_FIELDS } from "@/lib/mandatory-fields";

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
  | "paymentDeadlines"
  | "subcategories"
  | "mandatoryFields";

/* `group` is the return-type group — set only on mandatory fields. */
export type CatalogueItem = { id: string; name: string; group?: string };

export type Catalogues = Record<CatalogueKey, CatalogueItem[]>;

const seed = (names: readonly string[], prefix: string): CatalogueItem[] =>
  names.map((name, i) => ({ id: `${prefix}-${i}`, name }));

const SEED: Catalogues = {
  frequencies: seed(FREQUENCIES, "fr"),
  returnTypes: seed(RETURN_TYPES, "rt"),
  deadlines: seed(DEADLINES, "dl"),
  paymentDeadlines: [],
  subcategories: [],
  mandatoryFields: MANDATORY_FIELDS.map((f) => ({ id: f.id, name: f.field, group: f.group })),
};

const KEY = "atlas:config:fixed-fields:v1";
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

/** True when another item in the list already carries this name (case-insensitive). */
export function nameTaken(
  list: CatalogueItem[],
  name: string,
  ignoreId?: string,
  group?: string,
) {
  const n = name.trim().toLowerCase();
  return list.some(
    (i) => i.id !== ignoreId && i.group === group && i.name.trim().toLowerCase() === n,
  );
}

export function addItem(key: CatalogueKey, name: string, group?: string) {
  const all = read();
  const item = { id: `${key}-${Date.now().toString(36)}`, name: name.trim(), group };
  write({ ...all, [key]: [item, ...all[key]] });
}

export function editItem(key: CatalogueKey, id: string, name: string, group?: string) {
  const all = read();
  write({
    ...all,
    [key]: all[key].map((i) => (i.id === id ? { ...i, name: name.trim(), group } : i)),
  });
}

export function deleteItem(key: CatalogueKey, id: string) {
  const all = read();
  write({ ...all, [key]: all[key].filter((i) => i.id !== id) });
}
