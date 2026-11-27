/* Per-country return schedules.
 *
 * Source: Germany's real "Deadlines" DB table (Germany_Forms/Germany_db_tables.xlsx).
 * One entry per (return type, frequency) using that combination's DEFAULT deadline
 * (the rows flagged is_default = 1 in the table). Return-type names and deadline
 * names are verbatim; frequency names match src/lib/fixed-fields.ts.
 *
 * Only Germany's data exists today. Per Zainab: other countries share the same
 * fields with different values, so Germany's data stands in as the placeholder for
 * every jurisdiction until each country's own dataset is supplied.
 *
 * NOT in the source data (left to the per-country data still owed): local names,
 * per-row sources + evidence, next-due dates, non-working-day counts, and offsets.
 */

/* The agent-workflow offsets (in days) between consecutive stages, from the
   Deadlines table's offset_* columns: data-due→prepare, prepare→review,
   review→approve, approve→submit, submit→submission-due-date. */
export type ReturnOffsets = {
  dataDue: number;
  prepare: number;
  review: number;
  approve: number;
  submit: number;
};

export type CountryReturn = {
  ret: string;
  freq: string; // one of FREQUENCIES
  deadline: string; // one of the deadline names
  isDefault: 0 | 1;
  offsets: ReturnOffsets;
};

export const GERMANY_RETURNS: CountryReturn[] = [
  { ret: "VAT Return", freq: "Monthly", deadline: "EOP + 10 Days", isDefault: 1, offsets: { dataDue: 1, prepare: 0, review: 2, approve: 2, submit: 0 } },
  { ret: "VAT Return", freq: "Quarterly", deadline: "EOP + 10 Days", isDefault: 1, offsets: { dataDue: 1, prepare: 0, review: 2, approve: 2, submit: 0 } },
  { ret: "VAT Return", freq: "Annually", deadline: "EOP + 7 Months + 0 Days", isDefault: 1, offsets: { dataDue: 3, prepare: 1, review: 3, approve: 3, submit: 0 } },
  { ret: "Annual VAT Return", freq: "Annually", deadline: "EOP + 7 Months + 0 Days", isDefault: 1, offsets: { dataDue: 3, prepare: 1, review: 3, approve: 3, submit: 0 } },
  { ret: "VIES Return", freq: "Monthly", deadline: "EOP + 25 Days", isDefault: 1, offsets: { dataDue: 7, prepare: 1, review: 1, approve: 1, submit: 0 } },
  { ret: "VIES Return", freq: "Quarterly", deadline: "EOP + 25 Days", isDefault: 1, offsets: { dataDue: 7, prepare: 1, review: 1, approve: 1, submit: 0 } },
  { ret: "Intrastat Dispatches", freq: "Monthly", deadline: "EOP + 10 Days", isDefault: 1, offsets: { dataDue: 2, prepare: 2, review: 2, approve: 1, submit: 0 } },
  { ret: "Intrastat Arrivals", freq: "Monthly", deadline: "EOP + 10 Days", isDefault: 1, offsets: { dataDue: 2, prepare: 2, review: 2, approve: 1, submit: 0 } },
  { ret: "VAT Advanced Payment", freq: "Annually", deadline: "EOP - 11 Months + 10 Days", isDefault: 1, offsets: { dataDue: 1, prepare: 0, review: 2, approve: 2, submit: 0 } },
  { ret: "VAT IOSS", freq: "Monthly", deadline: "EOP + 1 Month + 0 Days", isDefault: 1, offsets: { dataDue: 3, prepare: 1, review: 3, approve: 3, submit: 0 } },
  { ret: "VAT OSS EU", freq: "Quarterly", deadline: "EOP + 1 Month + 0 Days", isDefault: 1, offsets: { dataDue: 5, prepare: 5, review: 3, approve: 3, submit: 0 } },
  { ret: "VAT OSS Non-EU", freq: "Quarterly", deadline: "EOP + 1 Month + 0 Days", isDefault: 1, offsets: { dataDue: 5, prepare: 5, review: 3, approve: 3, submit: 0 } },
  { ret: "Reconciliation", freq: "Monthly", deadline: "EOP + 15 Working Days", isDefault: 1, offsets: { dataDue: 3, prepare: 2, review: 2, approve: 1, submit: 0 } },
  { ret: "VAT Payment Request", freq: "Monthly", deadline: "EOP + 1 Month + 7 Days", isDefault: 1, offsets: { dataDue: 3, prepare: 2, review: 2, approve: 1, submit: 0 } },
  { ret: "SOX correction", freq: "Monthly", deadline: "EOP + 1 Month - 4 Working Days", isDefault: 1, offsets: { dataDue: 3, prepare: 2, review: 2, approve: 1, submit: 0 } },
  { ret: "DVR Park Template", freq: "Monthly", deadline: "EOP + 1 Month + 0 Days", isDefault: 1, offsets: { dataDue: 3, prepare: 2, review: 2, approve: 1, submit: 0 } },
  { ret: "Park Template", freq: "Monthly", deadline: "EOP + 1 Month + 0 Days", isDefault: 1, offsets: { dataDue: 3, prepare: 2, review: 2, approve: 1, submit: 0 } },
  { ret: "US VAT Park Template", freq: "Quarterly", deadline: "EOP + 1 Month + 0 Days", isDefault: 1, offsets: { dataDue: 3, prepare: 2, review: 2, approve: 1, submit: 0 } },
  { ret: "FOIP", freq: "Monthly", deadline: "EOP + 1 Month + 0 Days", isDefault: 1, offsets: { dataDue: 3, prepare: 2, review: 2, approve: 1, submit: 0 } },
  { ret: "Toblerone report", freq: "Monthly", deadline: "EOP + 10 Days", isDefault: 1, offsets: { dataDue: 3, prepare: 2, review: 2, approve: 1, submit: 0 } },
];

