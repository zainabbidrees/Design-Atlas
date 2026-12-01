/* ── Step 3 fixture — Germany ─────────────────────────────────────────────────
   The retrieved German tax forms, transcribed from the 2026 Vordruckmuster
   (USt 1 A, Zusammenfassende Meldung) and the official INSTAT/XML schema for
   Intrastat. Box labels and Kennziffern are taken from the forms; the agent's
   per-page notes summarise each page. Prototype data only — no persistence.    */

import type {
  ReturnForm,
  FormMeta,
  FormPage,
  DeSection,
  SchemaNode,
} from "./forms-data";

/* ── VAT Return — Umsatzsteuer-Voranmeldung (USt 1 A) ─────────────────────────*/

const USTVA_META: FormMeta = {
  authority: "Bundesministerium der Finanzen",
  formNo: "USt 1 A",
  docTitle: "Umsatzsteuer-Voranmeldung 2026",
  coverPublisher: "Bundesministerium der Finanzen · Verfahren ELSTER",
  footerEdition: "2026 · USt 1 A",
};

const USTVA_P1_A: DeSection = {
  letter: "A",
  heading: "Steuerpflichtige Lieferungen, sonstige Leistungen und unentgeltliche Wertabgaben",
  rows: [
    { label: "Steuerpflichtige Umsätze zum Steuersatz von 19 %", netKz: "81" },
    { label: "zum Steuersatz von 7 %", netKz: "86" },
    { label: "zum Steuersatz von 0 %", netKz: "87" },
    { label: "zu anderen Steuersätzen", netKz: "35", taxKz: "36" },
    {
      label:
        "Lieferungen land- und forstwirtschaftlicher Betriebe nach § 24 UStG an Abnehmer mit USt-IdNr.",
      netKz: "77",
    },
    {
      label:
        "Umsätze, für die eine Steuer nach § 24 UStG zu entrichten ist (Sägewerkserzeugnisse, Getränke und alkoholische Flüssigkeiten, z. B. Wein)",
      netKz: "76",
      taxKz: "80",
    },
  ],
};

const USTVA_P1_B: DeSection = {
  letter: "B",
  heading: "Steuerfreie Lieferungen, sonstige Leistungen und unentgeltliche Wertabgaben",
  rows: [
    {
      label:
        "Steuerfreie Umsätze mit Vorsteuerabzug — Innergemeinschaftliche Lieferungen (§ 4 Nummer 1 Buchstabe b UStG) an Abnehmer mit USt-IdNr.",
      netKz: "41",
    },
    { label: "neuer Fahrzeuge an Abnehmer ohne USt-IdNr.", netKz: "44" },
  ],
};

const USTVA_P2_B: DeSection = {
  letter: "B",
  heading: "Steuerfreie Lieferungen … (Fortsetzung)",
  rows: [
    { label: "neuer Fahrzeuge außerhalb eines Unternehmens (§ 2a UStG)", netKz: "49" },
    {
      label:
        "Weitere steuerfreie Umsätze mit Vorsteuerabzug, z. B. Ausfuhrlieferungen, Umsätze nach § 4 Nummer 2 bis 7 UStG, Umsätze nach Verordnungen der EU",
      netKz: "43",
    },
    {
      label:
        "Steuerfreie Umsätze ohne Vorsteuerabzug, z. B. Umsätze nach § 4 Nummer 8 bis 29 oder § 19 Absatz 1 UStG",
      netKz: "48",
    },
  ],
};

const USTVA_P2_C: DeSection = {
  letter: "C",
  heading: "Innergemeinschaftliche Erwerbe",
  rows: [
    {
      label:
        "Steuerfreie innergemeinschaftliche Erwerbe von bestimmten Gegenständen und Anlagegold (§§ 4b und 25c UStG)",
      netKz: "91",
    },
    { label: "Steuerpflichtige innergemeinschaftliche Erwerbe zum Steuersatz von 19 %", netKz: "89" },
    { label: "zum Steuersatz von 7 %", netKz: "93" },
    { label: "zum Steuersatz von 0 %", netKz: "90" },
    { label: "zu anderen Steuersätzen", netKz: "95", taxKz: "98" },
    {
      label:
        "neuer Fahrzeuge (§ 1b Absatz 2 und 3 UStG) von Lieferern ohne USt-IdNr. zum allgemeinen Steuersatz",
      netKz: "94",
      taxKz: "96",
    },
  ],
};

const USTVA_P2_D: DeSection = {
  letter: "D",
  heading: "Leistungsempfänger als Steuerschuldner (§ 13b UStG)",
  rows: [
    {
      label:
        "Sonstige Leistungen nach § 3a Absatz 2 UStG eines im übrigen Gemeinschaftsgebiet ansässigen Unternehmers (§ 13b Absatz 1 UStG)",
      netKz: "46",
      taxKz: "47",
    },
    { label: "Umsätze, die unter das GrEStG fallen (§ 13b Absatz 2 Nummer 3 UStG)", netKz: "73", taxKz: "74" },
    { label: "Andere Leistungen (§ 13b Absatz 2 Nummer 1, 2, 4 bis 12 UStG)", netKz: "84", taxKz: "85" },
  ],
};

const USTVA_P2_E: DeSection = {
  letter: "E",
  heading: "Ergänzende Angaben zu Umsätzen",
  rows: [
    {
      label:
        "Lieferungen des ersten Abnehmers bei innergemeinschaftlichen Dreiecksgeschäften (§ 25b UStG)",
      netKz: "42",
    },
    {
      label:
        "Steuerpflichtige Umsätze des leistenden Unternehmers, für die der Leistungsempfänger die Steuer nach § 13b Absatz 5 UStG schuldet",
      netKz: "60",
    },
    { label: "Nicht steuerbare sonstige Leistungen gemäß § 18b Satz 1 Nummer 2 UStG", netKz: "21" },
    { label: "Übrige nicht steuerbare Umsätze (Leistungsort nicht im Inland)", netKz: "45" },
    { label: "Umsatzsteuer (Summe der Zeilen 13 bis 18 und 25 bis 32)", total: true },
  ],
};

