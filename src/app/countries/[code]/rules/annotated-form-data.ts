/* ── Step 4 fixture — the annotated form ──────────────────────────────────────
   The Umsatzsteuererklärung 2025 (USt 2 A) rendered page by page as a facsimile
   with the agent's box-mapping annotations laid over it, transcribed verbatim
   from the live reference (fintua-atlas, /countries/fi/rules).

   Every numbered line, Kennziffer, section letter and German label is taken from
   the official form. Each annotation is one of three states — mapped (a box the
   agent matched with confidence), look (a tentative match to review), or nomatch
   (nothing matched yet). The per-page counts are the sum of those states, and the
   "X to check" caption is look + nomatch. Prototype data only — no persistence. */

import type { SchemaNode } from "../forms/forms-data";

export type Status = "mapped" | "look" | "nomatch";

/* A field placeholder pill (#tax_office#) laid over an input box. */
export type Pill = { f: string; s: Status };

/* A return-box annotation (box_110) with its Kennziffer and match state. */
export type Box = { code: string; kz: string; s: Status };

/* The right-hand cluster on a labelled row: a Kennziffer chip, an optional box
   annotation, and how the value slot renders. */
export type Cluster = {
  kz?: string;
  box?: Box;
  kind: "amount" | "tax" | "flag" | "date" | "range" | "range2" | "plain";
  hint?: string; // e.g. "1 = Ja"
};

export type Row =
  | { t: "title"; x: string; year: string } // the form masthead (page 1)
  | { t: "sec"; x: string } // dark section bar — "A. Allgemeine Angaben"
  | { t: "sub"; x: string } // light sub-heading — "Umsätze zum allgemeinen Steuersatz"
  | { t: "cols"; x: string[] } // amount column headers
  | { t: "note"; x: string } // fine print (Datenschutzhinweis, hints)
  | { t: "sig"; x: string } // signature line
  | { t: "fields"; n: number; p: Pill[] } // a numbered row of #field# input pills
  | {
      t: "line";
      n?: number;
      x: string;
      sub?: string;
      right?: Cluster[]; // one cluster (net) or two (net + tax)
      total?: boolean; // a computed sum row, rendered bold with no input
    }
  | { t: "schema"; node: SchemaNode; sub?: string } // an XSD tree (Intrastat INSTAT/XML)
  | { t: "table"; heading: string; columns: string[]; count: number }; // a line table (VIES Einlagebogen, Anlage FV)

export type AnnPage = {
  n: number;
  code: string; // "2025USt2A501"
  label: string; // viewer caption ("Identifikation & allgemeine Angaben")
  top?: string; // running head ("Steuernummer") on pages 2+
  pageMark?: string; // "- 2 -"
  boxes: number;
  mapped: number;
  look: number;
  nomatch: number;
  rows: Row[];
};

/* One form within a return type's annotated set — the main form, an annex, a kept
   edition, or a manually-added upload. Pages are numbered within the form, so each
   form reads as its own document in its tab. */
export type AnnForm = {
  id: string;
  title: string; // the form's document title
  role?: string; // "Main form", "Annex · …", edition label — the tab's label
  addedManually?: boolean;
  // The period this form applies to, carried from Step 3 so the tab can show it
  // (e.g. a 2025 form and a 2026 form of the same return type). ISO "YYYY-MM-DD";
  // validTo empty = still valid.
  validFrom?: string;
  validTo?: string;
  pages: AnnPage[];
};

export type AnnotatedForm = {
  returnType: string; // "Annual VAT Return"
  docTitle: string; // "Umsatzsteuererklärung 2025 (official PDF)"
  authority: string;
  forms: AnnForm[]; // the return's forms, each with its own pages (for the per-form tabs)
  pages: AnnPage[]; // every form's pages, flattened + renumbered (box table + counts)
};

/* ── Page 1 — Identifikation & allgemeine Angaben ───────────────────────────── */

