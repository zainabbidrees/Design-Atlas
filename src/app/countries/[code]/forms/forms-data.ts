/* ── Step 3 fixture ──────────────────────────────────────────────────────────
   The retrieved tax forms for a country, transcribed verbatim from the live
   reference (fintua-atlas, /countries/fi/forms). Each page carries the real
   document content so the thumbnail and the page viewer render the actual form,
   plus the per-page "agent's note". Prototype data only — no persistence.      */

export type FieldRow = { label: string; grid?: string };

export type DocSection = { heading: string; rows: FieldRow[] };

export type LineTable = { heading: string; columns: string[]; count: number };

/* A German VAT-form row: a label with up to two numbered boxes (Kennziffern) —
   the taxable base ("net") and, where the form carries one, the tax ("tax").
   A flag row has a single box and a "1 = Ja"-style hint instead of amounts. */
export type DeRow = {
  label: string;
  netKz?: string;
  taxKz?: string;
  flag?: boolean; // a yes/checkbox row, not an amount row
  hint?: string; // e.g. "1 = Ja"
  total?: boolean; // a computed sum row (no input boxes)
};

/* A lettered section of a German form (A. Steuerpflichtige …). */
export type DeSection = { letter?: string; heading: string; rows: DeRow[] };

/* A node in an XSD schema tree (Intrastat / INSTAT-XML). */
export type SchemaNode = {
  name: string;
  occurs?: "required" | "optional" | "repeating" | string;
  type?: string; // "date", "decimal", "string" …
  values?: string[]; // enumeration values / code list
  note?: string; // plain-language gloss
  attr?: boolean; // an XML attribute rather than an element
  children?: SchemaNode[];
};

/* One label→value pair read from an uploaded file. `kz` is set when the field is
   a Kennziffer / box code (e.g. "81"), so Step 4 can join it to its real box. */
export type RecordRow = { label: string; value: string; kz?: string };
/* A labelled group of parsed rows (e.g. "Identification", "Return values"). */
export type RecordGroup = { heading: string; rows: RecordRow[] };

/* One page's document body. A page is one of: a notes page (heading + prose), a
   facsimile form page (cover, labelled sections, a line table, a signature), a
   German form page (an identification block + lettered Kennziffer sections), a
   schema page (an XSD tree), or a parsed upload (grouped key/value records). */
export type PaperDoc = {
  cover?: boolean;
  sections?: DocSection[];
  table?: LineTable;
  signature?: string;
  notes?: { heading: string; paragraphs: string[] };
  // German forms
  idFields?: FieldRow[];
  deColumns?: [string, string]; // the two amount-column headers
  deSections?: DeSection[];
  // schema (XSD) pages
  schema?: SchemaNode;
  schemaSub?: string; // a line under the schema title (e.g. flow note)
  // parsed from an uploaded file (CSV / XML / TXT) — the real content, shown
  // verbatim as labelled key/value rows instead of a "not parsed" placeholder.
  records?: RecordGroup[];
  recordNote?: string; // a line under the title, e.g. "Parsed from UStVA_2023.xml"
};

export type FormMeta = {
  authority: string; // header strip, e.g. "SPF FINANCES · TVA"
  formNo: string; // "625"
  docTitle: string; // cover title + footer
  coverPublisher: string; // under the cover title
  footerEdition: string; // "Form 625 · January 2026"
};

export type PageKind = "Form" | "Notes" | "Continuation" | "Schema" | "List";

export type FormPage = {
  n: number;
  kind: PageKind;
  label: string; // descriptive caption ("Identification · grids 00–03")
  selected: boolean;
  agentNote: string;
  doc: PaperDoc;
};

export type FormCard = {
  code: string; // "Form 625"
  title: string; // document title
  edition: string; // "Edition January 2026"
  publisher: string; // "Belgian Federal Public Service Finance"
  sourceUrl: string;
  // When this edition applies. validFrom is required in the UI and prefilled from
  // the period the form states — a "Month YYYY", else the bare year on its edition,
  // title or footer; validTo is optional — empty = still valid.
  // Stored ISO ("2026-01-01"). Seeded at runtime (seedValidity) so fixtures need none.
  validFrom?: string;
  validTo?: string;
  meta: FormMeta;
  pages: FormPage[];
};

export type Edition = FormCard & {
  id: string;
  subtitle: string; // "Belgian Federal Public Service Finance · Intervat"
  description: string;
};

/* One retrieved form within a return type — its own published document (a PDF, or
   the Intrastat XSD), with its own lifecycle: pick the pages that carry into the
   specs, choose between editions, or resolve a form that couldn't be found. A
   return type carries one or more of these — e.g. the Annual VAT Return is the
   main USt 2 A plus the Anlage UN and Anlage FV annexes, each its own form. */
