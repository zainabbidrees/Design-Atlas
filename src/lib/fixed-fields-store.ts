"use client";

import * as React from "react";
import { FREQUENCIES } from "@/lib/fixed-fields";
import { MANDATORY_FIELDS } from "@/lib/mandatory-fields";
import { countryLabel } from "@/lib/countries-master";
import { parseEopOffset } from "@/lib/eop";
import { GERMANY_RETURNS } from "@/lib/country-returns";
import {
  RETURN_TYPE_ROWS,
  DEADLINE_MODEL_ROWS,
  SUBCATEGORY_ROWS,
  DEDUCTIBLE_RATE_ROWS,
} from "@/lib/settings-seed";

/* ── Settings catalogues ───────────────────────────────────
   The editable copy of the master lists the onboarding steps pick from. Their
   shape follows the Compliance database tables (see src/lib/settings-seed.ts):

     returnTypes      return_types                       name, type, return_type_group_id, status
     deadlines        deadline_models                    name, end_of_period_plus_months / _days, position_nr
     subcategories    tbi_goods_services_sub_categories  code, description, detailed_description
     deductibleRates  deductible_rates                   country_id, deductible_rate, desc, start / end date, default

   Frequencies and mandatory fields keep their earlier, name-only shape. `active`
   is the Active / Inactive switch (return_types.status; the other tables have no
   such column, it is a Settings-only flag there).

   A front-end prototype — kept in sessionStorage behind a versioned key with a
   window-event bus, like the invites store. The Comply sync is not wired. ───── */

export type CatalogueKey =
  | "frequencies"
  | "returnTypes"
  | "deadlines"
  | "subcategories"
  | "mandatoryFields"
  | "deductibleRates";

export type FieldValue = string | number | boolean | null;
export type Fields = Record<string, FieldValue | undefined>;

/* Every item has an `id`, a display `name` (a real field on most lists, built from
   the columns on the others) and `active` (absent = active). Its other fields
   are the columns of its list. */
export type CatalogueItem = Fields & { id: string; name: string; active?: boolean };

export type Catalogues = Record<CatalogueKey, CatalogueItem[]>;

const str = (v: FieldValue | undefined) => (v === null || v === undefined ? "" : String(v));
const norm = (v: FieldValue | undefined) => str(v).trim().replace(/\s+/g, " ").toLowerCase();

/* What the display name of an item is, per list. */
const LABEL: Partial<Record<CatalogueKey, (f: Fields) => string>> = {
  subcategories: (f) => str(f.code).trim(),
  deductibleRates: (f) => {
    const when = f.startDate || f.endDate ? ` (${str(f.startDate) || "…"} → ${str(f.endDate) || "…"})` : "";
    return `${countryLabel(f.countryId as number | string)} · ${str(f.rate)}%${when}`;
  },
};

/* What makes an item "the same thing" as another — the uniqueness check. */
const IDENTITY: Record<CatalogueKey, (f: Fields) => string> = {
  frequencies: (f) => norm(f.name),
  returnTypes: (f) => norm(f.name),
  /* "EOP + 1 Day" and "EOP + 1 Days" are the same deadline: compare the offset
     (sign, months, days), not the wording. Names that aren't a plain offset
     ("EOP + 15 Working Days") fall back to the name. */
  deadlines: (f) => {
    const o = parseEopOffset(str(f.name));
    return o.days === "" ? norm(f.name) : `eop|${o.before}|${Number(o.months || 0)}|${Number(o.days)}`;
  },
  mandatoryFields: (f) => `${norm(f.group)}|${norm(f.name)}`,
  subcategories: (f) => norm(f.code),
  deductibleRates: (f) => [f.countryId, f.rate, f.startDate, f.endDate].map(norm).join("|"),
};

const labelOf = (key: CatalogueKey, f: Fields) => (LABEL[key]?.(f) ?? str(f.name).trim());

const SEED: Catalogues = {
  frequencies: FREQUENCIES.map((name, i) => ({ id: `fr-${i}`, name })),
  returnTypes: RETURN_TYPE_ROWS.map(([name, type, groupId, status], i) => ({
    id: `rt-${i}`,
    name,
    type,
    groupId,
    ...(status === 0 ? { active: false } : {}),
  })),
  deadlines: DEADLINE_MODEL_ROWS.map(([name, months, days, position], i) => ({
    id: `dl-${i}`,
    name,
    months,
    days,
    position,
  })),
  subcategories: SUBCATEGORY_ROWS.map(([code, description, detailed], i) => ({
    id: `sc-${i}`,
    name: code,
    code,
    description,
    detailed,
  })),
  mandatoryFields: MANDATORY_FIELDS.map((f) => ({ id: f.id, name: f.field, group: f.group })),
  deductibleRates: DEDUCTIBLE_RATE_ROWS.map(([countryId, rate], i) => ({
    id: `dr-${i}`,
    name: labelOf("deductibleRates", { countryId, rate }),
    countryId,
    rate,
    description: null,
    startDate: null,
    endDate: null,
    isDefault: false,
  })),
};

const KEY = "atlas:config:fixed-fields:v6";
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

/** True when another item in the list is already the same thing — same name (or
 *  code, or country + rate + dates, per list), ignoring case and extra spaces. */
export function isDuplicate(
  key: CatalogueKey,
  list: CatalogueItem[],
  fields: Fields,
  ignoreId?: string,
) {
  const id = IDENTITY[key](fields);
  return list.some((i) => i.id !== ignoreId && IDENTITY[key](i) === id);
}

/* add / edit refuse a duplicate themselves, so no caller can slip the same
   thing in twice; they return false when nothing was written. */
export function addItem(key: CatalogueKey, fields: Fields): boolean {
  const all = read();
  if (isDuplicate(key, all[key], fields)) return false;
  const item = {
    ...fields,
    id: `${key}-${Date.now().toString(36)}`,
    name: labelOf(key, fields),
  } as CatalogueItem;
  write({ ...all, [key]: [item, ...all[key]] });
  return true;
}

export function editItem(key: CatalogueKey, id: string, fields: Fields): boolean {
  const all = read();
  if (isDuplicate(key, all[key], fields, id)) return false;
  write({
    ...all,
    [key]: all[key].map((i) =>
      i.id === id ? ({ ...i, ...fields, id, name: labelOf(key, fields) } as CatalogueItem) : i,
    ),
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