const USTVA_P2_F: DeSection = {
  letter: "F",
  heading: "Abziehbare Vorsteuerbeträge und Berichtigung des Vorsteuerabzugs",
  rows: [
    {
      label:
        "Vorsteuerbeträge aus Rechnungen von anderen Unternehmern (§ 15 Absatz 1 Satz 1 Nummer 1 UStG), aus Leistungen im Sinne des § 27 Absatz 40a UStG und aus innergemeinschaftlichen Dreiecksgeschäften (§ 25b Absatz 5 UStG)",
      netKz: "66",
    },
    {
      label:
        "Vorsteuerbeträge aus dem innergemeinschaftlichen Erwerb von Gegenständen (§ 15 Absatz 1 Satz 1 Nummer 3 UStG)",
      netKz: "61",
    },
    { label: "Entstandene Einfuhrumsatzsteuer (§ 15 Absatz 1 Satz 1 Nummer 2 UStG)", netKz: "62" },
    {
      label: "Vorsteuerbeträge aus Leistungen im Sinne des § 13b UStG (§ 15 Absatz 1 Satz 1 Nummer 4 UStG)",
      netKz: "67",
    },
  ],
};

const USTVA_P3_F: DeSection = {
  letter: "F",
  heading: "Abziehbare Vorsteuerbeträge … (Fortsetzung)",
  rows: [
    { label: "Vorsteuerbeträge, die nach allgemeinen Durchschnittssätzen berechnet sind (§ 23a UStG)", netKz: "63" },
    {
      label:
        "Vorsteuerabzug für innergemeinschaftliche Lieferungen neuer Fahrzeuge außerhalb eines Unternehmens (§ 2a UStG) sowie von Kleinunternehmern (§ 15 Absatz 4a UStG)",
      netKz: "59",
    },
    { label: "Berichtigung des Vorsteuerabzugs (§ 15a UStG)", netKz: "64" },
    { label: "Verbleibender Betrag (Zeile 37 abzüglich der Zeilen 38 bis 44)", total: true },
  ],
};

const USTVA_P3_G: DeSection = {
  letter: "G",
  heading: "Andere Steuerbeträge",
  rows: [
    {
      label:
        "Steuer infolge des Wechsels der Besteuerungsform sowie Nachsteuer auf versteuerte Anzahlungen wegen Steuersatzänderung",
      netKz: "65",
    },
    {
      label:
        "In Rechnungen unrichtig oder unberechtigt ausgewiesene Steuerbeträge (§ 14c UStG) sowie Steuerbeträge nach § 6a Absatz 4 Satz 2, § 17 Absatz 1 Satz 7, § 25b Absatz 2 UStG",
      netKz: "69",
    },
  ],
};

const USTVA_P3_H: DeSection = {
  letter: "H",
  heading: "Vorauszahlung / Überschuss",
  rows: [
    { label: "Umsatzsteuer-Vorauszahlung / Überschuss (Summe der Zeilen 45 bis 47)", total: true },
    {
      label:
        "Abzug der festgesetzten Sondervorauszahlung für Dauerfristverlängerung (in der Regel nur in der letzten Voranmeldung des Besteuerungszeitraums)",
      netKz: "39",
    },
    { label: "Verbleibende Umsatzsteuer-Vorauszahlung / Verbleibender Überschuss (bitte ausfüllen)", netKz: "83" },
  ],
};

const USTVA_P3_I: DeSection = {
  letter: "I",
  heading:
    "Ergänzende Angaben zu Minderungen nach § 17 Absatz 1 Sätze 1 und 2 i. V. m. Absatz 2 Nummer 1 Satz 1 UStG",
  rows: [
    { label: "Minderung der Bemessungsgrundlage (in den Zeilen 13 bis 18 enthalten)", netKz: "50" },
    {
      label:
        "Minderung der abziehbaren Vorsteuerbeträge (in Zeile 38 sowie in den Zeilen 42 und 43 enthalten)",
      netKz: "37",
    },
  ],
};

const USTVA_P3_J: DeSection = {
  letter: "J",
  heading: "Sonstige Angaben",
  rows: [
    {
      label:
        "Verrechnung des Erstattungsbetrags erwünscht / Erstattungsbetrag ist abgetreten",
      netKz: "29",
      flag: true,
      hint: "1 = Ja",
    },
    {
      label:
        "Das SEPA-Lastschriftmandat soll ausnahmsweise für diesen Voranmeldungszeitraum nicht verwendet werden",
      netKz: "26",
      flag: true,
      hint: "1 = Ja",
    },
    { label: "Ergänzende Angaben zur Steueranmeldung (Eintragung nur in Zeile 55)", netKz: "500", flag: true },
  ],
};

const USTVA_ID = [
  { label: "Steuernummer" },
  { label: "Wirtschafts-Identifikationsnummer (DE)" },
  { label: "An das Finanzamt" },
  { label: "Unternehmer — ggf. abweichende Firmenbezeichnung — Anschrift — Telefon — E-Mail" },
  { label: "Voranmeldungszeitraum (Monat / Kalendervierteljahr)" },
  { label: "Berichtigte Anmeldung (Kz 10) · Belege beigefügt (Kz 22)" },
];

const USTVA_PAGES: FormPage[] = [
  {
    n: 1,
    kind: "Form",
    label: "Identifikation · A, B · Kz 81–44",
    selected: true,
    agentNote:
      "The declarant's identification, the filing period, and the first output section — taxable supplies at the standard and reduced rates (A) and the start of the tax-free supplies (B). Mapped in the next step.",
    doc: {
      cover: true,
      idFields: USTVA_ID,
      deColumns: ["Bemessungsgrundlage ohne Umsatzsteuer", "Steuer"],
      deSections: [USTVA_P1_A, USTVA_P1_B],
    },
  },
  {
    n: 2,
    kind: "Form",
    label: "B, C, D, E, F · Kz 49–67",
    selected: true,
    agentNote:
      "Remaining tax-free supplies (B), intra-Community acquisitions (C), reverse-charge supplies where the recipient owes the tax (D, § 13b), supplementary turnover entries (E), and the start of deductible input VAT (F). Mapped in the next step.",
    doc: {
      deColumns: ["Bemessungsgrundlage ohne Umsatzsteuer", "Steuer"],
      deSections: [USTVA_P2_B, USTVA_P2_C, USTVA_P2_D, USTVA_P2_E, USTVA_P2_F],
    },
  },
  {
    n: 3,
    kind: "Form",
    label: "F, G, H, I, J · Kz 63–83 · Unterschrift",
    selected: true,
    agentNote:
      "The rest of the input VAT (F), other tax amounts (G), the advance payment or refund total (H), § 17 reductions (I), and other declarations with the signature (J). Mapped in the next step.",
    doc: {
      deColumns: ["Bemessungsgrundlage ohne Umsatzsteuer", "Steuer"],
      deSections: [USTVA_P3_F, USTVA_P3_G, USTVA_P3_H, USTVA_P3_I, USTVA_P3_J],
      signature: "Datum, Unterschrift",
    },
  },
];