const P1: AnnPage = {
  n: 1,
  code: "2025USt2A501",
  label: "Identifikation & allgemeine Angaben",
  boxes: 23,
  mapped: 12,
  look: 10,
  nomatch: 1,
  rows: [
    { t: "title", x: "Umsatzsteuererklärung", year: "2025" },
    { t: "fields", n: 1, p: [{ f: "#tax_office#", s: "mapped" }] },
    { t: "fields", n: 2, p: [{ f: "#tax_number#", s: "mapped" }] },
    {
      t: "line",
      n: 3,
      x: "Berichtigte Steuererklärung",
      right: [{ kz: "110", box: { code: "box_110", kz: "110", s: "mapped" }, kind: "flag", hint: "1 = Ja" }],
    },
    { t: "sec", x: "A. Allgemeine Angaben" },
    { t: "fields", n: 4, p: [{ f: "#vat_id#", s: "look" }] },
    { t: "fields", n: 5, p: [{ f: "#full_name#", s: "mapped" }] },
    { t: "fields", n: 6, p: [{ f: "#trading_name#", s: "look" }] },
    { t: "fields", n: 7, p: [{ f: "#business_type#", s: "look" }] },
    { t: "fields", n: 8, p: [{ f: "#street#", s: "mapped" }] },
    {
      t: "fields",
      n: 9,
      p: [
        { f: "#house_number#", s: "mapped" },
        { f: "#house_number_suffix#", s: "look" },
        { f: "#address_supplement#", s: "nomatch" },
      ],
    },
    { t: "fields", n: 10, p: [{ f: "#postal_code#", s: "mapped" }, { f: "#city#", s: "mapped" }] },
    { t: "fields", n: 11, p: [{ f: "#po_box_postal_code#", s: "look" }, { f: "#po_box#", s: "look" }] },
    { t: "fields", n: 12, p: [{ f: "#phone#", s: "look" }] },
    { t: "fields", n: 13, p: [{ f: "#email#", s: "look" }] },
    {
      t: "line",
      n: 14,
      x: "Im Ausland ansässiger Unternehmer",
      sub: "Bitte tätigen Sie in diesem Fall auch Angaben auf der Anlage UN.",
      right: [{ kz: "125", box: { code: "box_125", kz: "125", s: "mapped" }, kind: "flag", hint: "1 = Ja" }],
    },
    {
      t: "line",
      n: 15,
      x: "Fiskalvertreter",
      sub: "Bitte tätigen Sie in diesem Fall auch Angaben auf der Anlage FV.",
      right: [{ kz: "126", box: { code: "box_126", kz: "126", s: "mapped" }, kind: "flag", hint: "1 = Ja" }],
    },
    {
      t: "line",
      n: 16,
      x: "Wechsel von der Kleinunternehmer-Regelung (§ 19 UStG) zur Regelbesteuerung",
      sub: "Datum des Wechsels",
      right: [{ kz: "136", box: { code: "box_136", kz: "136", s: "look" }, kind: "date" }],
    },
    {
      t: "line",
      x: "Dauer der Unternehmereigenschaft",
      sub: "(falls nicht vom 1. Januar bis zum 31. Dezember 2025)",
    },
    { t: "line", n: 17, x: "1. Zeitraum", right: [{ kind: "range" }] },
    { t: "line", n: 18, x: "2. Zeitraum", right: [{ kind: "range2" }] },
    {
      t: "line",
      n: 19,
      x: "Die Steuer wurde berechnet nach",
      sub: "1 = vereinbarten Entgelten (§ 16 Absatz 1 Satz 1 UStG)  2 = vereinnahmten Entgelten (§ 20 UStG)  3 = vereinnahmten Entgelten für einzelne Unternehmensteile (§ 20 Satz 2 oder § 20 Satz 3 UStG)",
      right: [{ kz: "133", box: { code: "box_133", kz: "133", s: "mapped" }, kind: "plain" }],
    },
    {
      t: "note",
      x: "Die Abschlusszahlung ist innerhalb eines Monats nach der Abgabe der Steuererklärung zu entrichten (§ 18 Absatz 4 UStG). Ein Erstattungsbetrag wird auf das dem Finanzamt benannte Konto überwiesen, soweit der Betrag nicht mit Steuerschulden verrechnet wird.",
    },
    {
      t: "line",
      n: 20,
      x: "Verrechnung des Erstattungsbetrages erwünscht / Erstattungsbetrag ist abgetreten",
      sub: "Geben Sie bitte die Verrechnungswünsche auf einem besonderen Blatt an oder auf dem beim Finanzamt erhältlichen Vordruck „Verrechnungsantrag“.",
      right: [{ kz: "129", box: { code: "box_129", kz: "129", s: "mapped" }, kind: "flag", hint: "1 = Ja" }],
    },
    {
      t: "line",
      n: 21,
      x: "Über die Angaben in der Steuererklärung hinaus sind weitere oder abweichende Angaben oder Sachverhalte zu berücksichtigen.",
      sub: "Geben Sie bitte diese auf einem gesonderten Blatt an, welches mit der Überschrift „Ergänzende Angaben zur Steuererklärung“ zu kennzeichnen ist.",
      right: [{ kz: "123", box: { code: "box_123", kz: "123", s: "look" }, kind: "flag", hint: "1 = Ja" }],
    },
    {
      t: "note",
      x: "Datenschutzhinweis: Die mit der Steuererklärung angeforderten Daten werden auf Grund der §§ 149, 150 AO sowie der §§ 18, 18b UStG erhoben. Die Angabe der Telefonnummer und der E-Mail-Adresse ist freiwillig. Informationen über die Verarbeitung personenbezogener Daten in der Steuerverwaltung und über Ihre Rechte nach der Datenschutz-Grundverordnung sowie über Ihre Ansprechpartner in Datenschutzfragen entnehmen Sie bitte dem allgemeinen Informationsschreiben der Finanzverwaltung. Dieses Informationsschreiben finden Sie unter www.finanzamt.de (unter der Rubrik „Datenschutz“) oder erhalten bei Ihrem Finanzamt.",
    },
  ],
};

/* ── Page 2 — B. Steuerpflichtige Lieferungen · Kz 177–319 ──────────────────── */

