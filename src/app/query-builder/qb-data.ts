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

/* A country reaches the Query Builder once its 5 onboarding steps are approved —
   that is, it has finished onboarding and is at the Query Builder stage or beyond
   (stageDone >= 5): the ones still at the Query Builder stage (e.g. Italy), the
   fully approved, and the already published. This is the list the dashboard shows. */
export const QB_COUNTRIES = COUNTRIES.filter((c) => c.stageDone >= 5).map((c) => ({
  code: c.code.toLowerCase(),
  name: c.name,
}));

export type QBCountry = (typeof PUBLISHED_COUNTRIES)[number];

/* The country list shows only published countries, but a direct link can point at
   a country still at the Query Builder stage — e.g. a developer opening a pending
   Query Builder submission from the Approvals queue. So resolve the display name
   from the full country list, and let the table open any real country that carries
   calculated boxes (not just published ones), never a 404. */
export function qbCountryName(code: string): string {
  const c = COUNTRIES.find((x) => x.code.toLowerCase() === code.toLowerCase());
  return c?.name ?? code.toUpperCase();
}

export function canOpenInQueryBuilder(code: string): boolean {
  const lc = code.toLowerCase();
  return COUNTRIES.some((x) => x.code.toLowerCase() === lc) && formsForCountry(lc).length > 0;
}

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
  // Belgium left to the default (not-started, no seeded SQL) so it can be tested
  // through the whole flow from scratch.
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

/* The database box id(s) a calculated box reads, pulled from its own SQL — the
   `return_box_id` it filters on (one for a direct box, the list for a sum row).
   This is the box's real identifier in the filing database; it's shown ONLY on the
   Query Builder and ONLY to a developer, never surfaced elsewhere in the product.
   Empty when the SQL reads no box id (e.g. a box returning a VAT number or the
   filing period). Derived from the box's canonical SQL, so it stays stable as the
   developer edits the SQL cell. */
export function boxIdsFromSql(sql: string): string[] {
  const ids = new Set<string>();
  for (const m of sql.matchAll(/return_box_id\s*=\s*(\d+)/gi)) ids.add(m[1]);
  for (const m of sql.matchAll(/return_box_id\s+IN\s*\(([^)]+)\)/gi)) {
    for (const part of m[1].split(",")) {
      const n = part.trim();
      if (/^\d+$/.test(n)) ids.add(n);
    }
  }
  return [...ids];
}

/* ── Rows ───────────────────────────────────────────────────────────────────── */

/** One Query Builder row — a calculated box plus its working state. */
export type QBRow = {
  id: string;
  returnType: string;
  boxName: string;
  /** The box's database id(s), from its SQL — developer-only, Query Builder only. */
  boxIds: string[];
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
      boxIds: boxIdsFromSql(q.query),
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

/* ── Comply ID status ─────────────────────────────────────────────────────────
   Before any query can be generated, each return box's ID must be provisioned in
   Comply (the upstream data source) and its data delivered. The Query Builder's
   landing screen reports, one row per return box ID, whether that data has arrived.
   The statuses here are demo scaffolding — deterministic, not a live Comply feed —
   so swap them for the real sync state when the pipeline is wired. */

export type ComplyStatus = "received" | "pending" | "error";

export const COMPLY_STATUS_LABEL: Record<ComplyStatus, string> = {
  received: "Received",
  pending: "Pending",
  error: "Error",
};

export const COMPLY_STATUS_TONE: Record<ComplyStatus, string> = {
  received: "bg-settled-quiet text-settled-foreground",
  pending: "bg-attention-quiet text-attention-foreground",
  error: "bg-risk-quiet text-risk-foreground",
};

export type ComplyRow = {
  id: string; // stable row id (the box's query id)
  code: string; // country code
  country: string; // display name
  returnType: string;
  boxName: string;
  complyId: string; // the return_box_id the box's SQL reads from
  status: ComplyStatus;
};

/* One Comply row per calculated box in a country. The Comply ID is the box's own
   return_box_id (read from its SQL) when it has one, else a stable derived id. */
export function complyRowsForCountry(code: string): ComplyRow[] {
  const country = qbCountryName(code);
  const boxes: BoxQuery[] = formsForCountry(code).flatMap((f) =>
    queriesForReturn(f.returnType, code),
  );
  return boxes.map((q) => {
    const m = q.query.match(/return_box_id\s*=\s*(\d+)/i);
    const complyId = m ? m[1] : String(4000 + Math.floor(hash01(`cid:${code}:${q.id}`) * 2000));
    const h = hash01(`comply:${code}:${q.boxName}`);
    const status: ComplyStatus = h < 0.8 ? "received" : h < 0.95 ? "pending" : "error";
    return { id: q.id, code, country, returnType: q.returnType, boxName: q.boxName, complyId, status };
  });
}

/** Comply rows across every country eligible for the Query Builder. */
export function allComplyRows(): ComplyRow[] {
  return QB_COUNTRIES.flatMap((c) => complyRowsForCountry(c.code));
}

/** Count of each Comply status in a set of rows, plus the total. */
export function complySummary(rows: ComplyRow[]): Record<ComplyStatus, number> & { total: number } {
  const n = { received: 0, pending: 0, error: 0, total: rows.length };
  for (const r of rows) n[r.status]++;
  return n;
}