/* ── VIES — Zusammenfassende Meldung (ZM) ─────────────────────────────────────*/

const ZM_META: FormMeta = {
  authority: "Bundeszentralamt für Steuern",
  formNo: "ZM",
  docTitle: "Zusammenfassende Meldung",
  coverPublisher: "Bundeszentralamt für Steuern — Dienstsitz Saarlouis",
  footerEdition: "§ 18a UStG",
};

const ZM_ID = [
  { label: "Umsatzsteuer-Identifikationsnummer (USt-IdNr.) — DE + 9 Ziffern", grid: "01" },
  { label: "Meldezeitraum (Monat / Quartal / Kalenderjahr) — bitte nur einen ankreuzen" },
  { label: "Unternehmer, Anschrift, Telefon (Angabe freiwillig)" },
  { label: "Berichtigung (falls JA, bitte „x“ eintragen)", grid: "03" },
  { label: "Einlagebogen — Anzahl" },
];

const ZM_DECL: DeSection = {
  heading: "Anzeige nach § 18a Absatz 1 UStG",
  rows: [
    {
      label:
        "Die in § 18a Abs. 1 Satz 2 enthaltene Regelung nehme ich nicht in Anspruch. Ich gebe die ZM künftig monatlich ab. Diese Anzeige bindet mich mindestens für 12 Kalendermonate.",
      netKz: "04",
      flag: true,
    },
    { label: "Widerruf meiner Anzeige nach § 18a Abs. 1 UStG", flag: true },
  ],
};

const ZM_PAGES: FormPage[] = [
  {
    n: 1,
    kind: "Form",
    label: "Hauptvordruck · USt-IdNr · § 18a-Anzeige",
    selected: true,
    agentNote:
      "The declarant's VAT identification number and reporting period, the correction flag, and the § 18a monthly-filing election. The reported transactions themselves are on the Einlagebogen. Mapped in the next step.",
    doc: {
      cover: true,
      idFields: ZM_ID,
      deColumns: ["", ""],
      deSections: [ZM_DECL],
      signature: "Ich versichere die Angaben wahrheitsgemäß · Datum, Unterschrift",
    },
  },
  {
    n: 2,
    kind: "List",
    label: "Einlagebogen · Meldezeilen",
    selected: true,
    agentNote:
      "The Einlagebogen — one line per customer: country code, the customer's VAT ID in the other member state, the summed taxable base, and a code marking other services (1) or triangular transactions (2). This is the list mapped to source data in the next step.",
    doc: {
      table: {
        heading: "Meldezeilen",
        columns: [
          "Zeile",
          "Länderkennzeichen",
          "USt-IdNr. des Erwerbers / Unternehmers",
          "Summe der Bemessungsgrundlagen (volle EUR)",
          "Sonst. Leistung (1) / Dreieck (2)",
        ],
        count: 10,
      },
    },
  },
];

/* ── Intrastat — INSTAT/XML schema ────────────────────────────────────────────*/

const INSTAT_META: FormMeta = {
  authority: "Statistisches Bundesamt · INSTAT/XML",
  formNo: "instat6.3.1.xsd",
  docTitle: "Intrahandelsstatistik — INSTAT/XML",
  coverPublisher: "Statistisches Bundesamt (Destatis), Wiesbaden",
  footerEdition: "INSTAT/XML · Stand 6.3.1",
};

const ENVELOPE: SchemaNode = {
  name: "Envelope",
  occurs: "required",
  note: "The transport wrapper around one submission.",
  children: [
    { name: "envelopeId", occurs: "required", type: "string" },
    {
      name: "DateTime",
      occurs: "required",
      children: [
        { name: "date", occurs: "required", type: "date" },
        { name: "time", occurs: "optional", type: "time" },
      ],
    },
    {
      name: "Party",
      occurs: "repeating",
      note: "Sender / receiver / PSI.",
      children: [
        { name: "partyType", occurs: "required", attr: true, values: ["PSI", "TDP", "CC"] },
        { name: "partyRole", occurs: "required", attr: true, values: ["sender", "receiver", "PSI"] },
        { name: "partyId", occurs: "required", type: "string" },
        { name: "partyName", occurs: "optional", type: "string" },
        { name: "Address", occurs: "optional", type: "streetName, postalCode, cityName, countryName, e-mail …" },
        { name: "ContactPerson", occurs: "optional", type: "contactPersonName, Address" },
      ],
    },
    { name: "acknowlegementRequest", occurs: "optional", type: "boolean" },
    { name: "testIndicator", occurs: "optional", type: "boolean" },
    { name: "softwareUsed", occurs: "optional", type: "string" },
    { name: "Declaration", occurs: "repeating", note: "One per reference period / flow — see next page." },
    { name: "numberOfDeclarations", occurs: "optional", type: "integer" },
  ],
};

const DECLARATION: SchemaNode = {
  name: "Declaration",
  occurs: "repeating",
  note: "One monthly declaration for a single flow direction.",
  children: [
    { name: "declarationId", occurs: "required", type: "string" },
    { name: "referencePeriod", occurs: "required", type: "string (YYYY-MM)" },
    { name: "PSIId", occurs: "required", type: "string", note: "Provider of Statistical Information." },
    {
      name: "Function",
      occurs: "required",
      children: [
        { name: "functionCode", occurs: "required", type: "string" },
        { name: "previousDeclarationId", occurs: "optional", type: "string" },
      ],
    },
    { name: "declarationTypeCode", occurs: "required", type: "string" },
    { name: "flowCode", occurs: "required", type: "string", values: ["A — Arrival", "D — Dispatch"], note: "Distinguishes Intrastat Arrivals from Dispatches." },
    { name: "currencyCode", occurs: "required", type: "string (ISO 4217)" },
    { name: "totalNetMass", occurs: "optional", type: "integer" },
    { name: "totalInvoicedAmount", occurs: "optional", type: "decimal" },
    { name: "totalStatisticalValue", occurs: "optional", type: "decimal" },
    { name: "Item", occurs: "repeating", note: "One per commodity line — see next page." },
    { name: "totalNumberLines", occurs: "optional", type: "integer" },
  ],
};