const P2: AnnPage = {
  n: 2,
  code: "2025USt2A502",
  label: "B. Steuerpflichtige Lieferungen · Kz 177–319",
  top: "Steuernummer",
  pageMark: "- 2 -",
  boxes: 9,
  mapped: 3,
  look: 4,
  nomatch: 2,
  rows: [
    { t: "sec", x: "B. Steuerpflichtige Lieferungen, sonstige Leistungen und unentgeltliche Wertabgaben" },
    { t: "cols", x: ["Bemessungsgrundlage ohne Umsatzsteuer", "Steuer"] },
    { t: "sub", x: "Umsätze zum allgemeinen Steuersatz" },
    {
      t: "line",
      n: 22,
      x: "Lieferungen und sonstige Leistungen zu 19 %",
      right: [{ kz: "177", box: { code: "box_177", kz: "177", s: "mapped" }, kind: "amount" }],
    },
    {
      t: "line",
      n: 23,
      x: "Unentgeltliche Wertabgaben — Lieferungen nach § 3 Absatz 1b UStG zu 19 %",
      right: [{ kz: "178", box: { code: "box_178", kz: "178", s: "look" }, kind: "amount" }],
    },
    {
      t: "line",
      n: 24,
      x: "Sonstige Leistungen nach § 3 Absatz 9a UStG zu 19 %",
      right: [{ kz: "179", box: { code: "box_179", kz: "179", s: "look" }, kind: "amount" }],
    },
    { t: "sub", x: "Umsätze zum ermäßigten Steuersatz von 7 %" },
    {
      t: "line",
      n: 25,
      x: "Lieferungen und sonstige Leistungen zu 7 %",
      right: [{ kz: "275", box: { code: "box_275", kz: "275", s: "mapped" }, kind: "amount" }],
    },
    {
      t: "line",
      n: 26,
      x: "Unentgeltliche Wertabgaben — Lieferungen nach § 3 Absatz 1b UStG zu 7 %",
      right: [{ kz: "195", box: { code: "box_195", kz: "195", s: "look" }, kind: "amount" }],
    },
    {
      t: "line",
      n: 27,
      x: "Sonstige Leistungen nach § 3 Absatz 9a UStG zu 7 %",
      right: [{ kz: "196", box: { code: "box_196", kz: "196", s: "look" }, kind: "amount" }],
    },
    { t: "sub", x: "Umsätze zum ermäßigten Steuersatz von 0 %" },
    {
      t: "line",
      n: 28,
      x: "Lieferungen und sonstige Leistungen zu 0 %",
      right: [{ kz: "157", box: { code: "box_157", kz: "157", s: "mapped" }, kind: "amount" }],
    },
    {
      t: "line",
      n: 29,
      x: "Unentgeltliche Wertabgaben — Lieferungen nach § 3 Absatz 1b UStG zu 0 %",
      right: [{ kz: "158", kind: "amount" }],
    },
    {
      t: "line",
      n: 30,
      x: "Sonstige Leistungen nach § 3 Absatz 9a UStG zu 0 %",
      right: [{ kz: "159", kind: "amount" }],
    },
    {
      t: "line",
      n: 31,
      x: "Umsätze zu anderen Steuersätzen",
      right: [
        { kz: "155", box: { code: "box_155", kz: "155", s: "nomatch" }, kind: "amount" },
        { kz: "156", box: { code: "box_156", kz: "156", s: "nomatch" }, kind: "tax" },
      ],
    },
    { t: "sub", x: "Umsätze land- und forstwirtschaftlicher Betriebe nach § 24 UStG" },
    {
      t: "line",
      n: 32,
      x: "Lieferungen in das übrige Gemeinschaftsgebiet an Abnehmer mit Umsatzsteuer-Identifikationsnummer",
      right: [{ kz: "777", kind: "amount" }],
    },
    {
      t: "line",
      n: 33,
      x: "Steuerpflichtige Umsätze (einschließlich unentgeltlicher Wertabgaben), für die eine Steuer nach § 24 UStG zu entrichten ist (Sägewerkserzeugnisse, Getränke und alkoholische Flüssigkeiten, z. B. Wein)",
      right: [
        { kz: "346", kind: "amount" },
        { kz: "347", kind: "tax" },
      ],
    },
    {
      t: "line",
      n: 34,
      x: "Übrige steuerpflichtige Umsätze land- und forstwirtschaftlicher Betriebe, für die keine Steuer zu entrichten ist",
      right: [{ kz: "361", kind: "amount" }],
    },
    {
      t: "sub",
      x: "Wechsel von der Kleinunternehmer-Regelung (§ 19 UStG) zur Regelbesteuerung beziehungsweise Durchschnittssatzbesteuerung (§ 24 UStG)",
    },
    {
      t: "line",
      n: 35,
      x: "Steuer (Nachsteuer) auf vereinnahmte Anzahlungen infolge des Wechsels der Besteuerungsform",
      right: [{ kz: "317", kind: "tax" }],
    },
    {
      t: "line",
      n: 36,
      x: "Nachsteuer auf versteuerte Anzahlungen und ähnlichem wegen Steuersatzänderung",
      right: [{ kz: "319", kind: "tax" }],
    },
    { t: "line", n: 37, x: "Summe der Steuer (zu übertragen in Zeile 103)", total: true, right: [{ kind: "tax" }] },
  ],
};

/* ── Page 3 — C. Steuerfreie · D. Erwerbe · E. Auslagerung · Kz 741–853 ─────── */

