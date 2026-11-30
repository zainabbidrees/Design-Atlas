/* ── Step 4 — annotated forms per return type ─────────────────────────────────
   Every return type's annotated form, built from the SAME real Germany data the
   rest of the step uses: the retrieved forms (Step 3's germany-data) overlaid
   with the real return boxes (Germany_boxes_db, via field-map-data).

   The overlay is deterministic — a form field carries a Kennziffer (e.g. 81),
   and the box list names it `box_81_net` / `box_81_vat` / `box_81`, so the KZ is
   the join key and nothing is guessed. Every matched box is a real, confirmed
   box, so its state is "mapped"; a form field whose KZ has no box in the data
   shows the KZ with no pill. The Annual VAT Return keeps its hand-built 2025
   facsimile (annotated-form-data). Return types with no retrieved form (e.g. VAT
   Advanced Payment) resolve to null — their boxes live in the Field map tab.

   Germany's data stands in for every jurisdiction until each country's own data
   is supplied (same placeholder rule as the rest of ATLAS). */

import { makeGermanyForms } from "../forms/germany-data";
import type { FormPage, FormMeta, DeSection, FieldRow, FormCard, ReturnForm } from "../forms/forms-data";
import { FIELD_MAP_BY_RETURN, BOX_COLUMNS } from "./field-map-data";
import {
  type AnnotatedForm,
  type AnnPage,
  type Row,
  type Box,
  type Cluster,
} from "./annotated-form-data";

const BOX_NAME_IDX = BOX_COLUMNS.findIndex((c) => c.key === "box_name");

/* The set of real box names for a return type, for KZ → box lookup. */
function boxSet(returnType: string): Set<string> {
  const rows = FIELD_MAP_BY_RETURN[returnType] ?? [];
  return new Set(rows.map((r) => r[BOX_NAME_IDX]).filter(Boolean));
}

/* Match a Kennziffer to its real box: the net column prefers `box_{kz}_net`, the
   tax column `box_{kz}_vat`, a flag/single `box_{kz}`; each falls back to the
   bare `box_{kz}`. Returns the mapped box, or undefined when the data has none. */
function matchBox(kz: string | undefined, kind: "net" | "vat" | "flag", boxes: Set<string>): Box | undefined {
  if (!kz) return undefined;
  const candidates =
    kind === "net"
      ? [`box_${kz}_net`, `box_${kz}`]
      : kind === "vat"
        ? [`box_${kz}_vat`, `box_${kz}`]
        : [`box_${kz}`];
  const code = candidates.find((c) => boxes.has(c));
  return code ? { code, kz, s: "mapped" } : undefined;
}

function idFieldRows(fields: FieldRow[], boxes: Set<string>): Row[] {
  return fields.map((f) => ({
    t: "line",
    x: f.label,
    right: f.grid ? [{ kz: f.grid, box: matchBox(f.grid, "flag", boxes), kind: "plain" } as Cluster] : undefined,
  }));
}

function deSectionRows(s: DeSection, boxes: Set<string>): Row[] {
  const rows: Row[] = [{ t: "sec", x: s.letter ? `${s.letter}. ${s.heading}` : s.heading }];
  for (const r of s.rows) {
    const right: Cluster[] = [];
    if (r.flag) {
      right.push({ kz: r.netKz, box: matchBox(r.netKz, "flag", boxes), kind: "flag", hint: r.hint });
    } else if (r.total && !r.netKz) {
      right.push({ kind: "tax" });
    } else {
      right.push({ kz: r.netKz, box: matchBox(r.netKz, "net", boxes), kind: "amount" });
      if (r.taxKz) right.push({ kz: r.taxKz, box: matchBox(r.taxKz, "vat", boxes), kind: "tax" });
    }
    rows.push({ t: "line", x: r.label, total: r.total, right });
  }
  return rows;
}