const ITEM: SchemaNode = {
  name: "Item",
  occurs: "repeating",
  note: "A single commodity line within a declaration.",
  children: [
    { name: "itemNumber", occurs: "required", type: "integer" },
    {
      name: "CN8",
      occurs: "optional",
      note: "8-digit Combined Nomenclature code.",
      children: [
        { name: "CN8Code", occurs: "required", type: "string" },
        { name: "SUCode", occurs: "optional", type: "string", note: "Supplementary unit." },
        { name: "additionalGoodsCode", occurs: "optional", type: "string" },
      ],
    },
    { name: "goodsDescription", occurs: "optional", type: "string" },
    { name: "MSConsDestCode", occurs: "optional", type: "string", note: "Member State of consignment / destination." },
    { name: "countryOfOriginCode", occurs: "optional", type: "string (ISO 3166)" },
    { name: "netMass", occurs: "optional", type: "integer (kg)" },
    { name: "quantityInSU", occurs: "optional", type: "integer" },
    { name: "invoicedAmount", occurs: "optional", type: "decimal", note: "@currencyCode optional." },
    { name: "statisticalValue", occurs: "optional", type: "decimal" },
    {
      name: "NatureOfTransaction",
      occurs: "optional",
      children: [
        { name: "natureOfTransactionACode", occurs: "required", type: "string (code list A)" },
        { name: "natureOfTransactionBCode", occurs: "optional", type: "string (code list B)" },
      ],
    },
    { name: "modeOfTransportCode", occurs: "optional", type: "string (code list)" },
    { name: "regionCode", occurs: "optional", type: "string" },
    {
      name: "DeliveryTerms",
      occurs: "optional",
      children: [
        { name: "TODCode", occurs: "required", type: "string (Incoterms)" },
        { name: "locationCode", occurs: "optional", type: "string" },
        { name: "TODPlace", occurs: "optional", type: "string" },
      ],
    },
  ],
};

const INSTAT_PAGES: FormPage[] = [
  {
    n: 1,
    kind: "Schema",
    label: "INSTAT → Envelope · Party",
    selected: true,
    agentNote:
      "The message envelope: who is sending and receiving, the timestamp, and the declarations it carries. No commodity data lives here. Mapped to the submission header in the next step.",
    doc: { cover: true, schema: ENVELOPE, schemaSub: "Root: INSTAT → Envelope" },
  },
  {
    n: 2,
    kind: "Schema",
    label: "Declaration · flowCode A / D",
    selected: true,
    agentNote:
      "One declaration per reference period and flow — flowCode A marks Arrivals and D marks Dispatches, so the same schema covers both directions. Mapped in the next step.",
    doc: { schema: DECLARATION, schemaSub: "Envelope → Declaration (repeating)" },
  },
  {
    n: 3,
    kind: "Schema",
    label: "Item · commodity lines",
    selected: true,
    agentNote:
      "The commodity line: CN8 code, partner country, masses and values, nature of transaction, transport mode and delivery terms. These are the fields mapped to transaction data in the next step.",
    doc: { schema: ITEM, schemaSub: "Declaration → Item (repeating)" },
  },
];

/* ── Annual VAT Return — Umsatzsteuererklärung (USt 2 A) ──────────────────────*/

const USTE_META: FormMeta = {
  authority: "Bundesministerium der Finanzen",
  formNo: "USt 2 A",
  docTitle: "Umsatzsteuererklärung 2026",
  coverPublisher: "Bundesministerium der Finanzen · Verfahren ELSTER",
  footerEdition: "2026 · USt 2 A",
};

const USTE_ID = [
  { label: "An das Finanzamt" },
  { label: "Steuernummer" },
  { label: "Berichtigte Steuererklärung", grid: "110" },
  { label: "Wirtschafts-Identifikationsnummer (DE)" },
  { label: "Name des Unternehmers · ggf. abweichender Firmenname" },
  { label: "Art des Unternehmens" },
  { label: "Anschrift — Straße, Hausnummer, Postleitzahl, Ort, Staat" },
  { label: "Telefon · E-Mail-Adresse" },
];

const USTE_A: DeSection = {
  letter: "A",
  heading: "Allgemeine Angaben",
  rows: [
    { label: "Im Ausland ansässiger Unternehmer — bitte auch die Anlage UN ausfüllen", netKz: "125", flag: true, hint: "1 = Ja" },
    { label: "Fiskalvertreter — bitte auch die Anlage FV ausfüllen", netKz: "126", flag: true, hint: "1 = Ja" },
    { label: "Wechsel von der Kleinunternehmer-Regelung (§ 19 UStG) zur Regelbesteuerung — Datum des Wechsels", netKz: "136", flag: true },
    { label: "Die Steuer wurde berechnet nach vereinbarten (§ 16 Absatz 1 UStG) oder vereinnahmten Entgelten (§ 20 UStG)", netKz: "133", flag: true },
    { label: "Verrechnung des Erstattungsbetrages erwünscht / Erstattungsbetrag ist abgetreten", netKz: "129", flag: true, hint: "1 = Ja" },
  ],
};

const USTE_B1: DeSection = {
  letter: "B",
  heading: "Steuerpflichtige Lieferungen, sonstige Leistungen und unentgeltliche Wertabgaben",
  rows: [
    { label: "Umsätze zum allgemeinen Steuersatz — Lieferungen und sonstige Leistungen zu 19 %", netKz: "177" },
    { label: "Unentgeltliche Wertabgaben — Lieferungen nach § 3 Absatz 1b UStG zu 19 %", netKz: "178" },
    { label: "Unentgeltliche Wertabgaben — Sonstige Leistungen nach § 3 Absatz 9a UStG zu 19 %", netKz: "179" },
    { label: "Umsätze zum ermäßigten Steuersatz — Lieferungen und sonstige Leistungen zu 7 %", netKz: "275" },
    { label: "Unentgeltliche Wertabgaben — Lieferungen nach § 3 Absatz 1b UStG zu 7 %", netKz: "195" },
    { label: "Unentgeltliche Wertabgaben — Sonstige Leistungen nach § 3 Absatz 9a UStG zu 7 %", netKz: "196" },
    { label: "Umsätze zum ermäßigten Steuersatz von 0 % — Lieferungen und sonstige Leistungen", netKz: "157" },
    { label: "Unentgeltliche Wertabgaben — Lieferungen nach § 3 Absatz 1b UStG zu 0 %", netKz: "158" },
    { label: "Unentgeltliche Wertabgaben — Sonstige Leistungen nach § 3 Absatz 9a UStG zu 0 %", netKz: "159" },
    { label: "Umsätze zu anderen Steuersätzen", netKz: "155", taxKz: "156" },
    { label: "Umsätze land- und forstwirtschaftlicher Betriebe (§ 24) — Lieferungen in das übrige Gemeinschaftsgebiet an Abnehmer mit USt-IdNr.", netKz: "777" },
    { label: "Steuerpflichtige Umsätze, für die eine Steuer nach § 24 UStG zu entrichten ist (Sägewerkserzeugnisse, Getränke, z. B. Wein)", netKz: "346", taxKz: "347" },
    { label: "Übrige steuerpflichtige Umsätze land- und forstwirtschaftlicher Betriebe, für die keine Steuer zu entrichten ist", netKz: "361" },
    { label: "Umsätze nach § 25 UStG (Reiseleistungen) — steuerpflichtige Umsätze", netKz: "308", taxKz: "309" },
    { label: "Umsätze nach § 25a UStG (Differenzbesteuerung) — steuerpflichtige Umsätze", netKz: "310" },
    { label: "Steuer (Nachsteuer) auf vereinnahmte Anzahlungen infolge des Wechsels der Besteuerungsform", netKz: "317" },
  ],
};