const P3: AnnPage = {
  n: 3,
  code: "2025USt2A503",
  label: "C, D, E · Kz 741–853",
  top: "Steuernummer",
  pageMark: "- 3 -",
  boxes: 5,
  mapped: 1,
  look: 4,
  nomatch: 0,
  rows: [
    { t: "sec", x: "C. Steuerfreie Lieferungen, sonstige Leistungen und unentgeltliche Wertabgaben" },
    { t: "cols", x: ["Bemessungsgrundlage ohne Umsatzsteuer"] },
    { t: "sub", x: "Steuerfreie Umsätze mit Vorsteuerabzug" },
    { t: "sub", x: "a) Innergemeinschaftliche Lieferungen (§ 4 Nummer 1 Buchstabe b UStG)" },
    {
      t: "line",
      n: 38,
      x: "an Abnehmer mit Umsatzsteuer-Identifikationsnummer",
      right: [{ kz: "741", box: { code: "box_741", kz: "741", s: "mapped" }, kind: "amount" }],
    },
    {
      t: "line",
      n: 39,
      x: "neuer Fahrzeuge an Abnehmer ohne Umsatzsteuer-Identifikationsnummer",
      right: [{ kz: "744", box: { code: "box_744", kz: "744", s: "look" }, kind: "amount" }],
    },
    {
      t: "line",
      n: 40,
      x: "neuer Fahrzeuge außerhalb eines Unternehmens (§ 2a UStG)",
      right: [{ kz: "749", kind: "amount" }],
    },
    {
      t: "sub",
      x: "b) Weitere steuerfreie Umsätze mit Vorsteuerabzug (z. B. nach § 4 Nummer 1 Buchstabe a, 2 bis 7 UStG)",
    },
    { t: "line", n: 41, x: "Ausfuhrlieferungen (§ 4 Nummer 1 Buchstabe a UStG)", right: [{ kz: "752", kind: "amount" }] },
    { t: "line", n: 42, x: "Umsätze nach § … UStG", right: [{ kind: "amount" }] },
    {
      t: "line",
      n: 43,
      x: "Umsätze im Sinne des Offshore-Steuerabkommens, des Zusatzabkommens zum NATO-Truppenstatut und des Ergänzungsabkommens zum Protokoll über die NATO-Hauptquartiere",
      right: [{ kind: "amount" }],
    },
    { t: "line", n: 44, x: "Reiseleistungen nach § 25 Absatz 2 UStG", right: [{ kind: "amount" }] },
    {
      t: "line",
      n: 45,
      x: "Summe der Zeilen 42 bis 44",
      right: [{ kz: "237", box: { code: "box_237", kz: "237", s: "look" }, kind: "amount" }],
    },
    { t: "sub", x: "Steuerfreie Umsätze ohne Vorsteuerabzug" },
    { t: "sub", x: "a) nicht zum Gesamtumsatz (§ 19 Absatz 2 UStG) gehörend" },
    {
      t: "line",
      n: 46,
      x: "nach § 4 Nummer 12 UStG (Vermietung und Verpachtung von Grundstücken)",
      right: [{ kz: "286", kind: "amount" }],
    },
    { t: "line", n: 47, x: "nach § 4 Nummer … UStG", right: [{ kz: "287", kind: "amount" }] },
    { t: "sub", x: "b) zum Gesamtumsatz (§ 19 Absatz 2 UStG) gehörend" },
    { t: "line", n: 48, x: "nach § 19 Absatz 1 UStG", right: [{ kz: "236", kind: "amount" }] },
    { t: "line", n: 49, x: "nach § … UStG", right: [{ kz: "240", kind: "amount" }] },
    { t: "sec", x: "D. Innergemeinschaftliche Erwerbe" },
    { t: "cols", x: ["Bemessungsgrundlage ohne Umsatzsteuer", "Steuer"] },
    {
      t: "line",
      n: 50,
      x: "Steuerfreie innergemeinschaftliche Erwerbe von bestimmten Gegenständen und Anlagegold nach §§ 4b und 25c UStG",
      right: [{ kz: "791", kind: "amount" }],
    },
    { t: "sub", x: "Steuerpflichtige innergemeinschaftliche Erwerbe (§ 1a UStG)" },
    {
      t: "line",
      n: 51,
      x: "zum Steuersatz von 19 %",
      right: [
        { kz: "781", box: { code: "box_781", kz: "781", s: "look" }, kind: "amount" },
        { kind: "tax" },
      ],
    },
    {
      t: "line",
      n: 52,
      x: "zum Steuersatz von 7 %",
      right: [
        { kz: "793", box: { code: "box_793", kz: "793", s: "look" }, kind: "amount" },
        { kind: "tax" },
      ],
    },
    { t: "line", n: 53, x: "zum Steuersatz von 0 %", right: [{ kz: "780", kind: "amount" }] },
    {
      t: "line",
      n: 54,
      x: "zu anderen Steuersätzen",
      right: [
        { kz: "798", kind: "amount" },
        { kz: "799", kind: "tax" },
      ],
    },
    {
      t: "line",
      n: 55,
      x: "neuer Fahrzeuge (§ 1b Absatz 2 und 3 UStG) von Lieferern ohne Umsatzsteuer-Identifikationsnummer zum allgemeinen Steuersatz",
      right: [
        { kz: "794", kind: "amount" },
        { kz: "796", kind: "tax" },
      ],
    },
    { t: "line", n: 56, x: "Summe der Steuer (zu übertragen in Zeile 104)", total: true, right: [{ kind: "tax" }] },
    { t: "sec", x: "E. Steuerschuldner bei Auslagerung (§ 13a Absatz 1 Nummer 6 UStG)" },
    { t: "cols", x: ["Bemessungsgrundlage ohne Umsatzsteuer", "Steuer"] },
    {
      t: "line",
      n: 57,
      x: "Lieferungen, die der Auslagerung vorangegangen sind (§ 4 Nummer 4a Satz 1 Buchstabe a Satz 2 UStG)",
      right: [
        { kz: "852", kind: "amount" },
        { kz: "853", kind: "tax" },
      ],
    },
    { t: "line", n: 58, x: "Summe der Steuer (zu übertragen in Zeile 105)", total: true, right: [{ kind: "tax" }] },
  ],
};

