/**
 * Step 6 — Query Builder. The queries this step reviews are not new data: they
 * are derived straight from the box mapping confirmed at step four. Every box
 * whose `is_calculated` flag was ticked (= "1") and that carries a `calculation`
 * script becomes one query here — the SQL that computes that box's value at
 * filing time. A box the filer types by hand (is_calculated "0") has nothing to
 * build, so it never reaches this step.
 *
 * The source of truth is the same generated field map the step-four screen
 * reads (field-map-data.ts), so a query here traces straight back to the box it
 * was mapped from. Nothing is invented: the SQL, the calculation order, the
 * flags are the box's own cells, verbatim.
 */

import { BOX_COLUMNS, FIELD_MAP_BY_RETURN } from "../rules/field-map-data";

/* The return types step four covers, in the order its dropdown lists them. The
   Query Builder lists only the ones that actually carry calculated boxes, but
   keeps this order so a form sits in the same place across the two steps. */
const RETURN_TYPE_ORDER = [
  "Annual VAT Return",
  "VAT Return",
  "VIES Return",
  "VAT Advanced Payment",
  "Intrastat Dispatches",
  "Intrastat Arrivals",
] as const;

/** One calculated box, lifted to the query that fills it. */
export type BoxQuery = {
  /** `${returnType}:${boxName}:${position}` — stable across re-renders. */
  id: string;
  returnType: string;
  /** The box's machine name, e.g. `box_81_vat`. */
  boxName: string;
  /** Human label if the mapping carries one, else the box name. */
  displayName: string;
  /** What the box reports, in English and the local language. */
  description: string;
  localDescription: string;
  /** Where the box sits on the form, and the order it is computed in. */
  position: string;
  calculationOrder: string;
  /** The SELECT that computes the box value — the query itself. */
  query: string;
  /** A box computed only when a condition holds carries that condition's SQL. */
  condition: string;
  /** Format flags carried through from the mapping. */
  isList: boolean;
  isRounded: boolean;
  roundingMethod: string;
  /** The WTS field id and any mapping note, shown in the detail panel. */
  wtsFieldId: string;
  infoNote: string;
};

const col = (key: string) => BOX_COLUMNS.findIndex((c) => c.key === key);
const I = {
  boxName: col("box_name"),
  displayName: col("display_name"),
  description: col("return_box_description"),
  local: col("return_box_description_local_language"),
  isCalculated: col("is_calculated"),
  calculation: col("calculation"),
  position: col("position_nr"),
  returnType: col("return_type"),
  isList: col("is_list"),
  isRounded: col("is_rounded"),
  roundingMethod: col("rounding_method"),
  calcOrder: col("calculation_order"),
  isConditionChecked: col("is_condition_checked"),
  conditionScript: col("condition_script"),
  wtsFieldId: col("wts_field_id"),
  infoNote: col("info_note"),
};

/** A calculation order for sorting — a blank order sinks to the bottom. */
const orderValue = (raw: string) => {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
};

/**
 * The queries for one return type: its calculated boxes, in calculation order.
 * A box counts only when `is_calculated` is ticked and a `calculation` script is
 * present — a ticked box with no script has nothing to run, so it is left out.
 */
/* Stable 0..1 pseudo-random from a string (FNV-1a), so a country keeps its own
   deterministic subset of the fixture — no randomness at render time. */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/* How much of the fixture a country keeps (0.55–1.0), stable per country. */
function keepRatio(code: string): number {
  return 0.55 + hash01(`ratio:${code}`) * 0.45;
}

/* Whether a box belongs to a country's set. The box CONTENT is the shared
   field-map fixture until real per-country data lands; this only varies WHICH
   boxes each country lists, so the table reflects the chosen country. */
function countryHasBox(code: string, id: string): boolean {
  return !code || hash01(`${code}:${id}`) < keepRatio(code);
}

/**
 * The queries for one return type, optionally narrowed to a country's own set.
 */
export function queriesForReturn(returnType: string, code?: string): BoxQuery[] {
  const rows = FIELD_MAP_BY_RETURN[returnType] ?? [];
  const all = rows
    .map((row, i) => ({ row, i }))
    .filter(
      ({ row }) =>
        row[I.isCalculated] === "1" && (row[I.calculation] ?? "").trim() !== "",
    )
    .map(({ row, i }) => {
      const boxName = row[I.boxName] ?? "";
      const position = row[I.position] ?? "";
      const condition =
        row[I.isConditionChecked] === "1"
          ? (row[I.conditionScript] ?? "").trim()
          : "";
      return {
        id: `${returnType}:${boxName}:${position || i}`,
        returnType,
        boxName,
        displayName: (row[I.displayName] ?? "").trim() || boxName,
        description: (row[I.description] ?? "").trim(),
        localDescription: (row[I.local] ?? "").trim(),
        position,
        calculationOrder: (row[I.calcOrder] ?? "").trim(),
        query: (row[I.calculation] ?? "").trim(),
        condition,
        isList: row[I.isList] === "1",
        isRounded: row[I.isRounded] === "1",
        roundingMethod: (row[I.roundingMethod] ?? "").trim(),
        wtsFieldId: (row[I.wtsFieldId] ?? "").trim(),
        infoNote: (row[I.infoNote] ?? "").trim(),
      };
    })
    .sort(
      (a, b) =>
        orderValue(a.calculationOrder) - orderValue(b.calculationOrder) ||
        orderValue(a.position) - orderValue(b.position) ||
        a.boxName.localeCompare(b.boxName),
    );
  return code ? all.filter((q) => countryHasBox(code, q.id)) : all;
}

/** A form that reaches the Query Builder — a return type with ≥1 query. */
export type QueryForm = { returnType: string; count: number };

/** The forms that carry calculated boxes for a country (all forms if no code),
 *  in step-four order. */
export function formsForCountry(code?: string): QueryForm[] {
  return RETURN_TYPE_ORDER.map((returnType) => ({
    returnType,
    count: queriesForReturn(returnType, code).length,
  })).filter((f) => f.count > 0);
}

/** A country's total calculated boxes across its forms (all forms if no code). */
export function totalForCountry(code?: string): number {
  return formsForCountry(code).reduce((n, f) => n + f.count, 0);
}

/** Every return type that carries calculated boxes, in step-four order. */
export const QUERY_FORMS: QueryForm[] = formsForCountry();

/** Queries across every form — the whole fixture's headline total. */
export const TOTAL_QUERIES = QUERY_FORMS.reduce((n, f) => n + f.count, 0);