const USTE_B2: DeSection = {
  letter: "B",
  heading: "Steuerpflichtige Umsätze (Fortsetzung)",
  rows: [
    { label: "Nachsteuer auf versteuerte Anzahlungen und ähnlichem wegen Steuersatzänderung", netKz: "319" },
    { label: "Summe der Steuer (zu übertragen in Zeile 109)", total: true },
  ],
};

const USTE_C: DeSection = {
  letter: "C",
  heading: "Steuerfreie Lieferungen, sonstige Leistungen und unentgeltliche Wertabgaben",
  rows: [
    { label: "Steuerfreie Umsätze mit Vorsteuerabzug — a) Innergemeinschaftliche Lieferungen (§ 4 Nummer 1 Buchstabe b UStG) an Abnehmer mit USt-IdNr.", netKz: "741" },
    { label: "neuer Fahrzeuge an Abnehmer ohne USt-IdNr.", netKz: "744" },
    { label: "neuer Fahrzeuge außerhalb eines Unternehmens (§ 2a UStG)", netKz: "749" },
    { label: "b) Weitere steuerfreie Umsätze mit Vorsteuerabzug (z. B. Ausfuhrlieferungen nach § 4 Nummer 1 Buchstabe a, 2 bis 7 UStG)", netKz: "752" },
    { label: "Reiseleistungen nach § 25 Absatz 2 UStG", netKz: "237" },
    { label: "Steuerfreie Umsätze ohne Vorsteuerabzug — nach § 4 Nummer 12 UStG (Vermietung und Verpachtung von Grundstücken)", netKz: "286" },
    { label: "nach § 4 Nummer … UStG (nicht zum Gesamtumsatz gehörend)", netKz: "287" },
    { label: "nach § 19 Absatz 1 UStG (zum Gesamtumsatz gehörend)", netKz: "236" },
    { label: "nach § … UStG (zum Gesamtumsatz gehörend)", netKz: "240" },
  ],
};

const USTE_D: DeSection = {
  letter: "D",
  heading: "Innergemeinschaftliche Erwerbe",
  rows: [
    { label: "Innergemeinschaftliche Erwerbe des ersten Abnehmers im Rahmen eines Dreiecksgeschäfts (§ 25b Absatz 3 UStG)", netKz: "789" },
    { label: "Steuerfreie innergemeinschaftliche Erwerbe von bestimmten Gegenständen und Anlagegold (§§ 4b und 25c UStG)", netKz: "791" },
    { label: "Steuerpflichtige innergemeinschaftliche Erwerbe (§ 1a UStG) zum Steuersatz von 19 %", netKz: "781" },
    { label: "zum Steuersatz von 7 %", netKz: "793" },
    { label: "zum Steuersatz von 0 %", netKz: "780" },
    { label: "zu anderen Steuersätzen", netKz: "798", taxKz: "799" },
    { label: "neuer Fahrzeuge (§ 1b Absatz 2 und 3 UStG) von Lieferern ohne USt-IdNr. zum allgemeinen Steuersatz", netKz: "794", taxKz: "796" },
    { label: "Summe der Steuer (zu übertragen in Zeile 110)", total: true },
  ],
};

const USTE_E: DeSection = {
  letter: "E",
  heading: "Steuerschuldner bei Auslagerung (§ 27 Absatz 40a UStG)",
  rows: [
    { label: "Lieferungen, die der Auslagerung vorangegangen sind (§ 27 Absatz 40a UStG)", netKz: "852", taxKz: "853" },
    { label: "Summe der Steuer (zu übertragen in Zeile 111)", total: true },
  ],
};

const USTE_F: DeSection = {
  letter: "F",
  heading: "Innergemeinschaftliche Dreiecksgeschäfte (§ 25b UStG)",
  rows: [
    { label: "Lieferungen des ersten Abnehmers", netKz: "742" },
    { label: "Lieferungen, für die der letzte Abnehmer die Umsatzsteuer schuldet — zum Steuersatz von 19 %", netKz: "751" },
    { label: "zum Steuersatz von 7 %", netKz: "746" },
    { label: "zum Steuersatz von 0 %", netKz: "750" },
    { label: "zu anderen Steuersätzen", netKz: "747", taxKz: "748" },
    { label: "Summe der Steuer (zu übertragen in Zeile 112)", total: true },
  ],
};

const USTE_G: DeSection = {
  letter: "G",
  heading: "Leistungsempfänger als Steuerschuldner (§ 13b UStG)",
  rows: [
    { label: "Sonstige Leistungen nach § 3a Absatz 2 UStG eines im übrigen Gemeinschaftsgebiet ansässigen Unternehmers (§ 13b Absatz 1 UStG)", netKz: "846", taxKz: "847" },
    { label: "Umsätze, die unter das GrEStG fallen (§ 13b Absatz 2 Nummer 3 UStG)", netKz: "873", taxKz: "874" },
    { label: "Andere Leistungen (§ 13b Absatz 2 Nummer 1, 2, 4 bis 12 UStG)", netKz: "877", taxKz: "878" },
    { label: "Summe der Steuer (zu übertragen in Zeile 113)", total: true },
  ],
};