export type RetrievedForm = {
  id: string; // unique within its return type
  role?: string; // its part in the return — "Main form", "Annex · …" — shown only when the return has more than one
  status: "ready" | "editions" | "not-found";
  included?: boolean; // carried into the specs (default true)
  card?: FormCard; // ready (a form with pages), or the chosen edition
  editions?: Edition[]; // more than one edition to choose from
  chosenEditionId?: string;
  editionReason?: string;
  notFound?: { message: string };
  noFormReason?: string; // skipped: carried with no form, and why
  addedManually?: boolean; // uploaded by the expert via "Add form", not retrieved
  // The source file's format. PDF is the human-readable output; XML/TXT/CSV are
  // machine submission files. Set on uploads; for retrieved forms it's derived
  // from the pages (a Schema page ⇒ XML submission) so fixtures need no change.
  sourceType?: "PDF" | "XLS" | "CSV" | "TXT" | "XML";
};

export type ReturnForm = {
  id: string;
  name: string; // the return type
  forms: RetrievedForm[]; // one or more retrieved forms
};

export type Country = { code: string; name: string };

/* ── Shared identification blocks ─────────────────────────────────────────── */

const VAT_ID: DocSection = {
  heading: "I. Identification",
  rows: [
    { label: "Numéro d'entreprise" },
    { label: "Nom ou dénomination" },
    { label: "Adresse" },
    { label: "Période — mois ou trimestre" },
    { label: "Année" },
  ],
};

const ESL_ID: DocSection = {
  heading: "I. Identification",
  rows: [
    { label: "Numéro d'entreprise" },
    { label: "Nom ou dénomination" },
    { label: "Adresse" },
    { label: "Période — mois ou trimestre" },
    { label: "Année" },
  ],
};

const ANNUAL_ID: DocSection = {
  heading: "I. Identification",
  rows: [
    { label: "Numéro d'entreprise" },
    { label: "Nom ou dénomination" },
    { label: "Adresse" },
    { label: "Année civile" },
  ],
};

/* ── VAT Return (Form 625) ────────────────────────────────────────────────── */

const VAT_META: FormMeta = {
  authority: "SPF Finances · TVA",
  formNo: "625",
  docTitle: "Déclaration périodique à la TVA",
  coverPublisher: "SPF Finances · Administration générale de la Fiscalité",
  footerEdition: "Form 625 · January 2026",
};