/* ── Page 4 — F. Dreiecksgeschäfte · G. § 13b · H. Ergänzende Angaben ────────── */

const P4: AnnPage = {
  n: 4,
  code: "2025USt2A504",
  label: "F, G, H · Kz 742–650",
  top: "Steuernummer",
  pageMark: "- 4 -",
  boxes: 0,
  mapped: 0,
  look: 0,
  nomatch: 0,
  rows: [
    { t: "sec", x: "F. Innergemeinschaftliche Dreiecksgeschäfte (§ 25b UStG)" },
    { t: "cols", x: ["Bemessungsgrundlage ohne Umsatzsteuer", "Steuer"] },
    { t: "line", n: 59, x: "Lieferungen des ersten Abnehmers", right: [{ kz: "742", kind: "amount" }] },
    { t: "sub", x: "Lieferungen, für die der letzte Abnehmer die Umsatzsteuer schuldet" },
    { t: "line", n: 60, x: "zum Steuersatz von 19 %", right: [{ kz: "751", kind: "amount" }, { kind: "tax" }] },
    { t: "line", n: 61, x: "zum Steuersatz von 7 %", right: [{ kz: "746", kind: "amount" }, { kind: "tax" }] },
    { t: "line", n: 62, x: "zum Steuersatz von 0 %", right: [{ kz: "750", kind: "amount" }, { kind: "tax" }] },
    {
      t: "line",
      n: 63,
      x: "zu anderen Steuersätzen",
      right: [
        { kz: "747", kind: "amount" },
        { kz: "748", kind: "tax" },
      ],
    },
    { t: "line", n: 64, x: "Summe der Steuer (zu übertragen in Zeile 106)", total: true, right: [{ kind: "tax" }] },
    { t: "sec", x: "G. Leistungsempfänger als Steuerschuldner (§ 13b UStG)" },
    { t: "cols", x: ["Bemessungsgrundlage ohne Umsatzsteuer", "Steuer"] },
    {
      t: "line",
      n: 65,
      x: "Sonstige Leistungen nach § 3a Absatz 2 UStG eines im übrigen Gemeinschaftsgebiet ansässigen Unternehmers (§ 13b Absatz 1 UStG)",
      right: [
        { kz: "846", kind: "amount" },
        { kz: "847", kind: "tax" },
      ],
    },
    {
      t: "line",
      n: 66,
      x: "Umsätze, die unter das GrEStG fallen (§ 13b Absatz 2 Nummer 3 UStG)",
      right: [
        { kz: "873", kind: "amount" },
        { kz: "874", kind: "tax" },
      ],
    },
    {
      t: "line",
      n: 67,
      x: "Andere Leistungen (§ 13b Absatz 2 Nummer 1, 2, 4 bis 12 UStG)",
      right: [
        { kz: "877", kind: "amount" },
        { kz: "878", kind: "tax" },
      ],
    },
    { t: "line", n: 68, x: "Summe der Steuer (zu übertragen in Zeile 107)", total: true, right: [{ kind: "tax" }] },
    { t: "sec", x: "H. Ergänzende Angaben zu Umsätzen" },
    { t: "cols", x: ["Betrag"] },
    {
      t: "line",
      n: 69,
      x: "Umsätze, die auf Grund eines Verzichts auf Steuerbefreiung (§ 9 UStG) als steuerpflichtig behandelt worden sind (in Abschnitt B enthalten)",
      right: [{ kind: "amount" }],
    },
    {
      t: "line",
      n: 70,
      x: "Steuerpflichtige Umsätze des leistenden Unternehmers, für die der Leistungsempfänger die Steuer nach § 13b Absatz 5 UStG schuldet",
      right: [{ kz: "209", kind: "amount" }],
    },
    {
      t: "line",
      n: 71,
      x: "Telekommunikations-, Rundfunk- und Fernsehdienstleistungen sowie auf elektronischem Weg erbrachte sonstige Leistungen an im übrigen Gemeinschaftsgebiet ansässige Nichtunternehmer sowie innergemeinschaftliche Fernverkäufe in das übrige Gemeinschaftsgebiet (§ 3a Absatz 5, § 3c UStG) — in Abschnitt B oder C enthalten",
      right: [{ kz: "213", kind: "amount" }],
    },
    {
      t: "line",
      n: 72,
      x: "… dieselben Leistungen, in anderen EU-Mitgliedstaaten zu versteuern",
      right: [{ kz: "214", kind: "amount" }],
    },
    {
      t: "line",
      n: 73,
      x: "Nicht steuerbare Geschäftsveräußerung im Ganzen gemäß § 1 Absatz 1a UStG",
      right: [{ kz: "211", kind: "amount" }],
    },
    {
      t: "line",
      n: 74,
      x: "Nicht steuerbare sonstige Leistungen gemäß § 18b Satz 1 Nummer 2 UStG",
      right: [{ kz: "721", kind: "amount" }],
    },
    {
      t: "line",
      n: 75,
      x: "Übrige nicht steuerbare Umsätze (Leistungsort nicht im Inland)",
      right: [{ kz: "205", kind: "amount" }],
    },
    {
      t: "line",
      n: 76,
      x: "In den Zeilen 72, 74 und 75 enthaltene Umsätze, die nach § 15 Absatz 2 und 3 UStG den Vorsteuerabzug ausschließen",
      right: [{ kz: "204", kind: "amount" }],
    },
    {
      t: "line",
      n: 77,
      x: "Auf den inländischen Streckenanteil entfallende Umsätze grenzüberschreitender Personenbeförderungen im Luftverkehr (§ 26 Absatz 3 UStG)",
      right: [{ kz: "212", kind: "amount" }],
    },
    {
      t: "line",
      n: 78,
      x: "Minderung der Bemessungsgrundlage nach § 17 Absatz 1 Satz 1 in Verbindung mit Absatz 2 Nummer 1 Satz 1 UStG für uneinbringliche Forderungsentgelte (in Abschnitt B enthalten)",
      right: [{ kz: "650", kind: "amount" }],
    },
  ],
};