const USTE_H: DeSection = {
  letter: "H",
  heading: "Ergänzende Angaben zu Umsätzen",
  rows: [
    { label: "Umsätze, die auf Grund eines Verzichts auf Steuerbefreiung (§ 9 UStG) als steuerpflichtig behandelt wurden (in Abschnitt B enthalten)" },
    { label: "Steuerpflichtige Umsätze des leistenden Unternehmers, für die der Leistungsempfänger die Steuer nach § 13b Absatz 5 UStG schuldet", netKz: "209" },
    { label: "Telekommunikations-/Rundfunk-/elektronische Leistungen sowie innergemeinschaftliche Fernverkäufe (§ 3a Absatz 5, § 3c UStG) — in Abschnitt B oder C enthalten", netKz: "213" },
    { label: "… in anderen EU-Mitgliedstaaten zu versteuern", netKz: "214" },
    { label: "Nicht steuerbare Geschäftsveräußerung im Ganzen (§ 1 Absatz 1a UStG)", netKz: "211" },
    { label: "Nicht steuerbare sonstige Leistungen gemäß § 18b Satz 1 Nummer 2 UStG", netKz: "721" },
    { label: "Übrige nicht steuerbare Umsätze (Leistungsort nicht im Inland)", netKz: "205" },
    { label: "In den Zeilen 78, 80 und 81 enthaltene Umsätze, die nach § 15 Absatz 2 und 3 UStG den Vorsteuerabzug ausschließen", netKz: "204" },
    { label: "Auf den inländischen Streckenanteil entfallende Umsätze grenzüberschreitender Personenbeförderungen im Luftverkehr (§ 26 Absatz 3 UStG)", netKz: "212" },
    { label: "Minderung der Bemessungsgrundlage nach § 17 Absatz 1 Satz 1 UStG für uneinbringliche Forderungsentgelte (in Abschnitt B enthalten)", netKz: "650" },
  ],
};

const USTE_I: DeSection = {
  letter: "I",
  heading: "Abziehbare Vorsteuerbeträge (ohne die Berichtigung nach § 15a UStG)",
  rows: [
    { label: "Vorsteuerbeträge aus Rechnungen von anderen Unternehmern (§ 15 Absatz 1 Satz 1 Nummer 1 UStG)", netKz: "320" },
    { label: "Vorsteuerbeträge aus innergemeinschaftlichen Erwerben von Gegenständen (§ 15 Absatz 1 Satz 1 Nummer 3 UStG)", netKz: "761" },
    { label: "Entstandene Einfuhrumsatzsteuer (§ 15 Absatz 1 Satz 1 Nummer 2 UStG)", netKz: "762" },
    { label: "Vorsteuerabzug für die Steuer, die der Abnehmer als Auslagerer schuldet (§ 27 Absatz 40a UStG)", netKz: "466" },
    { label: "Vorsteuerbeträge aus Leistungen im Sinne des § 13b UStG (§ 15 Absatz 1 Satz 1 Nummer 4 UStG)", netKz: "467" },
    { label: "Vorsteuerbeträge nach dem Durchschnittssatz (§ 23a UStG)", netKz: "334" },
    { label: "Vorsteuerabzug für innergemeinschaftliche Lieferungen neuer Fahrzeuge sowie von Kleinunternehmern (§ 15 Absatz 4a UStG)", netKz: "759" },
    { label: "Vorsteuerbeträge aus innergemeinschaftlichen Dreiecksgeschäften (§ 25b Absatz 5 UStG)", netKz: "760" },
    { label: "Summe der Vorsteuerbeträge (zu übertragen in Zeile 115)", total: true },
    { label: "Minderung der abziehbaren Vorsteuerbeträge nach § 17 UStG (in den Zeilen 85, 90 und 91 enthalten)", netKz: "637" },
  ],
};

const USTE_J: DeSection = {
  letter: "J",
  heading: "Berichtigung des Vorsteuerabzugs (§ 15a UStG)",
  rows: [
    { label: "Grundstücke/Gebäude, für die Vorsteuer abgezogen wurde, erstmals tatsächlich verwendet?", netKz: "370", flag: true, hint: "1 = Ja" },
    { label: "Verhältnisse geändert bei Grundstücken/Gebäuden (innerhalb der letzten 10 Jahre)?", netKz: "371", flag: true, hint: "1 = Ja" },
    { label: "… bei anderen Wirtschaftsgütern und sonstigen Leistungen (innerhalb der letzten 5 Jahre)?", netKz: "372", flag: true, hint: "1 = Ja" },
    { label: "… bei Wirtschaftsgütern, die nur einmalig zur Ausführung von Umsätzen verwendet wurden?", netKz: "369", flag: true, hint: "1 = Ja" },
    { label: "Vorsteuerberichtigungsbeträge — Summe (nachträglich abziehbar / zurückzuzahlen)", netKz: "357", taxKz: "359" },
  ],
};

const USTE_K: DeSection = {
  letter: "K",
  heading: "Berechnung der zu entrichtenden Umsatzsteuer",
  rows: [
    { label: "Umsatzsteuer auf steuerpflichtige Lieferungen, sonstige Leistungen und unentgeltliche Wertabgaben (aus Zeile 41)", netKz: "109" },
    { label: "Umsatzsteuer auf innergemeinschaftliche Erwerbe (aus Zeile 62)", netKz: "110" },
    { label: "Umsatzsteuer, die vom Auslagerer oder Lagerhalter geschuldet wird (§ 27 Absatz 40a UStG) (aus Zeile 64)", netKz: "111" },
    { label: "Umsatzsteuer, die vom letzten Abnehmer im Dreiecksgeschäft geschuldet wird (§ 25b Absatz 2 UStG) (aus Zeile 70)", netKz: "112" },
    { label: "Umsatzsteuer, die vom Leistungsempfänger nach § 13b UStG geschuldet wird (aus Zeile 74)", netKz: "113" },
    { label: "Zwischensumme", netKz: "114", total: true },
    { label: "Abziehbare Vorsteuerbeträge (aus Zeile 93)", netKz: "115" },
    { label: "Vorsteuerbeträge, die auf Grund des § 15a UStG nachträglich abziehbar sind (aus Zeile 108)", netKz: "116" },
    { label: "Verbleibender Betrag", netKz: "117", total: true },
    { label: "Vorsteuerbeträge, die auf Grund des § 15a UStG zurückzuzahlen sind (aus Zeile 108)", netKz: "118" },
    { label: "Umsatzsteuer / Überschuss", netKz: "318", total: true },
    { label: "Anrechenbare Beträge (aus Zeile 18 der Anlage UN)", netKz: "331" },
    { label: "Vorauszahlungssoll 2026 (einschließlich Sondervorauszahlung)", netKz: "816" },
    { label: "Noch an die Finanzkasse zu entrichten — Abschlusszahlung — / Erstattungsanspruch", netKz: "820", total: true },
  ],
};