const VAT_PAGES: FormPage[] = [
  {
    n: 1,
    kind: "Form",
    label: "Identification · grids 00–03",
    selected: true,
    agentNote:
      "Holds the declarant's identification and the first outgoing grids. Mapped in the next step.",
    doc: {
      cover: true,
      sections: [
        VAT_ID,
        {
          heading: "II. Opérations à la sortie",
          rows: [
            { label: "Opérations soumises à un régime particulier", grid: "00" },
            { label: "Opérations pour lesquelles la TVA est due par le déclarant — 6 %", grid: "01" },
            { label: "Opérations pour lesquelles la TVA est due par le déclarant — 12 %", grid: "02" },
            { label: "Opérations pour lesquelles la TVA est due par le déclarant — 21 %", grid: "03" },
          ],
        },
      ],
    },
  },
  {
    n: 2,
    kind: "Form",
    label: "Grids 44–49 · 81–83",
    selected: true,
    agentNote:
      "Exempt and reverse-charge outgoing supplies, and the first incoming grids. Mapped in the next step.",
    doc: {
      sections: [
        {
          heading: "II. Opérations à la sortie (suite)",
          rows: [
            { label: "Services pour lesquels la TVA étrangère est due par le cocontractant", grid: "44" },
            { label: "Opérations pour lesquelles la TVA est due par le cocontractant", grid: "45" },
            { label: "Livraisons intracommunautaires exemptées", grid: "46" },
            { label: "Autres opérations exemptées et opérations effectuées à l'étranger", grid: "47" },
            { label: "Notes de crédit relatives aux opérations des grilles 44 et 46", grid: "48" },
            { label: "Notes de crédit relatives aux autres opérations", grid: "49" },
          ],
        },
        {
          heading: "III. Opérations à l'entrée",
          rows: [
            { label: "Marchandises, matières premières et matières auxiliaires", grid: "81" },
            { label: "Services et biens divers", grid: "82" },
            { label: "Biens d'investissement", grid: "83" },
          ],
        },
      ],
    },
  },
  {
    n: 3,
    kind: "Form",
    label: "Grids 84–88 · 54–63",
    selected: true,
    agentNote: "Intra-Community acquisitions and the VAT due. Mapped in the next step.",
    doc: {
      sections: [
        {
          heading: "III. Opérations à l'entrée (suite)",
          rows: [
            { label: "Notes de crédit relatives aux opérations des grilles 86 et 88", grid: "84" },
            { label: "Notes de crédit relatives aux autres opérations", grid: "85" },
            { label: "Acquisitions intracommunautaires de biens", grid: "86" },
            { label: "Autres opérations à l'entrée pour lesquelles la TVA est due", grid: "87" },
            { label: "Services intracommunautaires avec report de perception", grid: "88" },
          ],
        },
        {
          heading: "IV. Taxes dues",
          rows: [
            { label: "TVA relative aux opérations des grilles 01, 02 et 03", grid: "54" },
            { label: "TVA relative aux opérations des grilles 86 et 88", grid: "55" },
            { label: "TVA relative aux opérations de la grille 87", grid: "56" },
            { label: "TVA relative aux importations avec report de perception", grid: "57" },
            { label: "Diverses régularisations en faveur de l'État", grid: "61" },
            { label: "TVA à reverser mentionnée sur les notes de crédit reçues", grid: "63" },
          ],
        },
      ],
    },
  },
  {
    n: 4,
    kind: "Form",
    label: "Grids 59–72 · 91 · signature",
    selected: true,
    agentNote: "Deductible VAT, the balance and the December advance. Mapped in the next step.",
    doc: {
      sections: [
        {
          heading: "V. Taxes déductibles",
          rows: [
            { label: "Taxes déductibles", grid: "59" },
            { label: "Diverses régularisations en faveur du déclarant", grid: "62" },
            { label: "TVA à récupérer mentionnée sur les notes de crédit délivrées", grid: "64" },
          ],
        },
        {
          heading: "VI. Solde",
          rows: [
            { label: "Taxe due à l'État", grid: "71" },
            { label: "Sommes dues par l'État", grid: "72" },
          ],
        },
        {
          heading: "VII. Acompte",
          rows: [{ label: "TVA réellement due pour la période du 1er au 20 décembre", grid: "91" }],
        },
      ],
      signature: "Date et signature du déclarant ou de son mandataire",
    },
  },
  {
    n: 5,
    kind: "Notes",
    label: "Explanatory notes, part 1",
    selected: false,
    agentNote:
      "Explanatory notes with no grids to map. Left unticked; tick it to keep the notes with the form.",
    doc: {
      notes: {
        heading: "Notice explicative — cadres I et II",
        paragraphs: [
          "Le cadre I reprend l'identification du déclarant telle qu'elle figure au registre. Toute modification doit être communiquée préalablement au bureau de gestion compétent.",
          "La grille 00 comprend les opérations soumises au régime particulier de la marge bénéficiaire, ainsi que les opérations des agences de voyages.",
          "Les grilles 01 à 03 reprennent la base d'imposition des opérations pour lesquelles la taxe est due par le déclarant, ventilée selon le taux applicable.",
          "La grille 44 reprend les services visés à l'article 21, § 2, du Code, pour lesquels la taxe est due par le preneur établi dans un autre État membre.",
          "La grille 46 reprend les livraisons intracommunautaires exemptées, lesquelles doivent également figurer au relevé intracommunautaire de la même période.",
        ],
      },
    },
  },
  {
    n: 6,
    kind: "Notes",
    label: "Explanatory notes, part 2",
    selected: false,
    agentNote:
      "Explanatory notes with no grids to map. Left unticked; tick it to keep the notes with the form.",
    doc: {
      notes: {
        heading: "Notice explicative — cadres III à VII",
        paragraphs: [
          "Les grilles 81 à 83 reprennent le montant, hors taxe, des achats de biens et de services, quel que soit le régime de taxation qui leur est applicable.",
          "La grille 59 reprend le montant total des taxes déductibles, y compris la taxe relative aux opérations des grilles 86, 87 et 88.",
          "Le solde est porté en grille 71 lorsqu'il est en faveur de l'État, et en grille 72 lorsqu'il est en faveur du déclarant.",
          "La grille 91 n'est complétée que dans la déclaration du mois de décembre, par les assujettis soumis au régime mensuel.",
          "La déclaration est déposée par voie électronique au plus tard le 20e jour du mois qui suit la période à laquelle elle se rapporte.",
        ],
      },
    },
  },
];

/* ── VIES Return (Form 723) — two editions ────────────────────────────────── */

