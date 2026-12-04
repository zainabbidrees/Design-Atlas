/**
 * Query Builder data — the redesigned, standalone tool (no longer an onboarding
 * step). It reads the same calculated boxes the onboarding step-four Field map
 * confirmed, and adds the Query Builder's own working state: which boxes already
 * carry SQL, each country's status and version, and the rows whose English
 * calculation changed after a publish and so need another look.
 *
 * The box content (return type, box name, the calculation itself) is the shared
 * field-map fixture. The status / version / "done" / "calculation changed" values
 * are demo scaffolding for the prototype — deterministic, not real per-country
 * data — so the screens can show every state. Swap these for real values when the
 * query pipeline is wired to the database (Zainab approves the demo values).
 */

import { COUNTRIES } from "../countries/page";
import {
  formsForCountry,
  queriesForReturn,
  type BoxQuery,
} from "../countries/[code]/approval/query-builder-data";

/* Only countries whose onboarding is published reach the Query Builder. */
export const PUBLISHED_COUNTRIES = COUNTRIES.filter((c) => c.status === "published").map((c) => ({
  code: c.code.toLowerCase(),
  name: c.name,
}));

export type QBCountry = (typeof PUBLISHED_COUNTRIES)[number];

/* ── The Query Builder's own per-country status ─────────────────────────────── */

export type QBStatus =
  | "not-started"
  | "in-progress"
  | "waiting-approval"
  | "ready-to-publish"
  | "published";

export const QB_STATUS_LABEL: Record<QBStatus, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  "waiting-approval": "Waiting for approval",
  "ready-to-publish": "Ready to publish",
  published: "Published",
};

/* Badge tint per status — muted for not-started, amber while in flight, purple
   waiting on a person, green once ready or live. */
export const QB_STATUS_TONE: Record<QBStatus, string> = {
  "not-started": "bg-muted text-muted-foreground",
  "in-progress": "bg-attention-quiet text-attention-foreground",
  "waiting-approval": "bg-brand-quiet text-primary",
  "ready-to-publish": "bg-settled-quiet text-settled-foreground",
  published: "bg-settled-quiet text-settled-foreground",
};

type QBFixture = {
  status: QBStatus;
  version: string;
  lastUpdated: string;
  /* Share of the country's rows that already carry SQL, 0..1. */
  doneRatio: number;
  /* How many rows are flagged "Calculation changed" and need review. */
  calcChangedCount: number;
};

/* One fixture per published country, chosen to show a different state in each.
   These are the values Zainab reviews and adjusts; nothing here is real data. */
const QB_FIXTURE: Record<string, QBFixture> = {
  be: { status: "published", version: "v1.0", lastUpdated: "18 Mar 2026", doneRatio: 1, calcChangedCount: 0 },
  pt: { status: "ready-to-publish", version: "v1.1 draft", lastUpdated: "2 Feb 2026", doneRatio: 1, calcChangedCount: 0 },
  at: { status: "in-progress", version: "v1.1 draft", lastUpdated: "12 Jun 2026", doneRatio: 0.6, calcChangedCount: 1 },
  au: { status: "not-started", version: "—", lastUpdated: "2 Apr 2026", doneRatio: 0, calcChangedCount: 0 },
};

const DEFAULT_FIXTURE: QBFixture = {
  status: "not-started",
  version: "—",
  lastUpdated: "—",
  doneRatio: 0,
  calcChangedCount: 0,
};

export function qbFixture(code: string): QBFixture {
  return QB_FIXTURE[code.toLowerCase()] ?? DEFAULT_FIXTURE;
}

/* Stable 0..1 from a string (FNV-1a), so the seeded "done" rows never shuffle
   between renders. */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/* ── English calculation text ───────────────────────────────────────────────── */

/* The Field map stores each calculated box's rule as SQL. The Query Builder shows
   that rule in plain English in the Calculation column (read-only) and keeps the
   SQL itself for the SQL Query column. This turns the stored SQL into a short
   English sentence — the same translation the old step-six view used. */
export function describeCalculation(q: BoxQuery): string {
  const sql = q.query.replace(/\s+/g, " ");
  const num = q.boxName.match(/box[_\s]?(\d+)/i)?.[1];
  const ofBox = num ? `box ${num}` : "the related box";

  if (/\*\s*1\s*\/\s*11/.test(sql)) return `One eleventh (1/11) of ${ofBox} — its VAT share.`;

  const rate = sql.match(/submitted_value\s*\*\s*(0?\.\d+)/i);
  if (rate) {
    const pct = Math.round(parseFloat(rate[1]) * 100);
    return `${pct}% VAT on the net amount in ${ofBox}.`;
  }

  if (/\bSUM\s*\(/i.test(sql)) return "The total of every reported line, summed together.";
  if (/\bCOUNT\s*\(/i.test(sql)) return "The number of reported lines.";
  if (/\bYEAR\s*\(/i.test(sql)) return "The year of the filing period.";
  if (/FORMAT\s*\([^)]*start_date[^)]*'MM'|MONTH\s*\(/i.test(sql))
    return "The month of the filing period.";
  if (/CASE\s+WHEN\s+MONTH/i.test(sql))
    return "The reporting period, worked out from the return's start and end dates.";
  if (/vat_number/i.test(sql)) return "The company's VAT number.";
  if (/tax_number/i.test(sql)) return "The company's tax number.";
  if (/entities\.name/i.test(sql)) return "The company's name.";
  if (/tax_office/i.test(sql)) return "The tax office the return is filed with.";
  if (/TOP\s+1\s+submitted_value|COALESCE/i.test(sql)) return `The value reported in ${ofBox}.`;

  return q.description || "Worked out from the return's own figures.";
}

/* ── Rows ───────────────────────────────────────────────────────────────────── */

/** One Query Builder row — a calculated box plus its working state. */
export type QBRow = {
  id: string;
  returnType: string;
  boxName: string;
  /** Plain-English calculation, read-only. */
  english: string;
  /** The box's own SQL — what Generate writes into the SQL Query cell. */
  sql: string;
  /** The SQL this row starts with: the box's SQL if seeded "done", else empty. */
  seededSql: string;
  /** Flagged because its English calculation changed after a publish. */
  calcChanged: boolean;
};

/** Every calculated box for a country, across its return types, in step order. */
export function rowsForCountry(code: string): QBRow[] {
  const fx = qbFixture(code);
  const boxes: BoxQuery[] = formsForCountry(code).flatMap((f) =>
    queriesForReturn(f.returnType, code),
  );
  return boxes.map((q, i) => {
    const seeded = hash01(`sql:${code}:${q.id}`) < fx.doneRatio;
    return {
      id: q.id,
      returnType: q.returnType,
      boxName: q.boxName,
      english: describeCalculation(q),
      sql: q.query,
      seededSql: seeded ? q.query : "",
      // The flagged rows are the first N of the country's list, so the demo
      // always has a concrete "Calculation changed" example to point at. A
      // published maintenance run can flag more — folded in by the view.
      calcChanged: i < fx.calcChangedCount,
    };
  });
}

/** The return types a country carries calculated boxes for, in step order. */
export function returnTypesForCountry(code: string): string[] {
  return formsForCountry(code).map((f) => f.returnType);
}

/** Queries done / total for a country — rows that seed with SQL, out of all. */
export function queriesDone(code: string): { done: number; total: number } {
  const rows = rowsForCountry(code);
  return { done: rows.filter((r) => r.seededSql !== "").length, total: rows.length };
}