const UN_ID = [
  { label: "Steuernummer" },
  { label: "Wirtschafts-Identifikationsnummer (DE)" },
  { label: "IBAN · BIC (bei Bankverbindungen außerhalb des EWR)" },
  { label: "Name des Geldinstituts (Zweigstelle) und Ort" },
  { label: "Kontoinhaber — Name" },
  { label: "Bevollmächtigter (§ 80 AO) / Empfangsbevollmächtigter (§ 123 AO) — Name, Anschrift" },
];

const UN_B: DeSection = {
  letter: "B",
  heading: "Vorsteuer-Vergütungsverfahren beim Bundeszentralamt für Steuern",
  rows: [
    { label: "Ist für das Kalenderjahr 2026 die Vergütung von Vorsteuern in einem besonderen Verfahren (§ 18 Absatz 9 UStG) beantragt worden?", netKz: "870", flag: true, hint: "1 = Ja · 2 = Nein" },
  ],
};

const UN_C: DeSection = {
  letter: "C",
  heading: "Anrechenbare Beträge",
  rows: [
    { label: "Bei der Beförderungseinzelbesteuerung entrichtete Umsatzsteuer (§ 18 Absatz 5b Satz 2 UStG) — zu übertragen in Zeile 123 der Umsatzsteuererklärung", netKz: "888" },
  ],
};

const UN_D: DeSection = {
  letter: "D",
  heading: "Ergänzende Angaben zu Umsätzen",
  rows: [
    { label: "In den steuerpflichtigen Umsätzen enthaltene innergemeinschaftliche Fernverkäufe aus dem übrigen Gemeinschaftsgebiet (§ 3c UStG)", netKz: "898" },
  ],
};

const FV_ID = [
  { label: "Steuernummer des Fiskalvertreters" },
  { label: "Name des Fiskalvertreters" },
  { label: "Wirtschafts-Identifikationsnummer (DE)" },
  { label: "EORI-Nummer (DE)" },
];

const AMOUNT_COLS: [string, string] = ["Bemessungsgrundlage ohne Umsatzsteuer", "Steuer"];

const USTE_PAGES: FormPage[] = [
  {
    n: 1,
    kind: "Form",
    label: "A · Identifikation & allgemeine Angaben",
    selected: true,
    agentNote:
      "The declarant's identification and general particulars — tax number, address, the taxation method (§ 16 agreed vs § 20 received payments), and flags for a foreign business (Anlage UN) and fiscal representation (Anlage FV). Mapped in the next step.",
    doc: { cover: true, idFields: USTE_ID, deSections: [USTE_A] },
  },
  {
    n: 2,
    kind: "Form",
    label: "B · Steuerpflichtige Umsätze · Kz 177–317",
    selected: true,
    agentNote:
      "The first output section (B) — taxable supplies at the standard, reduced and zero rates, unentgeltliche Wertabgaben, the § 24 agricultural supplies, and the margin schemes (§ 25 travel, § 25a). Mapped in the next step.",
    doc: { deColumns: AMOUNT_COLS, deSections: [USTE_B1] },
  },
  {
    n: 3,
    kind: "Form",
    label: "B, C, D · Kz 319–799",
    selected: true,
    agentNote:
      "The remaining output total (B), the tax-free supplies with and without input-VAT deduction (C), and the intra-Community acquisitions (D). Mapped in the next step.",
    doc: { deColumns: AMOUNT_COLS, deSections: [USTE_B2, USTE_C, USTE_D] },
  },
  {
    n: 4,
    kind: "Form",
    label: "E, F, G, H · Kz 852–650",
    selected: true,
    agentNote:
      "Reverse-charge and special-case output VAT — removal from a warehouse (E), triangular transactions (F), § 13b recipient-owed tax (G), and the supplementary turnover entries (H). Mapped in the next step.",
    doc: { deColumns: AMOUNT_COLS, deSections: [USTE_E, USTE_F, USTE_G, USTE_H] },
  },
  {
    n: 5,
    kind: "Form",
    label: "I, J · Vorsteuer · Kz 320–359",
    selected: true,
    agentNote:
      "Deductible input VAT (I) and the § 15a adjustment of input VAT on capital goods (J), including the amounts newly deductible or to be repaid. Mapped in the next step.",
    doc: { deColumns: ["Steuer", "§ 15a"], deSections: [USTE_I, USTE_J] },
  },
  {
    n: 6,
    kind: "Form",
    label: "K · Berechnung · Kz 109–820 · Unterschrift",
    selected: true,
    agentNote:
      "The computation (K): output VAT less input VAT, the § 15a adjustment, the advance payments already made for 2026, and the final payment or refund, with the signature. Mapped in the next step.",
    doc: { deColumns: ["Steuer", ""], deSections: [USTE_K], signature: "Datum, eigenhändige Unterschrift des Unternehmers" },
  },
  {
    n: 7,
    kind: "Form",
    label: "Anlage UN · im Ausland ansässige Unternehmer · Kz 870–898",
    selected: true,
    agentNote:
      "Anlage UN — for businesses established abroad: bank details, an authorised representative, the input-VAT refund procedure at the BZSt (Kz 870), and intra-Community distance sales (Kz 898). Mapped in the next step.",
    doc: { cover: true, idFields: UN_ID, deColumns: AMOUNT_COLS, deSections: [UN_B, UN_C, UN_D] },
  },
  {
    n: 8,
    kind: "List",
    label: "Anlage FV · Fiskalvertreter",
    selected: true,
    agentNote:
      "Anlage FV — for fiscal representatives: the representative's identifiers, then the list of represented businesses with their names, addresses, VAT IDs and the sum of their taxable bases. Mapped in the next step.",
    doc: {
      cover: true,
      idFields: FV_ID,
      table: {
        heading: "Aufstellung aller vertretenen Unternehmer",
        columns: [
          "Lfd. Nr.",
          "Name des vertretenen Unternehmers",
          "Anschrift",
          "USt-IdNr.",
          "Summe der Bemessungsgrundlagen (EUR)",
        ],
        count: 8,
      },
    },
  },
];