/* ── Page 5 — I. Vorsteuer · J. Berichtigung § 15a · Kz 320–359 ─────────────── */

const P5: AnnPage = {
  n: 5,
  code: "2025USt2A505",
  label: "I, J · Kz 320–359",
  top: "Steuernummer",
  pageMark: "- 5 -",
  boxes: 0,
  mapped: 0,
  look: 0,
  nomatch: 0,
  rows: [
    { t: "sec", x: "I. Abziehbare Vorsteuerbeträge" },
    { t: "sub", x: "(ohne die Berichtigung nach § 15a UStG)" },
    { t: "cols", x: ["Steuer"] },
    {
      t: "line",
      n: 79,
      x: "Vorsteuerbeträge aus Rechnungen von anderen Unternehmern (§ 15 Absatz 1 Satz 1 Nummer 1 UStG)",
      right: [{ kz: "320", kind: "tax" }],
    },
    {
      t: "line",
      n: 80,
      x: "Vorsteuerbeträge aus innergemeinschaftlichen Erwerben von Gegenständen (§ 15 Absatz 1 Satz 1 Nummer 3 UStG)",
      right: [{ kz: "761", kind: "tax" }],
    },
    {
      t: "line",
      n: 81,
      x: "Entstandene Einfuhrumsatzsteuer (§ 15 Absatz 1 Satz 1 Nummer 2 UStG)",
      right: [{ kz: "762", kind: "tax" }],
    },
    {
      t: "line",
      n: 82,
      x: "Vorsteuerabzug für die Steuer, die der Abnehmer als Auslagerer nach § 13a Absatz 1 Nummer 6 UStG schuldet (§ 15 Absatz 1 Satz 1 Nummer 5 UStG)",
      right: [{ kz: "466", kind: "tax" }],
    },
    {
      t: "line",
      n: 83,
      x: "Vorsteuerbeträge aus Leistungen im Sinne des § 13b UStG (§ 15 Absatz 1 Satz 1 Nummer 4 UStG)",
      right: [{ kz: "467", kind: "tax" }],
    },
    {
      t: "line",
      n: 84,
      x: "Vorsteuerbeträge nach den Durchschnittssätzen für bestimmte Körperschaften, Personenvereinigungen und Vermögensmassen (§ 23a UStG)",
      right: [{ kz: "334", kind: "tax" }],
    },
    {
      t: "line",
      n: 85,
      x: "Vorsteuerbeträge für innergemeinschaftliche Lieferungen neuer Fahrzeuge außerhalb eines Unternehmens (§ 2a UStG) sowie von Kleinunternehmern im Sinne des § 19 Absatz 1 UStG (§ 15 Absatz 4a UStG)",
      right: [{ kz: "759", kind: "tax" }],
    },
    {
      t: "line",
      n: 86,
      x: "Vorsteuerbeträge aus innergemeinschaftlichen Dreiecksgeschäften (§ 25b Absatz 5 UStG)",
      right: [{ kz: "760", kind: "tax" }],
    },
    { t: "line", n: 87, x: "Summe der Vorsteuerbeträge (zu übertragen in Zeile 109)", total: true, right: [{ kind: "tax" }] },
    { t: "sub", x: "Ergänzende Angabe" },
    {
      t: "line",
      n: 88,
      x: "Minderung der abziehbaren Vorsteuerbeträge nach § 17 Absatz 1 Satz 2 in Verbindung mit Absatz 2 Nummer 1 Satz 1 UStG (in Zeile 79, 84 und 85 enthalten)",
      right: [{ kz: "637", kind: "tax" }],
    },
    { t: "sec", x: "J. Berichtigung des Vorsteuerabzugs (§ 15a UStG)" },
    {
      t: "line",
      n: 89,
      x: "Sind im Kalenderjahr 2025 Grundstücke, Grundstücksteile, Gebäude oder Gebäudeteile, für die Vorsteuer abgezogen worden ist, erstmals tatsächlich verwendet worden?",
      right: [{ kz: "370", kind: "flag", hint: "1 = Ja" }],
    },
    {
      t: "note",
      x: "(Geben Sie bitte auf einem besonderen Blatt für jedes Grundstück oder Gebäude gesondert an: Lage, Zeitpunkt der erstmaligen tatsächlichen Verwendung, Art und Umfang der Verwendung im Erstjahr, insgesamt angefallene Vorsteuer, in den Vorjahren – Investitionsphase – bereits abgezogene Steuer)",
    },
    {
      t: "sub",
      x: "Haben sich im Jahr 2025 die für den ursprünglichen Vorsteuerabzug maßgebenden Verhältnisse geändert bei",
    },
    {
      t: "line",
      n: 90,
      x: "1. Grundstücken, Grundstücksteilen, Gebäuden oder Gebäudeteilen, die innerhalb der letzten 10 Jahre erstmals tatsächlich und nicht nur einmalig zur Ausführung von Umsätzen verwendet worden sind?",
      right: [{ kz: "371", kind: "flag", hint: "1 = Ja" }],
    },
    {
      t: "line",
      n: 91,
      x: "2. anderen Wirtschaftsgütern und sonstigen Leistungen, die innerhalb der letzten 5 Jahre erstmals tatsächlich und nicht nur einmalig zur Ausführung von Umsätzen verwendet worden sind?",
      right: [{ kz: "372", kind: "flag", hint: "1 = Ja" }],
    },
    {
      t: "line",
      n: 92,
      x: "3. Wirtschaftsgütern und sonstigen Leistungen, die nur einmalig zur Ausführung von Umsätzen verwendet worden sind?",
      right: [{ kz: "369", kind: "flag", hint: "1 = Ja" }],
    },
    {
      t: "sub",
      x: "Die Verhältnisse, die ursprünglich für die Beurteilung des Vorsteuerabzugs maßgebend waren, haben sich seitdem geändert durch:",
    },
    {
      t: "line",
      n: 93,
      x: "Veräußerung · Lieferung im Sinne des § 3 Absatz 1b UStG · Wechsel der Besteuerungsform, § 15 Absatz 7 UStG",
    },
    { t: "line", n: 94, x: "Wechsel der Besteuerungsform im Rahmen der Kleinunternehmer-Regelung" },
    { t: "line", n: 95, x: "Nutzungsänderung, und zwar" },
    {
      t: "line",
      n: 96,
      x: "Übergang von steuerpflichtiger zu steuerfreier Vermietung oder umgekehrt beziehungsweise Änderung des Verwendungsschlüssels bei gemischt genutzten Grundstücken (insbesondere bei Mieterwechsel).",
    },
    {
      t: "line",
      n: 97,
      x: "steuerfreie Vermietung bisher eigengewerblich genutzter Räume oder umgekehrt; Übergang von einer Vermietung für NATO- oder ähnliche Zwecke zu einer nach § 4 Nummer 12 UStG steuerfreien Vermietung.",
    },
    { t: "sub", x: "Vorsteuerberichtigungsbeträge" },
    { t: "cols", x: ["nachträglich abziehbar", "zurückzuzahlen"] },
    {
      t: "line",
      n: 99,
      x: "zu 1. (z. B. Grundstücke, § 15a Absatz 1 Satz 2 UStG)",
      right: [{ kind: "tax" }, { kind: "tax" }],
    },
    {
      t: "line",
      n: 100,
      x: "zu 2. (z. B. andere Wirtschaftsgüter, § 15a Absatz 1 Satz 1 UStG)",
      right: [{ kind: "tax" }, { kind: "tax" }],
    },
    {
      t: "line",
      n: 101,
      x: "zu 3. (z. B. Wirtschaftsgüter, § 15a Absatz 2 UStG)",
      right: [{ kind: "tax" }, { kind: "tax" }],
    },
    {
      t: "line",
      n: 102,
      x: "Summe",
      total: true,
      right: [
        { kz: "357", kind: "tax" },
        { kz: "359", kind: "tax" },
      ],
    },
  ],
};