function pageToAnnotated(p: FormPage, meta: FormMeta, boxes: Set<string>): AnnPage {
  const rows: Row[] = [];
  const doc = p.doc;

  if (doc.cover) rows.push({ t: "title", x: meta.docTitle, year: meta.formNo });
  if (doc.idFields) {
    rows.push({ t: "sec", x: "Angaben zum Unternehmer" });
    rows.push(...idFieldRows(doc.idFields, boxes));
  }
  if (doc.deColumns && (doc.deColumns[0] || doc.deColumns[1])) {
    rows.push({ t: "cols", x: doc.deColumns.filter(Boolean) });
  }
  doc.deSections?.forEach((s) => rows.push(...deSectionRows(s, boxes)));
  if (doc.schema) rows.push({ t: "schema", node: doc.schema, sub: doc.schemaSub });
  if (doc.table) {
    rows.push({ t: "table", heading: doc.table.heading, columns: doc.table.columns, count: Math.min(doc.table.count, 8) });
  }
  if (doc.notes) {
    rows.push({ t: "sub", x: doc.notes.heading });
    doc.notes.paragraphs.forEach((para) => rows.push({ t: "note", x: para }));
  }
  if (doc.signature) rows.push({ t: "sig", x: doc.signature });

  // Every matched box is a real, confirmed box → "mapped".
  let mapped = 0;
  rows.forEach((r) => {
    if (r.t === "line" && r.right) r.right.forEach((c) => c.box && mapped++);
  });

  return {
    n: p.n,
    code: `${meta.formNo} · ${p.n}`,
    label: p.label,
    boxes: mapped,
    mapped,
    look: 0,
    nomatch: 0,
    rows,
  };
}

/* Build the annotated form for a return type from its retrieved Germany forms
   (the Step-3 germany-data forms of the same name), overlaying that return type's
   own box list. A return type may hold several forms — the Annual VAT Return is
   the main USt 2 A plus the Anlage UN and FV annexes — and all of their pages are
   annotated in order. Returns null when no form was retrieved for it. */
function buildFrom(returnType: string): AnnotatedForm | null {
  const ret = makeGermanyForms().find((r) => r.name === returnType);
  const cards = (ret?.forms ?? []).map((f) => f.card).filter((c): c is FormCard => !!c);
  if (cards.length === 0) return null;
  const boxes = boxSet(returnType);
  const main = cards[0];
  return {
    returnType,
    docTitle: `${main.title} — ${main.edition}`,
    authority: main.publisher,
    // Pages across every form in the return, renumbered in sequence so each page
    // has a unique running number (each page's `code` still names its own form).
    pages: cards
      .flatMap((card) => card.pages.map((p) => pageToAnnotated(p, card.meta, boxes)))
      .map((pg, i) => ({ ...pg, n: i + 1 })),
  };
}

/* The annotated form for each return type — all built from the retrieved Germany
   forms of the same name, overlaid with their real boxes (matched by Kennziffer,
   so e.g. KZ 177 → box_177_net / box_177_vat). A return type with no retrieved
   form (VAT Advanced Payment) resolves to null — its boxes stay in the Field map
   tab. */
export const ANNOTATED_FORMS: Record<string, AnnotatedForm | null> = {
  "Annual VAT Return": buildFrom("Annual VAT Return"),
  "VAT Return": buildFrom("VAT Return"),
  "VIES Return": buildFrom("VIES Return"),
  "Intrastat Dispatches": buildFrom("Intrastat Dispatches"),
  "Intrastat Arrivals": buildFrom("Intrastat Arrivals"),
};

/* The official form each return type's boxes are read from — the source behind
   the "Where these values came from" panel. From the same retrieved Germany
   forms (germany-data). */
export type FormSource = { code: string; title: string; url: string; authority: string };

export const FORM_SOURCE: Record<string, FormSource> = Object.fromEntries(
  makeGermanyForms()
    .map((r: ReturnForm) => ({ name: r.name, card: r.forms.find((f) => f.card)?.card }))
    .filter((x): x is { name: string; card: FormCard } => !!x.card)
    .map(({ name, card }) => [
      name,
      { code: card.code, title: card.title, url: card.sourceUrl, authority: card.publisher },
    ]),
);