/* ── Form families that split into several documents ──────────────────────────
   Some return types are not one PDF. The Annual VAT Return is the main USt 2 A
   plus the Anlage UN (businesses based abroad) and Anlage FV (fiscal
   representatives) annexes; the VIES Return is the Hauptvordruck plus the
   Einlagebogen line list. Each annex is its own published document with its own
   pages, so it becomes its own form with page numbers starting at 1. */

const renumber = (pages: FormPage[]): FormPage[] => pages.map((p, i) => ({ ...p, n: i + 1 }));

const UN_META: FormMeta = {
  authority: "Bundesministerium der Finanzen",
  formNo: "Anlage UN",
  docTitle: "Anlage UN 2026",
  coverPublisher: "Bundesministerium der Finanzen · Verfahren ELSTER",
  footerEdition: "2026 · Anlage UN",
};

const FV_META: FormMeta = {
  authority: "Bundesministerium der Finanzen",
  formNo: "Anlage FV",
  docTitle: "Anlage FV 2026",
  coverPublisher: "Bundesministerium der Finanzen · Verfahren ELSTER",
  footerEdition: "2026 · Anlage FV",
};

const EINLAGE_META: FormMeta = {
  authority: "Bundeszentralamt für Steuern",
  formNo: "ZM Einlage",
  docTitle: "Einlagebogen zur Zusammenfassenden Meldung",
  coverPublisher: "Bundeszentralamt für Steuern — Dienstsitz Saarlouis",
  footerEdition: "§ 18a UStG",
};

const USTE_MAIN_PAGES = renumber(USTE_PAGES.slice(0, 6)); // A–K, the main return
const UN_PAGES = renumber([USTE_PAGES[6]]); // Anlage UN
const FV_PAGES = renumber([USTE_PAGES[7]]); // Anlage FV

const ZM_MAIN_PAGES = renumber([ZM_PAGES[0]]); // Hauptvordruck
const EINLAGE_PAGES = renumber([ZM_PAGES[1]]); // Einlagebogen

/* ── The Germany return set ───────────────────────────────────────────────────*/

export function makeGermanyForms(): ReturnForm[] {
  return [
    {
      id: "ustva",
      name: "VAT Return",
      forms: [
        {
          id: "form",
          status: "ready",
          included: true,
          card: {
            code: "USt 1 A",
            title: "Umsatzsteuer-Voranmeldung",
            edition: "Vordruckmuster 2026",
            publisher: "Bundesministerium der Finanzen",
            sourceUrl: "https://www.bundesfinanzministerium.de/",
            meta: USTVA_META,
            pages: USTVA_PAGES,
          },
        },
      ],
    },
    {
      id: "uste",
      name: "Annual VAT Return",
      forms: [
        {
          id: "main",
          role: "Main form",
          status: "ready",
          included: true,
          card: {
            code: "USt 2 A",
            title: "Umsatzsteuererklärung",
            edition: "Vordruckmuster 2026",
            publisher: "Bundesministerium der Finanzen",
            sourceUrl: "https://www.bundesfinanzministerium.de/",
            meta: USTE_META,
            pages: USTE_MAIN_PAGES,
          },
        },
        {
          id: "un",
          role: "Annex · businesses based abroad",
          status: "ready",
          included: true,
          card: {
            code: "Anlage UN",
            title: "Anlage UN — im Ausland ansässige Unternehmer",
            edition: "Vordruckmuster 2026",
            publisher: "Bundesministerium der Finanzen",
            sourceUrl: "https://www.bundesfinanzministerium.de/",
            meta: UN_META,
            pages: UN_PAGES,
          },
        },
        {
          id: "fv",
          role: "Annex · fiscal representatives",
          status: "ready",
          included: true,
          card: {
            code: "Anlage FV",
            title: "Anlage FV — Fiskalvertreter",
            edition: "Vordruckmuster 2026",
            publisher: "Bundesministerium der Finanzen",
            sourceUrl: "https://www.bundesfinanzministerium.de/",
            meta: FV_META,
            pages: FV_PAGES,
          },
        },
      ],
    },
    {
      id: "zm",
      name: "VIES Return",
      forms: [
        {
          id: "main",
          role: "Main form",
          status: "ready",
          included: true,
          card: {
            code: "ZM",
            title: "Zusammenfassende Meldung",
            edition: "§ 18a UStG",
            publisher: "Bundeszentralamt für Steuern",
            sourceUrl: "https://www.bzst.de/",
            meta: ZM_META,
            pages: ZM_MAIN_PAGES,
          },
        },
        {
          id: "einlage",
          role: "Supplement · customer line list",
          status: "ready",
          included: true,
          card: {
            code: "ZM · Einlagebogen",
            title: "Einlagebogen zur ZM",
            edition: "§ 18a UStG",
            publisher: "Bundeszentralamt für Steuern",
            sourceUrl: "https://www.bzst.de/",
            meta: EINLAGE_META,
            pages: EINLAGE_PAGES,
          },
        },
      ],
    },
    {
      // Authentic return-type name (matches src/lib/country-returns.ts and the
      // Fixed Fields enum) — Intrastat is two return types, not one.
      id: "intrastat-dispatches",
      name: "Intrastat Dispatches",
      forms: [
        {
          id: "form",
          status: "ready",
          included: true,
          card: {
            code: "INSTAT/XML",
            title: "Intrahandelsstatistik — Versendungen (Dispatches, flowCode D)",
            edition: "Schema 6.3.1",
            publisher: "Statistisches Bundesamt (Destatis)",
            sourceUrl: "https://www.destatis.de/",
            meta: INSTAT_META,
            pages: INSTAT_PAGES.map((p) => ({ ...p })),
          },
        },
      ],
    },
    {
      id: "intrastat-arrivals",
      name: "Intrastat Arrivals",
      forms: [
        {
          id: "form",
          status: "ready",
          included: true,
          card: {
            code: "INSTAT/XML",
            title: "Intrahandelsstatistik — Eingänge (Arrivals, flowCode A)",
            edition: "Schema 6.3.1",
            publisher: "Statistisches Bundesamt (Destatis)",
            sourceUrl: "https://www.destatis.de/",
            meta: INSTAT_META,
            pages: INSTAT_PAGES.map((p) => ({ ...p })),
          },
        },
      ],
    },
  ];
}