/* ── Page 6 — K. Berechnung · Unterschrift · Kz 318–820 ─────────────────────── */

const P6: AnnPage = {
  n: 6,
  code: "2025USt2A506",
  label: "K. Berechnung · Unterschrift",
  top: "Steuernummer",
  pageMark: "- 6 -",
  boxes: 0,
  mapped: 0,
  look: 0,
  nomatch: 0,
  rows: [
    { t: "sec", x: "K. Berechnung der zu entrichtenden Umsatzsteuer" },
    { t: "cols", x: ["Steuer"] },
    {
      t: "line",
      n: 103,
      x: "Umsatzsteuer auf steuerpflichtige Lieferungen, sonstige Leistungen und unentgeltliche Wertabgaben (aus Zeile 37)",
      right: [{ kind: "tax" }],
    },
    { t: "line", n: 104, x: "Umsatzsteuer auf innergemeinschaftliche Erwerbe (aus Zeile 56)", right: [{ kind: "tax" }] },
    {
      t: "line",
      n: 105,
      x: "Umsatzsteuer, die vom Auslagerer oder Lagerhalter geschuldet wird (§ 13a Absatz 1 Nummer 6 UStG) (aus Zeile 58)",
      right: [{ kind: "tax" }],
    },
    {
      t: "line",
      n: 106,
      x: "Umsatzsteuer, die vom letzten Abnehmer im innergemeinschaftlichen Dreiecksgeschäft geschuldet wird (§ 25b Absatz 2 UStG) (aus Zeile 64)",
      right: [{ kind: "tax" }],
    },
    {
      t: "line",
      n: 107,
      x: "Umsatzsteuer, die vom Leistungsempfänger nach § 13b UStG geschuldet wird (aus Zeile 68)",
      right: [{ kind: "tax" }],
    },
    { t: "line", n: 108, x: "Zwischensumme", total: true, right: [{ kind: "tax" }] },
    { t: "line", n: 109, x: "Abziehbare Vorsteuerbeträge (aus Zeile 87)", right: [{ kind: "tax" }] },
    {
      t: "line",
      n: 110,
      x: "Vorsteuerbeträge, die auf Grund des § 15a UStG nachträglich abziehbar sind (aus Zeile 102)",
      right: [{ kind: "tax" }],
    },
    { t: "line", n: 111, x: "Verbleibender Betrag", total: true, right: [{ kind: "tax" }] },
    {
      t: "line",
      n: 112,
      x: "Vorsteuerbeträge, die auf Grund des § 15a UStG zurückzuzahlen sind (aus Zeile 102)",
      right: [{ kind: "tax" }],
    },
    {
      t: "line",
      n: 113,
      x: "In Rechnungen unrichtig oder unberechtigt ausgewiesene Steuerbeträge (§ 14c UStG) sowie Steuerbeträge, die nach § 6a Absatz 4 Satz 2 UStG geschuldet werden",
      right: [{ kz: "318", kind: "tax" }],
    },
    {
      t: "line",
      n: 114,
      x: "Steuerbeträge, die nach § 17 Absatz 1 Satz 7 UStG geschuldet werden",
      right: [{ kz: "331", kind: "tax" }],
    },
    {
      t: "line",
      n: 115,
      x: "Steuer- und Vorsteuerbeträge, die auf frühere Besteuerungszeiträume entfallen (nur für Kleinunternehmer, die § 19 Absatz 1 UStG anwenden)",
      right: [{ kz: "391", kind: "tax" }],
    },
    {
      t: "line",
      n: 116,
      x: "Umsatzsteuer / Überschuss – bitte dem Betrag ein Minuszeichen voranstellen –",
      right: [{ kind: "tax" }],
    },
    { t: "line", n: 117, x: "Anrechenbare Beträge (aus Zeile 18 der Anlage UN)", right: [{ kind: "tax" }] },
    {
      t: "line",
      n: 118,
      x: "Verbleibende Umsatzsteuer / Verbleibender Überschuss – bitte dem Betrag ein Minuszeichen voranstellen – (bitte in jedem Fall ausfüllen)",
      right: [{ kz: "816", kind: "tax" }],
    },
    { t: "line", n: 119, x: "Vorauszahlungssoll 2025 (einschließlich Sondervorauszahlung)", right: [{ kind: "tax" }] },
    {
      t: "line",
      n: 120,
      x: "Noch an die Finanzkasse zu entrichten – Abschlusszahlung – / Erstattungsanspruch – bitte dem Betrag ein Minuszeichen voranstellen – (bitte in jedem Fall ausfüllen)",
      right: [{ kz: "820", kind: "tax" }],
    },
    {
      t: "note",
      x: "Ein Umsatzsteuerbescheid ergeht nur, wenn von Ihrer Berechnung der Umsatzsteuer abgewichen wird.",
    },
    { t: "sec", x: "Unterschrift" },
    {
      t: "line",
      n: 121,
      x: "Die Steuererklärung wurde unter Mitwirkung einer selbständig und eigenverantwortlich tätigen und zur Hilfeleistung in Steuersachen nach §§ 3 und 4 des Steuerberatungsgesetzes befugten Person oder Vereinigung angefertigt.",
      right: [{ kind: "flag", hint: "1 = Ja" }],
    },
    { t: "note", x: "Bei der Anfertigung dieser Steuererklärung einschließlich der Anlagen hat mitgewirkt:" },
    { t: "sig", x: "Datum, eigenhändige Unterschrift des Unternehmers" },
    { t: "sub", x: "Bearbeitungshinweis" },
    {
      t: "note",
      x: "1. Die aufgeführten Daten sind mit Hilfe des geprüften und genehmigten Programms sowie ggf. unter Berücksichtigung der gespeicherten Daten maschinell zu verarbeiten.",
    },
    { t: "note", x: "2. Die weitere Bearbeitung richtet sich nach den Ergebnissen der maschinellen Verarbeitung." },
    { t: "note", x: "Kontrollzahl und/oder Datenerfassungsvermerk" },
  ],
};

export const ANNUAL_VAT_FORM: AnnotatedForm = {
  returnType: "Annual VAT Return",
  docTitle: "Umsatzsteuererklärung 2025 (official PDF)",
  authority: "Bundesministerium der Finanzen",
  forms: [
    { id: "main", title: "Umsatzsteuererklärung 2025", role: "Main form", pages: [P1, P2, P3, P4, P5, P6] },
  ],
  pages: [P1, P2, P3, P4, P5, P6],
};