const ESL_NOTES_JAN = {
  heading: "Notice explicative",
  paragraphs: [
    "Le relevé reprend, par client, le montant total des livraisons intracommunautaires de biens et des services visés à l'article 21, § 2, du Code.",
    "Le code L vise les livraisons de biens, le code T les opérations triangulaires, et le code S les prestations de services.",
    "Le numéro d'identification du client est vérifié dans le système VIES avant le dépôt du relevé.",
    "Le relevé est déposé au plus tard le 20e jour du mois qui suit la période à laquelle il se rapporte.",
  ],
};

const ESL_JAN: Edition = {
  id: "jan2026",
  edition: "Edition January 2026",
  subtitle: "Belgian Federal Public Service Finance · Intervat",
  description:
    "Carries code T for triangular trade, and is the edition Intervat currently accepts. Three pages.",
  code: "Form 723",
  title: "Relevé des opérations intracommunautaires",
  publisher: "Belgian Federal Public Service Finance",
  sourceUrl: "https://finances.belgium.be/fr/entreprises/tva/declaration/releve-intracommunautaire",
  meta: {
    authority: "SPF Finances · TVA",
    formNo: "723",
    docTitle: "Relevé des opérations intracommunautaires",
    coverPublisher: "SPF Finances · Intervat",
    footerEdition: "Form 723 · January 2026",
  },
  pages: [
    {
      n: 1,
      kind: "Form",
      label: "Identification · first 12 lines",
      selected: true,
      agentNote:
        "Holds the listing's columns, including code T for triangular trade. Mapped in the next step.",
      doc: {
        cover: true,
        sections: [ESL_ID],
        table: {
          heading: "Opérations de la période",
          columns: ["N°", "N° TVA du client", "Code pays", "Montant", "Code L / T / S"],
          count: 12,
        },
      },
    },
    {
      n: 2,
      kind: "Continuation",
      label: "Continuation sheet",
      selected: true,
      agentNote:
        "Repeats page 1's columns for longer listings. Ticked so the layout is kept; nothing new to map.",
      doc: {
        table: {
          heading: "Opérations de la période (suite)",
          columns: ["N°", "N° TVA du client", "Code pays", "Montant", "Code L / T / S"],
          count: 24,
        },
        signature: "Date et signature",
      },
    },
    {
      n: 3,
      kind: "Notes",
      label: "Explanatory notes",
      selected: false,
      agentNote:
        "Explanatory notes with no fields to map. Left unticked; tick it to keep the notes with the form.",
      doc: { notes: ESL_NOTES_JAN },
    },
  ],
};

const ESL_MAR: Edition = {
  id: "mar2020",
  edition: "Edition March 2020",
  subtitle: "Belgian Federal Public Service Finance · VAT implementation guide 2026, annex 4",
  description:
    "Predates code T and says the listing is filed quarterly. Reproduced in the guide's annex, which has not been updated since. Two pages.",
  code: "Form 723",
  title: "Relevé des opérations intracommunautaires",
  publisher: "Belgian Federal Public Service Finance",
  sourceUrl: "https://finances.belgium.be/en/enterprises/vat/guide-2026#annex-4",
  meta: {
    authority: "SPF Finances · TVA",
    formNo: "723",
    docTitle: "Relevé des opérations intracommunautaires",
    coverPublisher: "SPF Finances",
    footerEdition: "Form 723 · March 2020",
  },
  pages: [
    {
      n: 1,
      kind: "Form",
      label: "Identification · 16 lines",
      selected: true,
      agentNote: "Holds the listing's columns, without code T. Mapped in the next step.",
      doc: {
        cover: true,
        sections: [ESL_ID],
        table: {
          heading: "Opérations de la période",
          columns: ["N°", "N° TVA du client", "Code pays", "Montant", "Code L / S"],
          count: 16,
        },
        signature: "Date et signature",
      },
    },
    {
      n: 2,
      kind: "Notes",
      label: "Explanatory notes",
      selected: false,
      agentNote:
        "Explanatory notes with no fields to map. Left unticked; tick it to keep the notes with the form.",
      doc: {
        notes: {
          heading: "Notice explicative",
          paragraphs: [
            "Le relevé reprend, par client, le montant total des livraisons intracommunautaires de biens et des services visés à l'article 21, § 2, du Code.",
            "Le code L vise les livraisons de biens et le code S les prestations de services.",
            "Le relevé est déposé au plus tard le 20e jour du mois qui suit le trimestre auquel il se rapporte.",
          ],
        },
      },
    },
  ],
};

/* ── Annual client listing (Form 725) ─────────────────────────────────────── */

const ANNUAL_META: FormMeta = {
  authority: "SPF Finances · TVA",
  formNo: "725",
  docTitle: "Listing annuel des clients assujettis",
  coverPublisher: "SPF Finances · Intervat",
  footerEdition: "Form 725 · January 2026",
};