/* The return schedules for a jurisdiction. Germany's real data is the placeholder
   for every country until that country's own data is supplied. */
export function returnsForCountry(_code: string): CountryReturn[] {
  return GERMANY_RETURNS;
}

/* The real source document(s) behind each Germany return type, mapped from the
   files in Germany_Forms (the official PDF forms, XML schemas, and the BMF
   notice). These are the documents the agent read; the exact quotes and in-
   document locators are still owed and will attach to these per field. */
export type SourceDoc = {
  label: string;
  kind: "form" | "schema" | "notice";
  authority: string;
  note?: string;
};

export const GERMANY_SOURCES: Record<string, SourceDoc[]> = {
  "VAT Return": [
    {
      label: "USt-Voranmeldung 2026 — periodic VAT return form",
      kind: "form",
      authority: "Bundesministerium der Finanzen (BMF)",
      note: "Official form, effective 1 January 2026",
    },
    { label: "USt-Voranmeldung 2026 — XML schema", kind: "schema", authority: "ELSTER / BMF" },
    {
      label: "BMF notice — new 2026 form version (first due 7 Feb 2026)",
      kind: "notice",
      authority: "Bundesministerium der Finanzen (BMF)",
    },
  ],
  "Annual VAT Return": [
    {
      label: "USt-Erklärung 2026 — annual VAT return form",
      kind: "form",
      authority: "Bundesministerium der Finanzen (BMF)",
    },
  ],
  "VIES Return": [
    {
      label: "Zusammenfassende Meldung — recapitulative (VIES) statement form",
      kind: "form",
      authority: "Bundeszentralamt für Steuern (BZSt)",
    },
    { label: "VIES — XML schema", kind: "schema", authority: "Bundeszentralamt für Steuern (BZSt)" },
  ],
  "Intrastat Dispatches": [
    {
      label: "INSTAT — Intrastat XML schema",
      kind: "schema",
      authority: "Statistisches Bundesamt (Destatis)",
    },
  ],
  "Intrastat Arrivals": [
    {
      label: "INSTAT — Intrastat XML schema",
      kind: "schema",
      authority: "Statistisches Bundesamt (Destatis)",
    },
  ],
};

export function sourcesForReturn(ret: string): SourceDoc[] {
  return GERMANY_SOURCES[ret] ?? [];
}

/* The distinct return types a country files, in order — what Step 1 surfaces as
   "identified". Derived from the same real data Step 2 uses, so both steps agree. */
export function returnTypeNamesForCountry(_code: string): string[] {
  return [...new Set(returnsForCountry(_code).map((r) => r.ret))];
}

/* A plain-language reading of each deadline formula, so the filing-deadline
   chevron has a faithful detail to reveal. This is a literal expansion of the
   "EOP ± months ± days" formula — NOT a regulatory note. The real filing/payment
   notes (and next-due dates) are still owed, and replace these when provided. */
export const DEADLINE_READINGS: Record<string, string> = {
  "EOP + 10 Days": "Due 10 days after the end of the reporting period.",
  "EOP + 25 Days": "Due 25 days after the end of the reporting period.",
  "EOP + 15 Working Days": "Due 15 working days after the end of the reporting period.",
  "EOP + 1 Month + 0 Days": "Due one month after the end of the reporting period.",
  "EOP + 1 Month + 7 Days": "Due one month and 7 days after the end of the reporting period.",
  "EOP + 1 Month + 10 Days": "Due one month and 10 days after the end of the reporting period.",
  "EOP + 1 Month - 4 Working Days":
    "Due one month less 4 working days after the end of the reporting period.",
  "EOP + 7 Months + 0 Days": "Due 7 months after the end of the reporting period.",
  "EOP + 8 Months + 2 Days": "Due 8 months and 2 days after the end of the reporting period.",
  "EOP + 9 Months + 2 Days": "Due 9 months and 2 days after the end of the reporting period.",
  "EOP + 14 months + 0 Days": "Due 14 months after the end of the reporting period.",
  "EOP + 16 Months + 0 Days": "Due 16 months after the end of the reporting period.",
  "EOP + 17 Months + 2 Days": "Due 17 months and 2 days after the end of the reporting period.",
  "EOP + 19 Months + 0 Days": "Due 19 months after the end of the reporting period.",
  "EOP - 11 Months + 10 Days": "Offset from the end of the reporting period: −11 months, +10 days.",
};

export function deadlineReading(name: string): string {
  return DEADLINE_READINGS[name] ?? "";
}