const ANNUAL_PAGES: FormPage[] = [
  {
    n: 1,
    kind: "Form",
    label: "Identification · first 10 clients",
    selected: true,
    agentNote: "Holds the listing's columns and the year's totals. Mapped in the next step.",
    doc: {
      cover: true,
      sections: [ANNUAL_ID],
      table: {
        heading: "Clients assujettis",
        columns: ["N°", "N° TVA du client", "Chiffre d'affaires hors TVA", "Montant de la TVA"],
        count: 10,
      },
    },
  },
  {
    n: 2,
    kind: "Continuation",
    label: "Continuation sheet",
    selected: true,
    agentNote:
      "Repeats page 1's columns for longer listings. Ticked so the layout is kept; nothing new to map.",
    doc: {
      table: {
        heading: "Clients assujettis (suite)",
        columns: ["N°", "N° TVA du client", "Chiffre d'affaires hors TVA", "Montant de la TVA"],
        count: 24,
      },
      signature: "Date et signature",
    },
  },
  {
    n: 3,
    kind: "Notes",
    label: "Explanatory notes",
    selected: false,
    agentNote:
      "Explanatory notes with no fields to map. Left unticked; tick it to keep the notes with the form.",
    doc: {
      notes: {
        heading: "Notice explicative",
        paragraphs: [
          "Le listing reprend les clients identifiés à la TVA en Belgique auxquels des biens ou des services ont été fournis au cours de l'année civile.",
          "Un client n'est repris que lorsque le montant total des opérations effectuées à son égard dépasse 250 euros hors taxe.",
          "Le listing est déposé au plus tard le 31 mars de l'année qui suit l'année civile à laquelle il se rapporte, y compris lorsqu'il est négatif.",
        ],
      },
    },
  },
];

/* ── The country's return set ──────────────────────────────────────────────── */

export function makeInitialForms(): ReturnForm[] {
  return [
    {
      id: "vat",
      name: "VAT Return",
      forms: [
        {
          id: "form",
          status: "ready",
          included: true,
          card: {
            code: "Form 625",
            title: "Déclaration périodique à la TVA",
            edition: "Edition January 2026",
            publisher: "Belgian Federal Public Service Finance",
            sourceUrl:
              "https://finances.belgium.be/fr/entreprises/tva/declaration/declaration-periodique",
            meta: VAT_META,
            pages: VAT_PAGES,
          },
        },
      ],
    },
    {
      id: "esl",
      name: "VIES Return",
      forms: [{ id: "form", status: "editions", editions: [ESL_JAN, ESL_MAR] }],
    },
    {
      id: "acl",
      name: "Annual Client Listing",
      forms: [
        {
          id: "form",
          status: "ready",
          included: true,
          card: {
            code: "Form 725",
            title: "Listing annuel des clients assujettis",
            edition: "Edition January 2026",
            publisher: "Belgian Federal Public Service Finance",
            sourceUrl:
              "https://finances.belgium.be/fr/entreprises/tva/declaration/listing-annuel-clients",
            meta: ANNUAL_META,
            pages: ANNUAL_PAGES,
          },
        },
      ],
    },
    {
      id: "regional",
      name: "Regional VAT Sales Listing",
      // The many-pages case: one form with 16 pages. The page grid shows six at a
      // time and the forward/backward arrows step through the rest. Demo scaffold:
      // each page reuses the listing facsimile, labelled per region.
      forms: [
        {
          id: "form",
          status: "ready",
          included: true,
          card: {
            code: "Form 629",
            title: "Relevé régional des ventes",
            edition: "Edition January 2026",
            publisher: "Belgian Federal Public Service Finance",
            sourceUrl:
              "https://finances.belgium.be/fr/entreprises/tva/declaration/releve-regional",
            meta: ANNUAL_META,
            pages: Array.from({ length: 16 }, (_, i): FormPage => {
              const n = i + 1;
              return {
                ...ANNUAL_PAGES[0],
                n,
                selected: true,
                label: `Region ${String(n).padStart(2, "0")} · ventes`,
              };
            }),
          },
        },
      ],
    },
    {
      id: "saft",
      name: "SAF-T",
      forms: [
        {
          id: "form",
          status: "not-found",
          notFound: {
            message:
              "No official SAF-T form or schema is published for Belgium. The one source that mentions it describes the requirement as anticipated, with no implementing decree.",
          },
        },
      ],
    },
  ];
}

export const COUNT_WORDS = ["zero", "one", "Two", "Three", "Four", "Five", "Six"];
