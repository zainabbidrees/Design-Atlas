"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronLeft,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Download,
  Plus,
  Trash2,
  RotateCcw,
  Paperclip,
  TriangleAlert,
  Maximize2,
  FileText,
  FileCode,
  FileSpreadsheet,
  Layers,
  CalendarDays,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { AppSidebar } from "@/components/app-sidebar";
import { OnboardStepper } from "@/components/onboard-stepper";
import { PAGE_FRAME } from "@/lib/page-frame";
import { useReviewMode, ReadOnlyFieldset, ViewOnlyBanner } from "@/components/read-only";
import { useRouter } from "next/navigation";
import { Fin } from "@/components/brand/fin";
import { FinStatus } from "@/components/brand/fin-status";
import {
  COUNT_WORDS,
  type ReturnForm,
  type RetrievedForm,
  type FormCard,
  type Edition,
  type FormMeta,
  type FormPage,
  type DocSection,
  type DeSection,
  type SchemaNode,
  type RecordGroup,
  type RecordRow,
  type Country,
} from "./forms-data";
import { makeGermanyForms } from "./germany-data";
import { returnTypeNamesForCountry } from "@/lib/country-returns";
import { useWizardData, type WizardOverlay } from "@/lib/wizard-data";

/* A stable id for a return type, derived from its name. */
const returnId = (name: string) => `rt-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

/* A return type carried forward from Step 1 that has no retrieved form yet — the
   expert attaches one (or discards the return type) here, the same not-found state
   a hand-added return type arrives in. */
function notFoundReturn(name: string): ReturnForm {
  return {
    id: returnId(name),
    name,
    forms: [
      {
        id: "form",
        status: "not-found",
        notFound: {
          message: `I couldn’t retrieve an official form for ${name} — attach one when you have it.`,
        },
      },
    ],
  };
}

/* The retrieved return set for a country: EVERY return type carried forward from
   Step 1 (the same canonical list Steps 2 & 4 work from), in that order. The ones
   we have a real retrieved form for show it; the rest show a not-found "attach a
   form" card. Germany's forms stand in for every jurisdiction until a country's own
   are supplied, so a return type is matched to its German facsimile by name. The
   cross-step overlay (mergeFormsOverlay) then drops the ones de-selected on Step 1
   and folds in any added by hand, keeping this step in step with Steps 1–2. */
function formsForCountry(code: string): ReturnForm[] {
  const byName = new Map(makeGermanyForms().map((r) => [r.name, r] as const));
  return returnTypeNamesForCountry(code).map((name) => byName.get(name) ?? notFoundReturn(name));
}

/* Fold the cross-step overlay into the retrieved set: return types added by hand
   on an earlier step arrive here with no form retrieved (the expert attaches one),
   and removed ones drop. Returns the SAME reference when nothing changes, so it is
   safe to run in an effect without looping. */
function mergeFormsOverlay(forms: ReturnForm[], o: WizardOverlay): ReturnForm[] {
  const removed = new Set(o.removedReturnTypes);
  const dropped = new Set([...o.removedReturnTypes, ...o.deselected]);
  const have = new Set(forms.map((f) => f.name));
  // Safety net: never let a carry-forward de-selection drop EVERY retrieved return
  // (that blanks the step with no way back). If it would, ignore the de-selection
  // and keep the retrieved set, still honouring any explicit removals.
  let kept = forms.filter((f) => !dropped.has(f.name));
  if (kept.length === 0) kept = forms.filter((f) => !removed.has(f.name));
  const toAdd = o.addedReturnTypes.filter((a) => !have.has(a.name) && !dropped.has(a.name));
  if (kept.length === forms.length && toAdd.length === 0) return forms;
  const added: ReturnForm[] = toAdd.map((a) => ({
    id: `added-${a.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    name: a.name,
    forms: [
      {
        id: "form",
        status: "not-found",
        notFound: {
          message: `I couldn’t retrieve an official form for ${a.name} — attach one when you have it.`,
        },
      },
    ],
  }));
  return [...kept, ...added];
}

/* The most forms (PDFs) a single return type can hold — the "Add form" control
   stops once a return reaches this many. */
const MAX_FORMS_PER_RETURN = 5;

// The reason recorded when a no-form return type is cleared in bulk (per-return
// discards still ask for a written reason; the bulk "discard all" uses this).
const NO_FORM_REASON = "No official form retrieved.";

/* Returns a form from any published source, not just a PDF: a return may be filed
   as a spreadsheet or a machine file (XLS/CSV/TXT, or the Intrastat INSTAT XML), so
   the attach and add-form pickers accept all of these. */
type SourceType = "PDF" | "XLS" | "CSV" | "TXT" | "XML";
const ATTACH_ACCEPT =
  ".pdf,.xls,.xlsx,.csv,.txt,.xml,.xsd," +
  "application/pdf,application/vnd.ms-excel," +
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet," +
  "text/csv,text/plain,application/xml,text/xml";
const ATTACH_HINT = "PDF, XLS, CSV, TXT or XML · up to 20 MB.";

function sourceTypeFromName(fileName: string): SourceType {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "xls" || ext === "xlsx") return "XLS";
  if (ext === "csv") return "CSV";
  if (ext === "txt") return "TXT";
  if (ext === "xml" || ext === "xsd") return "XML";
  return "PDF";
}

/* A source's file format. Set explicitly on uploads; for a retrieved form it's
   derived — a Schema (XSD) page means the source is an XML file. */
function sourceTypeOf(f: RetrievedForm): SourceType {
  if (f.sourceType) return f.sourceType;
  return (f.card?.pages ?? []).some((p) => p.kind === "Schema") ? "XML" : "PDF";
}

/* ── Reading what the expert uploaded ──────────────────────────────────────────
   A text upload (XML / CSV / TXT) is read and shown verbatim, so the preview and
   Step 4 carry the real content, not a "not parsed" placeholder. Binary formats
   (PDF / XLS) can't be read as text here, so those keep placeholder pages.        */

/* Identification elements worth surfacing from an ELSTER return, in reading order.
   Everything else that isn't a Kennziffer is dropped as transport boilerplate. */
/* Parse an XML upload into grouped key/value rows — the WHOLE file, nothing
   dropped. Each element contributes a group (named by the element) of its direct
   value children, then recurses into its sub-elements, so the document's own
   sections (TransferHeader, Unternehmer, Umsatzsteuervoranmeldung …) each become a
   group in document order. A Kennziffer row (Kz81 …) carries its code so Step 4 can
   join it to its real box. The total is capped so a huge file can't run away. */
function parseXmlDoc(text: string): RecordGroup[] | null {
  if (typeof DOMParser === "undefined") return null;
  let xml: Document;
  try {
    xml = new DOMParser().parseFromString(text, "application/xml");
  } catch {
    return null;
  }
  if (xml.getElementsByTagName("parsererror").length > 0 || !xml.documentElement) return null;

  const groups: RecordGroup[] = [];
  let budget = MAX_UPLOAD_ROWS;
  const visit = (el: Element) => {
    if (budget <= 0) return;
    const rows: RecordRow[] = [];
    const branches: Element[] = [];
    for (const kid of Array.from(el.children)) {
      if (kid.children.length === 0) {
        const v = (kid.textContent ?? "").trim();
        if (v && budget > 0) {
          const m = kid.localName.match(/^Kz(\d+)$/i);
          rows.push(m ? { label: `Kz ${m[1]}`, value: v, kz: m[1] } : { label: kid.localName, value: v });
          budget--;
        }
      } else {
        branches.push(kid);
      }
    }
    if (rows.length > 0) groups.push({ heading: el.localName, rows });
    branches.forEach(visit);
  };
  visit(xml.documentElement);
  return groups.length > 0 ? groups : null;
}

/* Parse a CSV upload. A two-column file reads as one key/value group; a wider file
   reads as one group per row (first cell names it, the header names each value). */
function parseCsvDoc(text: string): RecordGroup[] | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  const split = (l: string) => l.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  const header = split(lines[0]);
  const dataLines = lines.slice(1);

  if (header.length === 2 && dataLines.length > 0) {
    return [
      {
        heading: `${header[0]} · ${header[1]}`,
        rows: dataLines.slice(0, MAX_UPLOAD_ROWS).map((l) => {
          const c = split(l);
          return { label: c[0] ?? "", value: c[1] ?? "" };
        }),
      },
    ];
  }
  if (dataLines.length > 0) {
    return dataLines.slice(0, MAX_UPLOAD_ROWS).map((l, i) => {
      const cells = split(l);
      return { heading: cells[0] || `Row ${i + 1}`, rows: header.map((h, j) => ({ label: h, value: cells[j] ?? "" })) };
    });
  }
  // Header-only file: show the columns so the upload still has content.
  return [{ heading: "Columns", rows: header.map((h) => ({ label: h, value: "" })) }];
}

/* Caps so a huge upload can't spawn an unbounded run of pages. The rows are read
   up to MAX_UPLOAD_ROWS, then split into pages of ROWS_PER_PAGE. */
const MAX_UPLOAD_ROWS = 400;
const ROWS_PER_PAGE = 22;

/* Split the parsed groups into readable pages: rows are packed up to ROWS_PER_PAGE
   per page (each heading counts as a line), a group that overflows continues on the
   next page marked "(cont.)", and a heading never strands at the foot of a page. */
function paginateGroups(groups: RecordGroup[]): RecordGroup[][] {
  const pages: RecordGroup[][] = [];
  let page: RecordGroup[] = [];
  let used = 0;
  const flush = () => {
    if (page.length > 0) {
      pages.push(page);
      page = [];
      used = 0;
    }
  };
  for (const g of groups) {
    let rows = g.rows;
    let cont = false;
    do {
      if (page.length > 0 && ROWS_PER_PAGE - used < 4) flush(); // no stranded heading
      const capacity = Math.max(1, ROWS_PER_PAGE - used - 1); // 1 line for the heading
      const take = rows.slice(0, capacity);
      page.push({ heading: cont ? `${g.heading} (cont.)` : g.heading, rows: take });
      used += take.length + 1;
      rows = rows.slice(capacity);
      cont = true;
      if (used >= ROWS_PER_PAGE) flush();
    } while (rows.length > 0);
  }
  flush();
  return pages;
}

/* Read a text upload into one or more preview pages of parsed records — a long file
   paginates so each page stays a readable height (Previous/Next steps through them).
   Returns null for a format we can't read as text (PDF / XLS), or when parsing
   yields nothing. */
function parseUploadPages(type: SourceType, fileName: string, text: string): FormPage[] | null {
  let groups: RecordGroup[] | null = null;
  if (type === "XML") groups = parseXmlDoc(text);
  else if (type === "CSV") groups = parseCsvDoc(text);
  else if (type === "TXT") {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, MAX_UPLOAD_ROWS);
    if (lines.length > 0) groups = [{ heading: "File contents", rows: lines.map((l, i) => ({ label: `Line ${i + 1}`, value: l })) }];
  }
  if (!groups || groups.length === 0) return null;
  const chunks = paginateGroups(groups);
  const total = chunks.length;
  return chunks.map((grp, i): FormPage => ({
    n: i + 1,
    kind: "Form",
    label: total > 1 ? `${type} file · page ${i + 1} of ${total}` : `${type} file`,
    selected: true,
    agentNote: "",
    doc: {
      records: grp,
      recordNote: total > 1 ? `Parsed from ${fileName} · page ${i + 1} of ${total}` : `Parsed from ${fileName}`,
    },
  }));
}

/* A blank page for a manually-added source. Used only when the upload can't be
   read as text (a PDF or XLS): each page is a placeholder the expert can still
   select, keep, and annotate in Step 4. A PDF reads as a few form pages. */
function placeholderPages(type: SourceType): FormPage[] {
  const count = type === "PDF" ? 3 : 1;
  const note =
    type === "PDF"
      ? "Uploaded PDF — page content isn’t parsed in this prototype."
      : `Uploaded ${type} file — its contents aren’t parsed in this prototype.`;
  return Array.from({ length: count }, (_, i): FormPage => ({
    n: i + 1,
    kind: "Form",
    label: count > 1 ? `Page ${i + 1}` : `${type} file`,
    selected: true,
    agentNote: "",
    doc: { notes: { heading: "Added manually", paragraphs: [note] } },
  }));
}

/* A ready form built from a file the expert uploaded via "Add form" or "Attach the
   form": placeholder pages and an "added manually" identity, tagged with its file
   type so Step 3 and Step 4 show the format. */
function makeAddedForm(
  fileName: string,
  validFrom?: string,
  validTo?: string,
  text?: string,
): RetrievedForm {
  const type = sourceTypeFromName(fileName);
  const title = fileName.replace(/\.[^.]+$/, "").trim() || "Uploaded file";
  const kindLabel = `${type} file`;
  // Read text uploads (XML / CSV / TXT) into real pages; fall back to placeholder
  // pages only for a binary format we can't read here.
  const parsed = text ? parseUploadPages(type, fileName, text) : null;
  return {
    id: `added-form-${Date.now()}`,
    // No role — the "Added manually" badge identifies it, so the title (file name)
    // stays the label in Step 3's header and Step 4's tab.
    status: "ready",
    included: true,
    addedManually: true,
    sourceType: type,
    card: {
      code: "Manual upload",
      title,
      edition: kindLabel,
      publisher: "Uploaded by you",
      sourceUrl: "",
      validFrom: validFrom || undefined,
      validTo: validTo || undefined,
      meta: {
        authority: "Added manually",
        formNo: "—",
        docTitle: title,
        coverPublisher: "Uploaded by you",
        footerEdition: kindLabel,
      },
      pages: parsed ?? placeholderPages(type),
    },
  };
}

/* The file-type tag shown on each form block (PDF / XLS / CSV / TXT / XML). */
function FileTypeBadge({ f }: { f: RetrievedForm }) {
  const type = sourceTypeOf(f);
  const Icon = type === "XML" ? FileCode : type === "XLS" || type === "CSV" ? FileSpreadsheet : FileText;
  // Plain metadata, not a pill — a pill reads as clickable, and the file type is
  // just a label. (The validity pill beside the controls is the clickable one.)
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground" data-numeric>
      <Icon className="size-3" aria-hidden /> {type}
    </span>
  );
}

/* Step 3 — Tax Form Retrieval. For each confirmed return type the official form
   is retrieved from its publisher; the expert opens each page, reads it, and
   decides which pages carry into the specs. A return can be ready (a form with
   pages), have more than one edition to choose from, or have no form at all.
   Fixture data only — no persistence. */

const countWord = (n: number) => COUNT_WORDS[n] ?? String(n);
const selectedOf = (c: FormCard) => c.pages.filter((p) => p.selected).length;

/* ── Edition validity (Valid from / Valid to) ──────────────────────────────────
   Each edition is valid over a date range. validFrom is required; validTo is
   optional and empty means "still valid". Dates are stored ISO ("2026-01-01").   */
const MONTHS: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
};
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type ValidityPatch = { validFrom?: string; validTo?: string };

/* Derive the start date from the period the form itself states (requirement 4:
   start dates come from research, and the year is on the form in most cases). A
   full month + year ("Edition January 2026", "Form 723 · March 2020") pins the
   month; otherwise the bare year printed on the form ("Vordruckmuster 2026",
   "Umsatzsteuer-Voranmeldung 2026") starts it at 1 January. A version string with
   no year ("Schema 6.3.1", "§ 18a UStG") carries none — the expert then sets it
   from the tax portal's stated validity period. The expert can adjust either way. */
function periodFromEdition(text: string): string | undefined {
  const m = text.match(
    /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})\b/i,
  );
  if (m) return `${m[2]}-${String(MONTHS[m[1].toLowerCase()] + 1).padStart(2, "0")}-01`;
  const y = text.match(/\b(19|20)\d{2}\b/);
  return y ? `${y[0]}-01-01` : undefined;
}

/* ISO "2026-01-01" → "1 Jan 2026" (the app's date style); "" when unset. */
function fmtValidity(iso?: string): string {
  if (!iso) return "";
  const [y, mo, d] = iso.split("-").map(Number);
  if (!y || !mo || !d) return "";
  return `${d} ${MONTH_ABBR[mo - 1]} ${y}`;
}

/* The edition's name without the leading "Edition " — for the overlap message. */
const editionName = (label: string) => label.replace(/^Edition\s+/i, "");

/* Two editions overlap when their [from, to] ranges intersect; an empty validTo is
   open-ended (still valid). Both need a validFrom to be comparable. */
function rangesOverlap(aFrom: string, aTo: string, bFrom: string, bTo: string): boolean {
  const aEnd = aTo || "9999-12-31";
  const bEnd = bTo || "9999-12-31";
  return aFrom <= bEnd && bFrom <= aEnd;
}

/* Prefill the start date on every card and edition from the period the form states
   (its edition, title or footer — wherever the year sits), where it isn't already
   set, so the dates are ready to confirm or adjust. End date is left open. Applied
   to the fixtures and to any restored draft, so a date the expert set is kept (??)
   while blanks pick up the form's year. */
function seedValidity(forms: ReturnForm[]): ReturnForm[] {
  const seedCard = <T extends FormCard>(c: T): T => ({
    ...c,
    validFrom:
      c.validFrom ??
      periodFromEdition(`${c.edition} ${c.title} ${c.meta.docTitle} ${c.meta.footerEdition}`),
  });
  return forms.map((r) => ({
    ...r,
    forms: r.forms.map((f) => ({
      ...f,
      card: f.card ? seedCard(f.card) : f.card,
      editions: f.editions?.map((e) => seedCard<Edition>(e)),
    })),
  }));
}

/* Fin carries every status it hands back — a done mark on success, an error
   state on failure — so the agent is always the voice of the toast. */
const finDone = <Fin state="done" size={18} decorative className="text-settled" />;
const finError = <Fin state="error" size={18} decorative className="text-risk" />;

/* ── The screen ────────────────────────────────────────────────────────────── */

export function TaxFormRetrieval({ country }: { country: Country }) {
  const review = useReviewMode();
  const router = useRouter();
  const [forms, setForms] = React.useState<ReturnForm[]>(() =>
    seedValidity(formsForCountry(country.code)),
  );
  const [retrying, setRetrying] = React.useState<string | null>(null); // `${returnId}:${formId}`

  // the open page viewer: which return, which form, which edition (for an unchosen one), which page
  const [viewer, setViewer] = React.useState<
    { returnId: string; formId: string; editionId?: string; index: number } | null
  >(null);
  // the "use this edition" reason dialog
  const [useEdition, setUseEdition] = React.useState<
    { returnId: string; formId: string; editionId: string } | null
  >(null);
  // the "discard this return type" reason dialog
  const [discardForm, setDiscardForm] = React.useState<
    { returnId: string; formId: string; name: string } | null
  >(null);
  // Return-ids ticked for bulk discard (only no-form returns can be ticked). Held
  // as a plain Set; stale ids left by a discard/add are ignored via noFormIdSet.
  const [picked, setPicked] = React.useState<Set<string>>(() => new Set());
  // "Jump to review" target — the flagged form the review pill points at. Passed to
  // the owning card so it can page that form into view before scrolling (a paged
  // card may hide the flagged form, which is why a plain scrollIntoView no-ops).
  const [jump, setJump] = React.useState<{ returnId: string; formId: string; n: number } | null>(null);

  // Real (session-scoped) persistence so the Save control tells the truth and
  // returning to this step restores the work rather than re-deriving fixtures
  // (audit 1.2 / X.1). Hydrated after mount to avoid an SSR/client mismatch.
  const storageKey = `atlas:forms:${country.code}`;
  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      // Only restore a draft in the current shape (each return carries a `forms`
      // array); a draft saved before the multi-form refactor is dropped, not
      // rendered (which would otherwise throw on `r.forms.map`). An EMPTY array is
      // rejected too: a degenerate draft (e.g. a transient empty state that got
      // persisted) would otherwise restore as a permanently blank list with no
      // recovery on reload — falling through to the fixtures is the safe default.
      const ok =
        Array.isArray(saved) &&
        saved.length > 0 &&
        saved.every((r) => r && Array.isArray(r.forms));
      // Re-seed the restored draft so forms saved before start dates were derived
      // still pick up the form's year; `??` keeps any date the expert set.
      if (ok) setForms(seedValidity(saved as ReturnForm[]));
      else sessionStorage.removeItem(storageKey);
    } catch {
      /* storage unavailable — fall back to the retrieved fixtures */
    }
  }, [storageKey]);

  // Cross-step overlay — return types added by hand on an earlier step join this
  // list with no form retrieved (an "attach one" state), and removed ones drop.
  // The merge is idempotent (same ref when unchanged), so it settles after the
  // restore above without looping.
  const { overlay, hydrated, update } = useWizardData(country.code);
  React.useEffect(() => {
    if (!hydrated) return;
    setForms((prev) => mergeFormsOverlay(prev, overlay));
  }, [hydrated, overlay, forms]);

  // Persist this step's choices for the session; the header "Save draft" and the
  // footer "Save changes" both really save (so the confirmation is true), while
  // matching the control layout of Steps 1–2.
  function persist() {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(forms));
      return true;
    } catch {
      toast.error("Couldn’t save", {
        description: "This browser blocked local storage, so nothing was kept.",
        icon: finError,
      });
      return false;
    }
  }
  function saveChanges() {
    if (persist())
      toast.success("Changes saved", {
        description: "Your selections are kept, and restored if you return.",
        icon: finDone,
      });
  }

  // Keep the session draft current on every change (not only on Save) so the
  // later steps always read the latest forms. Skips the initial mount so the
  // untouched fixtures aren't written before the restore effect above has run.
  const autoSaveReady = React.useRef(false);
  React.useEffect(() => {
    if (!autoSaveReady.current) {
      autoSaveReady.current = true;
      return;
    }
    // Never persist an empty list over a good draft: `forms` can momentarily empty
    // (an overlay merge that drops every return, a bulk discard) and writing that
    // would lock the step blank even after reload. Keep the last good draft instead.
    if (forms.length === 0) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(forms));
    } catch {
      /* storage unavailable — the explicit Save still surfaces the error */
    }
  }, [forms, storageKey]);

  // Every retrieved form across every return, with its parent — for the aggregate
  // counts, the export menu, and the "to review" jump.
  const allForms = forms.flatMap((r) => r.forms.map((f) => ({ r, f })));
  const readyForms = allForms.filter(({ f }) => f.card && f.included !== false);
  const pagesSelected = readyForms.reduce((n, { f }) => n + selectedOf(f.card!), 0);
  const reviewCount = allForms.filter(
    ({ f }) => f.status === "editions" || f.status === "not-found",
  ).length;
  // Return types that came back with nothing but a not-found placeholder — the
  // only ones that can be ticked for bulk discard. `pickedIds` drops any stale
  // tick left behind when a return gained a form or was already discarded.
  const noFormReturns = forms.filter((r) => r.forms.every((f) => f.status === "not-found"));
  const pickedCount = noFormReturns.filter((r) => picked.has(r.id)).length;
  const allNoFormPicked = noFormReturns.length > 0 && pickedCount === noFormReturns.length;
  // Continue needs at least one page selected somewhere: a return type can carry
  // a partial selection (notes unticked is expected), but continuing with nothing
  // selected at all would hand the next step an empty spec.
  const anyPageSelected = readyForms.some(({ f }) => f.card!.pages.some((p) => p.selected));
  const allReady = reviewCount === 0 && anyPageSelected;
  const continueBlockReason =
    reviewCount > 0
      ? `Resolve the ${reviewCount} return ${reviewCount === 1 ? "type" : "types"} still to review`
      : "Select at least one page from a return type to continue";
  // Every form carrying pages forward needs a Valid from (start date): the next
  // step maps return boxes against a dated form, so a blank one can't continue.
  const missingDateForms = readyForms.filter(
    ({ f }) => f.card!.pages.some((p) => p.selected) && !f.card!.validFrom,
  );

  // Continue once the review/selection gate is clear: if any carried form has no
  // start date, show a pop-up naming them and block; otherwise go to Tax Rules.
  function handleContinue() {
    if (missingDateForms.length > 0) {
      const names = missingDateForms.map(({ r }) => r.name);
      const list =
        names.length <= 3
          ? names.join(", ")
          : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
      toast.error("Add a start date first", {
        description: `You haven't set a start date for ${list}. Add it before you continue.`,
      });
      return;
    }
    router.push(`/countries/${country.code}/rules`);
  }

  function updateForm(returnId: string, formId: string, fn: (f: RetrievedForm) => RetrievedForm) {
    setForms((prev) =>
      prev.map((r) =>
        r.id === returnId ? { ...r, forms: r.forms.map((f) => (f.id === formId ? fn(f) : f)) } : r,
      ),
    );
  }

  // Edit the validity dates on a ready / added-manually form's card.
  function setCardValidity(
    returnId: string,
    formId: string,
    patch: { validFrom?: string; validTo?: string },
  ) {
    updateForm(returnId, formId, (f) => (f.card ? { ...f, card: { ...f.card, ...patch } } : f));
  }

  // Edit one edition's validity dates while the edition is still being chosen.
  function setEditionValidity(
    returnId: string,
    formId: string,
    editionId: string,
    patch: { validFrom?: string; validTo?: string },
  ) {
    updateForm(returnId, formId, (f) =>
      f.editions
        ? { ...f, editions: f.editions.map((e) => (e.id === editionId ? { ...e, ...patch } : e)) }
        : f,
    );
  }

  function updateCard(returnId: string, formId: string, fn: (c: FormCard) => FormCard) {
    updateForm(returnId, formId, (f) => (f.card ? { ...f, card: fn(f.card) } : f));
  }

  function togglePage(returnId: string, formId: string, n: number, next: boolean) {
    updateCard(returnId, formId, (c) => ({
      ...c,
      pages: c.pages.map((p) => (p.n === n ? { ...p, selected: next } : p)),
    }));
  }

  function toggleSelectAll(returnId: string, formId: string) {
    updateForm(returnId, formId, (f) => {
      if (!f.card) return f;
      const all = f.card.pages.every((p) => p.selected);
      return { ...f, card: { ...f.card, pages: f.card.pages.map((p) => ({ ...p, selected: !all })) } };
    });
  }

  function chooseEdition(returnId: string, formId: string, editionId: string, reason: string) {
    updateForm(returnId, formId, (f) => {
      if (!f.editions) return f;
      const ed = f.editions.find((e) => e.id === editionId)!;
      return {
        ...f,
        status: "ready",
        included: true,
        chosenEditionId: editionId,
        editionReason: reason.trim() || "No reason given",
        card: {
          code: ed.code,
          title: ed.title,
          edition: ed.edition,
          publisher: ed.publisher,
          sourceUrl: ed.sourceUrl,
          validFrom: ed.validFrom,
          validTo: ed.validTo,
          meta: ed.meta,
          pages: ed.pages.map((p) => ({ ...p })),
        },
      };
    });
    setUseEdition(null);
    setViewer(null);
    toast.success("Edition set", {
      description: "Your reason is kept with the record.",
      icon: finDone,
    });
  }

  /* Keep every edition rather than choosing one: the editions form splits into a
     ready form per edition, each with its own pages to select now and its own box
     mapping on the next step — so both PDFs carry forward and are annotated apart,
     the same way a return's main form and its annexes do. */
  function keepAllEditions(returnId: string, formId: string) {
    // Keeping every edition only makes sense when each has a Valid from and none of
    // their date ranges overlap — otherwise two editions would both claim a period.
    const r0 = forms.find((x) => x.id === returnId);
    const eds = r0?.forms.find((x) => x.id === formId)?.editions ?? [];
    const missing = eds.find((e) => !e.validFrom);
    if (missing) {
      toast.error("Set a start date", {
        description: `Each edition needs a start date before you can keep them all — ${editionName(missing.edition)} has none yet.`,
        icon: finError,
      });
      return;
    }
    for (let i = 0; i < eds.length; i++) {
      for (let j = i + 1; j < eds.length; j++) {
        const a = eds[i];
        const b = eds[j];
        if (rangesOverlap(a.validFrom!, a.validTo ?? "", b.validFrom!, b.validTo ?? "")) {
          toast.error("Editions overlap", {
            description: `${editionName(a.edition)} and ${editionName(b.edition)} editions overlap. Adjust their dates.`,
            icon: finError,
          });
          return;
        }
      }
    }
    setForms((prev) =>
      prev.map((r) => {
        if (r.id !== returnId) return r;
        return {
          ...r,
          forms: r.forms.flatMap((f) => {
            if (f.id !== formId || !f.editions) return [f];
            return f.editions.map(
              (ed): RetrievedForm => ({
                id: `${f.id}-${ed.id}`,
                role: ed.edition, // "Edition January 2026"
                status: "ready",
                included: true,
                card: {
                  code: ed.code,
                  title: ed.title,
                  edition: ed.edition,
                  publisher: ed.publisher,
                  sourceUrl: ed.sourceUrl,
                  validFrom: ed.validFrom,
                  validTo: ed.validTo,
                  meta: ed.meta,
                  pages: ed.pages.map((p) => ({ ...p })),
                },
              }),
            );
          }),
        };
      }),
    );
    setViewer(null);
    toast.success("Keeping every edition", {
      description: "Each edition is now its own form — select its pages, then annotate it next step.",
      icon: finDone,
    });
  }

  function retry(returnId: string, formId: string) {
    setRetrying(`${returnId}:${formId}`);
    window.setTimeout(() => {
      setRetrying(null);
      toast.error("Still no form", {
        description: "No published form came back. Attach one, or continue without it.",
        icon: finError,
      });
    }, 1400);
  }

  // Add a form the expert uploaded to a return type. It appears straight away as
  // a ready, "added manually" form with blank pages (capped per return type).
  function addForm(returnId: string, fileName: string, validFrom?: string, validTo?: string, text?: string) {
    const r = forms.find((x) => x.id === returnId);
    if (!r) return;
    const realForms = r.forms.filter((f) => f.status !== "not-found");
    if (realForms.length >= MAX_FORMS_PER_RETURN) {
      toast.error("Form limit reached", {
        description: `A return type can hold up to ${MAX_FORMS_PER_RETURN} forms.`,
        icon: finError,
      });
      return;
    }
    const added = makeAddedForm(fileName, validFrom, validTo, text);
    setForms((prev) =>
      prev.map((x) => {
        if (x.id !== returnId) return x;
        // Replace a lone not-found placeholder; otherwise lead with the new one.
        const base = x.forms.filter((f) => f.status !== "not-found");
        return { ...x, forms: [added, ...base] };
      }),
    );
    toast.success("Form added", {
      description: `${added.card!.title} was added to ${r.name}.`,
      icon: finDone,
    });
  }

  // Delete one retrieved form from a return. If others remain, the return keeps
  // them; if it was the last form, the return drops to an empty "no form" slot so
  // a new one can be added (or the return discarded). Reversible via the toast.
  function deleteForm(returnId: string, formId: string) {
    const r = forms.find((x) => x.id === returnId);
    if (!r) return;
    const snapshot = forms;
    const remaining = r.forms.filter((f) => f.id !== formId);
    setForms((prev) =>
      prev.map((x) => {
        if (x.id !== returnId) return x;
        if (remaining.length > 0) return { ...x, forms: remaining };
        return {
          ...x,
          forms: [
            {
              id: "form",
              status: "not-found",
              notFound: {
                message: `No form for ${x.name} yet — add one, or discard the return type.`,
              },
            },
          ],
        };
      }),
    );
    toast("Form deleted", {
      description: `A form was removed from ${r.name}.`,
      icon: finDone,
      action: { label: "Undo", onClick: () => setForms(snapshot) },
    });
  }

  // No form, no information for this return type — so discard it rather than
  // carrying an empty record forward. When the return has several forms we only
  // drop the one missing form; when it is the return's only form we discard the
  // whole return type everywhere (removedReturnTypes is filtered out of every
  // later step by applyOverlay, and mergeFormsOverlay keeps it gone here).
  function discardReturn(returnId: string, formId: string, reason: string) {
    const r = forms.find((x) => x.id === returnId);
    if (!r) return;
    const why = reason.trim() || "No reason given";
    setDiscardForm(null);
    if (r.forms.length > 1) {
      setForms((prev) =>
        prev.map((x) =>
          x.id === returnId ? { ...x, forms: x.forms.filter((f) => f.id !== formId) } : x,
        ),
      );
      toast("Form discarded", {
        description: `That form is dropped from ${r.name}.`,
        icon: finDone,
      });
      return;
    }
    update((o) => ({
      ...o,
      addedReturnTypes: o.addedReturnTypes.filter((a) => a.name !== r.name),
      removedReturnTypes: o.removedReturnTypes.includes(r.name)
        ? o.removedReturnTypes
        : [...o.removedReturnTypes, r.name],
      removalReasons: { ...o.removalReasons, [r.name]: why },
    }));
    setForms((prev) => prev.filter((x) => x.id !== returnId));
    toast("Return type discarded", {
      description: `${r.name} won’t carry forward. Re-add it on Return Types to bring it back.`,
      icon: finDone,
    });
  }

  // Tick / untick one no-form return for bulk discard.
  function togglePick(returnId: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(returnId)) next.delete(returnId);
      else next.add(returnId);
      return next;
    });
  }

  // Discard the ticked no-form returns in one pass — each recorded and kept out of
  // every later step exactly as a single discard would be, with a default reason;
  // the toast's Undo restores them all (forms + overlay). Ticking, then this, means
  // the expert never clears a dozen empty placeholders one at a time.
  function discardPicked() {
    const targets = noFormReturns.filter((r) => picked.has(r.id));
    if (targets.length === 0) return;
    const names = targets.map((r) => r.name);
    const ids = new Set(targets.map((r) => r.id));
    const formsSnapshot = forms;
    const overlaySnapshot = overlay;

    update((o) => ({
      ...o,
      addedReturnTypes: o.addedReturnTypes.filter((a) => !names.includes(a.name)),
      removedReturnTypes: [
        ...o.removedReturnTypes,
        ...names.filter((n) => !o.removedReturnTypes.includes(n)),
      ],
      removalReasons: names.reduce(
        (acc, n) => ({ ...acc, [n]: NO_FORM_REASON }),
        o.removalReasons,
      ),
    }));
    setForms((prev) => prev.filter((r) => !ids.has(r.id)));
    setPicked(new Set());

    toast("Return types without a form discarded", {
      description: `${names.length} return ${names.length === 1 ? "type" : "types"} with no form won’t carry forward. Re-add any on Return Types.`,
      icon: finDone,
      action: {
        label: "Undo",
        onClick: () => {
          update(() => overlaySnapshot);
          setForms(formsSnapshot);
        },
      },
    });
  }

  // Reverse a skip: back to the not-found panel, where retry/attach live again.
  function resumeRetrieval(returnId: string, formId: string) {
    updateForm(returnId, formId, (f) => ({
      ...f,
      status: "not-found",
      included: undefined,
      noFormReason: undefined,
    }));
  }

  // Reverse an edition choice: the other editions are set aside, not deleted, so
  // bring the chooser back (audit 2.2 — a reversible override).
  function reopenEditions(returnId: string, formId: string) {
    updateForm(returnId, formId, (f) =>
      f.editions
        ? { ...f, status: "editions", card: undefined, chosenEditionId: undefined, editionReason: undefined }
        : f,
    );
  }

  function jumpToReview() {
    const first = allForms.find(({ f }) => f.status === "editions" || f.status === "not-found");
    if (!first) return;
    // Hand the target to the owning card: if that form is hidden behind the card's
    // pager, the card pages to it first, then scrolls — so the jump never no-ops.
    setJump({ returnId: first.r.id, formId: first.f.id, n: Date.now() });
  }

  /* resolve the open viewer to a concrete page list + metadata */
  const viewerData = React.useMemo(() => {
    if (!viewer) return null;
    const r = forms.find((x) => x.id === viewer.returnId);
    const f = r?.forms.find((x) => x.id === viewer.formId);
    if (!r || !f) return null;
    if (viewer.editionId) {
      const ed = f.editions?.find((e) => e.id === viewer.editionId);
      if (!ed) return null;
      return { name: r.name, docTitle: ed.title, code: ed.code, edition: ed.edition, validFrom: ed.validFrom, meta: ed.meta, pages: ed.pages, canCarry: false, returnId: r.id, formId: f.id };
    }
    if (f.card) {
      return { name: r.name, docTitle: f.card.title, code: f.card.code, edition: f.card.edition, validFrom: f.card.validFrom, meta: f.card.meta, pages: f.card.pages, canCarry: f.included !== false, returnId: r.id, formId: f.id };
    }
    return null;
  }, [viewer, forms]);

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset className="scroll-pt-28 scroll-pb-24 bg-background">
        <Toaster />

        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
          <div className={`${PAGE_FRAME} flex flex-col gap-4 py-4`}>
            <div className="flex items-start justify-between gap-4">
              <Link
                href="/countries"
                className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <ChevronLeft className="size-3.5" /> Countries
              </Link>
            </div>

            <h1 className="text-2xl">Onboard {country.name}</h1>

            <OnboardStepper current={2} code={country.code} review={review} />
          </div>
        </header>

        {/* Body */}
        <main className={`${PAGE_FRAME} flex-1 py-6`}>
          <div className="flex flex-col gap-6">
            {review && <ViewOnlyBanner code={country.code} />}
            <ReadOnlyFieldset active={review} mode="explore" className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex max-w-[65ch] flex-col gap-1.5">
                <h2 className="text-xl font-semibold text-foreground">Tax return forms</h2>
                <p className="text-sm text-muted-foreground">
                  The official form for each return type. Untick any page you don&apos;t want in the specs.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3" aria-live="polite">
                {reviewCount > 0 && (
                  <button
                    type="button"
                    onClick={jumpToReview}
                    aria-label={`Jump to the next of ${reviewCount} items I flagged for you to review`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-attention-edge bg-attention-quiet py-1 pl-1.5 pr-3 text-sm font-medium text-attention-foreground transition-colors hover:bg-attention-quiet/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Fin state="needs-input" size={18} decorative className="shrink-0 text-primary" />
                    <span data-numeric>{reviewCount}</span> to review
                    <span className="text-attention-foreground/70">· next</span>
                    <ChevronDown className="size-4" aria-hidden />
                  </button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    {/* Nothing selected → nothing to export, so the trigger is
                        disabled with the reason rather than opening an empty menu. */}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pagesSelected === 0}
                      title={
                        pagesSelected === 0
                          ? "Select at least one page to export."
                          : undefined
                      }
                    >
                      <Download /> Export PDF <ChevronDown />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-56">
                    <DropdownMenuItem
                      className="justify-between gap-6"
                      onClick={() => toast("Exporting selected pages…")}
                    >
                      All selected pages
                      <span className="text-xs text-muted-foreground" data-numeric>
                        {pagesSelected} pages
                      </span>
                    </DropdownMenuItem>
                    {readyForms.map(({ r, f }) => {
                      const label = r.forms.length > 1 ? `${r.name} · ${f.card!.code}` : r.name;
                      return (
                        <DropdownMenuItem
                          key={`${r.id}:${f.id}`}
                          className="justify-between gap-6"
                          onClick={() => toast(`Exporting ${label}…`)}
                        >
                          <span className="truncate">{label}</span>
                          <span className="text-xs text-muted-foreground" data-numeric>
                            {selectedOf(f.card!)} pages
                          </span>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className="flex flex-col gap-5">
              {forms.map((r, i) => (
                <ReturnCard
                  key={r.id}
                  index={i}
                  r={r}
                  retrying={retrying}
                  jumpSignal={jump && jump.returnId === r.id ? jump : null}
                  onTogglePage={togglePage}
                  onToggleSelectAll={toggleSelectAll}
                  onOpenPage={(formId, index, editionId) =>
                    setViewer({ returnId: r.id, formId, editionId, index })
                  }
                  onUseEdition={(formId, editionId) =>
                    setUseEdition({ returnId: r.id, formId, editionId })
                  }
                  onKeepAllEditions={(formId) => keepAllEditions(r.id, formId)}
                  onRetry={(formId) => retry(r.id, formId)}
                  onDiscard={(formId, name) => setDiscardForm({ returnId: r.id, formId, name })}
                  onDelete={(formId) => deleteForm(r.id, formId)}
                  onAdd={(fileName, validFrom, validTo, text) => addForm(r.id, fileName, validFrom, validTo, text)}
                  onResume={(formId) => resumeRetrieval(r.id, formId)}
                  onReopenEditions={(formId) => reopenEditions(r.id, formId)}
                  onSetCardValidity={(formId, patch) => setCardValidity(r.id, formId, patch)}
                  onSetEditionValidity={(formId, editionId, patch) =>
                    setEditionValidity(r.id, formId, editionId, patch)
                  }
                  picked={picked.has(r.id)}
                  onPick={() => togglePick(r.id)}
                />
              ))}
            </div>
            </ReadOnlyFieldset>
          </div>
        </main>

        {/* Footer */}
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
          {/* py-4 matches Step 1's bottom bar (and the sidebar's user footer),
              so every step's bottom bar sits on exactly the same line. */}
          <div className={`${PAGE_FRAME} flex items-center justify-between gap-4 py-4`}>
            {pickedCount > 0 ? (
              /* Selection mode: ticking any no-form return swaps the bar for its
                 bulk actions, so the discard lives in the same fixed bottom bar. */
              <>
                <span
                  className="text-sm font-medium text-foreground"
                  data-numeric
                  aria-live="polite"
                >
                  {pickedCount} selected
                </span>
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setPicked(allNoFormPicked ? new Set() : new Set(noFormReturns.map((r) => r.id)))}
                  >
                    {allNoFormPicked ? "Deselect all" : "Select all without a form"}
                  </Button>
                  <Button variant="destructive" onClick={discardPicked}>
                    <Trash2 /> Discard {pickedCount}
                  </Button>
                </div>
              </>
            ) : (
            <>
            <Button variant="ghost" asChild>
              <Link href={`/countries/${country.code}/returns`}>
                <ChevronLeft /> Back
              </Link>
            </Button>
            <ReadOnlyFieldset active={review} className="flex items-center gap-3">
              <Button variant="outline" onClick={saveChanges}>
                Save changes
              </Button>
              {allReady ? (
                <Button onClick={handleContinue}>
                  Continue <ArrowRight />
                </Button>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span tabIndex={0}>
                      <Button disabled>
                        Continue <ArrowRight />
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>{continueBlockReason}</TooltipContent>
                </Tooltip>
              )}
            </ReadOnlyFieldset>
            </>
            )}
          </div>
        </footer>
      </SidebarInset>

      {/* Page viewer */}
      {viewerData && viewer && (
        <PageViewer
          name={viewerData.name}
          docTitle={viewerData.docTitle}
          code={viewerData.code}
          edition={viewerData.edition}
          validFrom={viewerData.validFrom}
          meta={viewerData.meta}
          pages={viewerData.pages}
          index={viewer.index}
          canCarry={viewerData.canCarry}
          onIndex={(index) => setViewer((v) => (v ? { ...v, index } : v))}
          onToggleCarry={(n, next) => togglePage(viewerData.returnId, viewerData.formId, n, next)}
          onClose={() => setViewer(null)}
        />
      )}

      {/* Use this edition — reason dialog */}
      <UseEditionDialog
        state={useEdition}
        forms={forms}
        onClose={() => setUseEdition(null)}
        onConfirm={(reason) =>
          useEdition &&
          chooseEdition(useEdition.returnId, useEdition.formId, useEdition.editionId, reason)
        }
      />

      {/* Discard this return type — reason dialog */}
      <DiscardFormDialog
        state={discardForm}
        onClose={() => setDiscardForm(null)}
        onConfirm={(reason) =>
          discardForm && discardReturn(discardForm.returnId, discardForm.formId, reason)
        }
      />
    </SidebarProvider>
  );
}

/* ── A return type: a slim header when it holds several forms, then one block
   per retrieved form ───────────────────────────────────────────────────────── */

function ReturnCard({
  r,
  index,
  retrying,
  jumpSignal,
  onTogglePage,
  onToggleSelectAll,
  onOpenPage,
  onUseEdition,
  onKeepAllEditions,
  onRetry,
  onDiscard,
  onDelete,
  onAdd,
  onResume,
  onReopenEditions,
  onSetCardValidity,
  onSetEditionValidity,
  picked,
  onPick,
}: {
  r: ReturnForm;
  index: number;
  retrying: string | null;
  jumpSignal: { returnId: string; formId: string; n: number } | null;
  onTogglePage: (returnId: string, formId: string, n: number, next: boolean) => void;
  onToggleSelectAll: (returnId: string, formId: string) => void;
  onOpenPage: (formId: string, index: number, editionId?: string) => void;
  onUseEdition: (formId: string, editionId: string) => void;
  onKeepAllEditions: (formId: string) => void;
  onRetry: (formId: string) => void;
  onDiscard: (formId: string, name: string) => void;
  onDelete: (formId: string) => void;
  onAdd: (fileName: string, validFrom: string, validTo: string, text?: string) => void;
  onResume: (formId: string) => void;
  onReopenEditions: (formId: string) => void;
  onSetCardValidity: (formId: string, patch: ValidityPatch) => void;
  onSetEditionValidity: (formId: string, editionId: string, patch: ValidityPatch) => void;
  picked: boolean;
  onPick: () => void;
}) {
  const multi = r.forms.length > 1;
  // A whole return with no form at all can be ticked for bulk discard; its one
  // not-found block carries the checkbox.
  const selectable = r.forms.every((f) => f.status === "not-found");
  // Count only real forms toward the cap — a lone not-found placeholder doesn't.
  const canAdd = r.forms.filter((f) => f.status !== "not-found").length < MAX_FORMS_PER_RETURN;
  const cards = r.forms.filter((f) => f.card && f.included !== false);
  const totalPages = cards.reduce((n, f) => n + f.card!.pages.length, 0);
  const selectedPages = cards.reduce((n, f) => n + selectedOf(f.card!), 0);
  const toReview = r.forms.filter((f) => f.status === "editions" || f.status === "not-found").length;

  // A handful of forms stack fine; past that they don't, so the card pages through
  // them one at a time with forward/backward arrows (the "many forms" case).
  const paged = r.forms.length > 6;
  const [formIdx, setFormIdx] = React.useState(0);
  const idx = Math.min(formIdx, r.forms.length - 1);

  // Jump-to-review landed on this card: page the flagged form into view (when the
  // card is paged it may be on another page and so not in the DOM), then scroll to
  // and focus it once it has rendered.
  React.useEffect(() => {
    if (!jumpSignal) return;
    const target = r.forms.findIndex((f) => f.id === jumpSignal.formId);
    if (target >= 0 && paged) setFormIdx(target);
    const t = setTimeout(() => {
      const el = document.getElementById(`form-${r.id}-${jumpSignal.formId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      (el as HTMLElement | null)?.focus?.({ preventScroll: true });
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpSignal?.n]);
  const shown = paged ? [{ f: r.forms[idx], i: idx }] : r.forms.map((f, i) => ({ f, i }));
  const current = r.forms[idx];
  const currentLabel = current?.role ?? current?.card?.code ?? current?.editions?.[0]?.code ?? "";

  return (
    <section
      id={`return-${r.id}`}
      style={{ ["--index" as string]: index }}
      className="rise scroll-mt-24 overflow-hidden rounded-xl border border-border bg-card"
    >
      {/* A return with several forms gets a header that names it and sums its pages;
         a single-form return needs none — its one block below says it all. */}
      {multi && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h3 className="text-base font-semibold text-foreground">{r.name}</h3>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
              data-numeric
            >
              <Layers className="size-3.5" aria-hidden /> {r.forms.length} forms
            </span>
            {toReview > 0 && (
              <Badge variant="attention">
                <TriangleAlert /> {countWord(toReview)} to review
              </Badge>
            )}
          </div>
          {cards.length > 0 && (
            <span className="text-sm text-muted-foreground" data-numeric aria-live="polite">
              {selectedPages} of {totalPages} pages selected
            </span>
          )}
        </div>
      )}

      {/* Many-forms case: step through the forms one at a time rather than stacking
         all of them, with the same forward/backward arrows used elsewhere. */}
      {paged && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
          <span className="text-sm text-muted-foreground" data-numeric aria-live="polite">
            Form {idx + 1} of {r.forms.length}
            {currentLabel ? ` · ${currentLabel}` : ""}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={idx === 0}
              onClick={() => setFormIdx(idx - 1)}
            >
              <ArrowLeft /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={idx >= r.forms.length - 1}
              onClick={() => setFormIdx(idx + 1)}
            >
              Next <ArrowRight />
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col divide-y divide-border">
        {shown.map(({ f, i }) => (
          <FormBlock
            key={f.id}
            returnId={r.id}
            name={r.name}
            f={f}
            multi={multi}
            defaultOpen={paged ? true : i === 0}
            retrying={retrying === `${r.id}:${f.id}`}
            onTogglePage={(n, next) => onTogglePage(r.id, f.id, n, next)}
            onToggleSelectAll={() => onToggleSelectAll(r.id, f.id)}
            onOpenPage={(index, editionId) => onOpenPage(f.id, index, editionId)}
            onUseEdition={(editionId) => onUseEdition(f.id, editionId)}
            onKeepAllEditions={() => onKeepAllEditions(f.id)}
            onRetry={() => onRetry(f.id)}
            onDiscard={() => onDiscard(f.id, formDisplayName(r, f))}
            onDelete={() => onDelete(f.id)}
            onAdd={onAdd}
            canAdd={canAdd}
            onResume={() => onResume(f.id)}
            onReopenEditions={() => onReopenEditions(f.id)}
            onSetCardValidity={(patch) => onSetCardValidity(f.id, patch)}
            onSetEditionValidity={(editionId, patch) => onSetEditionValidity(f.id, editionId, patch)}
            selectable={selectable}
            picked={picked}
            onPick={onPick}
          />
        ))}
      </div>
    </section>
  );
}

/* A form's label when a return holds several — the return name plus the form's
   code or role, so a dialog or toast about one form is unambiguous. */
function formDisplayName(r: ReturnForm, f: RetrievedForm): string {
  if (r.forms.length === 1) return r.name;
  const part = f.card?.code ?? f.editions?.[0]?.code ?? f.role ?? "this form";
  return `${r.name} — ${part}`;
}

/* The role a form plays in its return (Main form / Annex · …), shown as a kicker
   above the form title when a return holds more than one. */
function FormKicker({ role }: { role: string }) {
  return (
    <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
      {role}
    </span>
  );
}

/* ── One retrieved form within a return — routes to the right block by status ── */

function FormBlock({
  returnId,
  name,
  f,
  multi,
  defaultOpen,
  retrying,
  onTogglePage,
  onToggleSelectAll,
  onOpenPage,
  onUseEdition,
  onKeepAllEditions,
  onRetry,
  onDiscard,
  onDelete,
  onAdd,
  canAdd,
  onResume,
  onReopenEditions,
  onSetCardValidity,
  onSetEditionValidity,
  selectable,
  picked,
  onPick,
}: {
  returnId: string;
  name: string;
  f: RetrievedForm;
  multi: boolean;
  defaultOpen: boolean;
  retrying: boolean;
  onTogglePage: (n: number, next: boolean) => void;
  onToggleSelectAll: () => void;
  onOpenPage: (index: number, editionId?: string) => void;
  onUseEdition: (editionId: string) => void;
  onKeepAllEditions: () => void;
  onRetry: () => void;
  onDiscard: () => void;
  onDelete: () => void;
  onAdd: (fileName: string, validFrom: string, validTo: string, text?: string) => void;
  canAdd: boolean;
  onResume: () => void;
  onReopenEditions: () => void;
  onSetCardValidity: (patch: ValidityPatch) => void;
  onSetEditionValidity: (editionId: string, patch: ValidityPatch) => void;
  selectable: boolean;
  picked: boolean;
  onPick: () => void;
}) {
  const id = `form-${returnId}-${f.id}`;

  if (f.status === "ready" && f.card) {
    return (
      <ReadyFormBlock
        id={id}
        name={name}
        f={f}
        card={f.card}
        multi={multi}
        defaultOpen={defaultOpen}
        onTogglePage={onTogglePage}
        onToggleSelectAll={onToggleSelectAll}
        onOpenPage={(i) => onOpenPage(i)}
        onReopenEditions={onReopenEditions}
        onDelete={onDelete}
        onAdd={onAdd}
        canAdd={canAdd}
        onSetValidity={onSetCardValidity}
      />
    );
  }

  if (f.status === "ready" && !f.card) {
    return <SkippedFormBlock id={id} name={name} f={f} multi={multi} onResume={onResume} />;
  }

  if (f.status === "editions" && f.editions) {
    return (
      <EditionsFormBlock
        id={id}
        name={name}
        f={f}
        editions={f.editions}
        multi={multi}
        onOpenPage={(editionId, i) => onOpenPage(i, editionId)}
        onUseEdition={onUseEdition}
        onKeepAllEditions={onKeepAllEditions}
        onDelete={onDelete}
        onAdd={onAdd}
        canAdd={canAdd}
        onSetValidity={onSetEditionValidity}
      />
    );
  }

  if (f.status === "not-found" && f.notFound) {
    return (
      <NotFoundFormBlock
        id={id}
        name={name}
        f={f}
        message={f.notFound.message}
        multi={multi}
        retrying={retrying}
        onRetry={onRetry}
        onDiscard={onDiscard}
        onAdd={onAdd}
        selectable={selectable}
        picked={picked}
        onPick={onPick}
      />
    );
  }

  return null;
}

/* ── Ready: a form with pages to curate (collapsible) ──────────────────────── */

function ReadyFormBlock({
  id,
  name,
  f,
  card,
  multi,
  defaultOpen,
  onTogglePage,
  onToggleSelectAll,
  onOpenPage,
  onReopenEditions,
  onDelete,
  onAdd,
  canAdd,
  onSetValidity,
}: {
  id: string;
  name: string;
  f: RetrievedForm;
  card: FormCard;
  multi: boolean;
  defaultOpen: boolean;
  onTogglePage: (n: number, next: boolean) => void;
  onToggleSelectAll: () => void;
  onOpenPage: (index: number) => void;
  onReopenEditions: () => void;
  onDelete: () => void;
  onAdd: (fileName: string, validFrom: string, validTo: string, text?: string) => void;
  canAdd: boolean;
  onSetValidity: (patch: ValidityPatch) => void;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const selected = selectedOf(card);
  const allSel = card.pages.every((p) => p.selected);
  const someSel = card.pages.some((p) => p.selected);
  const headState: boolean | "indeterminate" = allSel ? true : someSel ? "indeterminate" : false;
  const ariaName = multi ? card.title : name;

  // A form with many pages shows six at a time; the forward/backward arrows step
  // through the rest, rather than a very long grid.
  const perView = 6;
  const total = card.pages.length;
  const [win, setWin] = React.useState(0);
  const lastWin = Math.max(0, Math.ceil(total / perView) - 1);
  const winSafe = Math.min(win, lastWin);
  const start = winSafe * perView;
  const shownPages = card.pages.slice(start, start + perView);
  const hasPaging = total > perView;

  return (
    <Collapsible open={open} onOpenChange={setOpen} id={id} className="scroll-mt-24">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5">
        <div className="flex min-w-0 items-start gap-3">
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="mt-0.5 size-6 shrink-0 text-muted-foreground hover:text-foreground"
              aria-label={open ? `Collapse ${ariaName}` : `Expand ${ariaName}`}
            >
              <ChevronDown className={`size-4 transition-transform ${open ? "" : "-rotate-90"}`} />
            </Button>
          </CollapsibleTrigger>
          <Checkbox
            checked={headState}
            onCheckedChange={onToggleSelectAll}
            aria-label={`Select every page of ${ariaName}`}
            className="mt-1"
          />
          <div className="flex min-w-0 flex-col gap-1">
            {multi ? (
              <>
                {f.role && <FormKicker role={f.role} />}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="truncate font-medium text-foreground">{card.title}</span>
                  <FileTypeBadge f={f} />
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="text-base font-semibold text-foreground">{name}</h3>
                  <FileTypeBadge f={f} />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span className="truncate">{card.title}</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-2">
            {f.editions && (
              <Button variant="ghost" size="sm" onClick={onReopenEditions}>
                <RotateCcw /> Change edition
              </Button>
            )}
            <FormDetails card={card} onSetValidity={onSetValidity} />
            <FormControls name={ariaName} onDelete={onDelete} onAdd={onAdd} canAdd={canAdd} />
          </div>
          <a
            href={card.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary underline underline-offset-2"
          >
            Open source <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>
      </div>

      <CollapsibleContent className="px-5 pb-5">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {shownPages.map((p, li) => (
            <PageTile
              key={p.n}
              name={ariaName}
              meta={card.meta}
              page={p}
              total={total}
              carryable
              onToggle={(next) => onTogglePage(p.n, next)}
              onOpen={() => onOpenPage(start + li)}
            />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground" data-numeric aria-live="polite">
            {selected} of {card.pages.length} pages selected
          </span>
          {hasPaging && (
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={winSafe === 0}
                onClick={() => setWin(winSafe - 1)}
                aria-label="Previous pages"
              >
                <ArrowLeft />
              </Button>
              <span className="text-sm text-muted-foreground" data-numeric aria-live="polite">
                Pages {start + 1}–{Math.min(start + perView, total)} of {total}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={winSafe >= lastWin}
                onClick={() => setWin(winSafe + 1)}
                aria-label="Next pages"
              >
                <ArrowRight />
              </Button>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/* ── Editions: choose one of several, and record why ───────────────────────── */

function EditionsFormBlock({
  id,
  name,
  f,
  editions,
  multi,
  onOpenPage,
  onUseEdition,
  onKeepAllEditions,
  onDelete,
  onAdd,
  canAdd,
  onSetValidity,
}: {
  id: string;
  name: string;
  f: RetrievedForm;
  editions: NonNullable<RetrievedForm["editions"]>;
  multi: boolean;
  onOpenPage: (editionId: string, index: number) => void;
  onUseEdition: (editionId: string) => void;
  onKeepAllEditions: () => void;
  onDelete: () => void;
  onAdd: (fileName: string, validFrom: string, validTo: string, text?: string) => void;
  canAdd: boolean;
  onSetValidity: (editionId: string, patch: ValidityPatch) => void;
}) {
  const label = multi ? f.role ?? name : name;
  return (
    <div
      id={id}
      tabIndex={-1}
      className="scroll-mt-24 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="text-base font-semibold text-foreground">{label}</h3>
          <Badge variant="attention">
            <TriangleAlert /> {countWord(editions.length)} editions found
          </Badge>
        </div>
        <FormControls name={label} onDelete={onDelete} onAdd={onAdd} canAdd={canAdd} />
      </div>

      <div className="flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-3 rounded-lg border border-attention-edge bg-attention-quiet px-4 py-3">
          <div className="flex items-start gap-2.5">
            <Fin state="needs-input" size={22} decorative className="mt-0.5 shrink-0 text-primary" />
            <p className="text-sm text-attention-foreground">
              I found {countWord(editions.length).toLowerCase()} editions of this form — the
              publisher&apos;s portal and its own guide don&apos;t match. Keep them all and annotate
              each on its own, or use just one and record why.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pl-[2.1rem]">
            <Button onClick={onKeepAllEditions}>
              <Layers />{" "}
              {editions.length === 2 ? "Keep both editions" : `Keep all ${editions.length} editions`}
            </Button>
            <span className="text-xs text-attention-foreground/80">
              each becomes its own form to select pages and annotate — or use just one below
            </span>
          </div>
        </div>

        {/* The editions sit side by side so the two can be compared directly. */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {editions.map((ed) => (
            <div key={ed.id} className="flex h-full flex-col gap-3 rounded-lg border border-border p-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-foreground">{ed.edition}</span>
                <span className="text-xs text-muted-foreground">{ed.subtitle}</span>
                <p className="mt-1 text-sm text-muted-foreground">{ed.description}</p>
              </div>

              {/* Each edition's validity — shown so the choice is clear, and
                  editable; required (and non-overlapping) before keeping them all. */}
              <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/30 p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <CalendarDays className="size-3.5" aria-hidden /> Validity
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`${ed.id}-from`} className="text-xs text-muted-foreground">
                      Start date <span className="text-risk-foreground">*</span>
                    </Label>
                    <Input
                      id={`${ed.id}-from`}
                      type="date"
                      value={ed.validFrom ?? ""}
                      className="h-8"
                      aria-invalid={!ed.validFrom}
                      onChange={(e) => onSetValidity(ed.id, { validFrom: e.target.value || undefined })}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`${ed.id}-to`} className="text-xs text-muted-foreground">
                      End date
                    </Label>
                    <Input
                      id={`${ed.id}-to`}
                      type="date"
                      value={ed.validTo ?? ""}
                      min={ed.validFrom || undefined}
                      className="h-8"
                      onChange={(e) => onSetValidity(ed.id, { validTo: e.target.value || undefined })}
                    />
                  </div>
                </div>
                {!ed.validFrom ? (
                  <p className="text-xs text-attention-foreground">
                    Required before keeping all editions.
                  </p>
                ) : ed.validTo ? (
                  <p className="text-xs text-muted-foreground">
                    Valid {fmtValidity(ed.validFrom)} – {fmtValidity(ed.validTo)}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    From {fmtValidity(ed.validFrom)} — still valid
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {ed.pages.map((p, i) => (
                  <PageTile
                    key={p.n}
                    name={label}
                    meta={ed.meta}
                    page={p}
                    total={ed.pages.length}
                    carryable={false}
                    onOpen={() => onOpenPage(ed.id, i)}
                  />
                ))}
              </div>

              <div className="mt-auto flex items-center justify-between gap-3 pt-1">
                <a
                  href={ed.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary underline underline-offset-2"
                >
                  Open source <ExternalLink className="size-3.5" aria-hidden />
                </a>
                <Button onClick={() => onUseEdition(ed.id)}>Use this edition</Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Not found: retry, attach, or continue without ─────────────────────────── */

function NotFoundFormBlock({
  id,
  name,
  f,
  message,
  multi,
  retrying,
  onRetry,
  onDiscard,
  onAdd,
  selectable,
  picked,
  onPick,
}: {
  id: string;
  name: string;
  f: RetrievedForm;
  message: string;
  multi: boolean;
  retrying: boolean;
  onRetry: () => void;
  onDiscard: () => void;
  onAdd: (fileName: string, validFrom: string, validTo: string, text?: string) => void;
  selectable: boolean;
  picked: boolean;
  onPick: () => void;
}) {
  const label = multi ? f.role ?? name : name;
  return (
    <div
      id={id}
      tabIndex={-1}
      data-picked={selectable && picked ? "" : undefined}
      className="scroll-mt-24 outline-none focus-visible:ring-2 focus-visible:ring-ring data-[picked]:bg-risk-quiet/40"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 p-5 pb-0">
        {selectable && (
          <Checkbox
            checked={picked}
            onCheckedChange={onPick}
            aria-label={`Select ${label} for discard`}
            className="mr-0.5"
          />
        )}
        <h3 className="text-base font-semibold text-foreground">{label}</h3>
        <Badge variant="risk">
          <TriangleAlert /> No form found
        </Badge>
      </div>
      <div className="flex flex-col items-center gap-4 p-8 text-center">
        <FinStatus
          variant="panel"
          state="error"
          size={48}
          title={`I couldn’t find a published form for ${label}.`}
          description={message}
        />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="outline" onClick={onRetry} disabled={retrying}>
            <RotateCcw className={retrying ? "animate-spin" : undefined} />
            {retrying ? "Retrying…" : "Retry retrieval"}
          </Button>
          <AttachButton name={label} onAdd={onAdd} />
          <Button variant="ghost" onClick={onDiscard}>
            Discard
          </Button>
        </div>
        <span className="text-xs text-muted-foreground">{ATTACH_HINT}</span>
      </div>
    </div>
  );
}

/* ── Skipped: carried forward with no form, with its reason and a way back ──── */

function SkippedFormBlock({
  id,
  name,
  f,
  multi,
  onResume,
}: {
  id: string;
  name: string;
  f: RetrievedForm;
  multi: boolean;
  onResume: () => void;
}) {
  const label = multi ? f.role ?? name : name;
  return (
    <div id={id} className="flex scroll-mt-24 flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <h3 className="text-base font-semibold text-foreground">{label}</h3>
        <Badge variant="neutral">No form carried</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        This return carries no form into the specs here. It can still be mapped by hand in the next
        step, or you can bring a form back below.
      </p>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Reason kept with the record
        </span>
        <p className="text-sm text-foreground">{f.noFormReason || "No reason given"}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onResume}>
          <RotateCcw /> Bring a form back
        </Button>
      </div>
    </div>
  );
}

/* ── A page thumbnail: renders the real page, is the open control + carry toggle */

function PageTile({
  name,
  meta,
  page,
  total,
  carryable,
  onToggle,
  onOpen,
}: {
  name: string;
  meta: FormMeta;
  page: FormPage;
  total: number;
  carryable: boolean;
  onToggle?: (next: boolean) => void;
  onOpen: () => void;
}) {
  const selected = page.selected;
  return (
    <div className="flex flex-col gap-2">
      <div
        className={[
          "group relative aspect-[3/4] overflow-hidden rounded-lg border bg-white transition-all",
          carryable && selected
            ? "border-primary ring-1 ring-primary/40"
            : "border-dashed border-input hover:border-muted-foreground/50",
        ].join(" ")}
      >
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Open page ${page.n} of ${name}`}
          className="absolute inset-0 cursor-zoom-in overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0">
            <PaperPage meta={meta} page={page} total={total} base={4.4} />
          </div>
        </button>

        {carryable && onToggle && (
          <span className="absolute left-2 top-2 z-10 grid size-7 place-items-center rounded-md bg-background/90 shadow-sm">
            <Checkbox
              checked={selected}
              onCheckedChange={(v) => onToggle(v === true)}
              aria-label={`Keep page ${page.n} of ${name}`}
              className="size-5"
            />
          </span>
        )}

        <span
          className="pointer-events-none absolute right-2 top-2 z-10 grid size-7 place-items-center rounded-md border border-border bg-background/90 text-muted-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
          aria-hidden
        >
          <Maximize2 className="size-3.5" />
        </span>
      </div>

      <div className="flex flex-col gap-0.5 px-0.5">
        <span className="text-xs">
          <span className="font-medium text-foreground" data-numeric>
            Page {page.n}
          </span>{" "}
          <span className="text-muted-foreground">· {page.kind}</span>
        </span>
        <span className="text-[11px] leading-snug text-muted-foreground">
          {carryable && !selected ? "Not kept" : page.label}
        </span>
      </div>
    </div>
  );
}

/* Scales a whole form page to fit the available area, so the entire page is
   visible at once (no scrolling) and as large as the space allows. The paper is
   laid out at its known-good proportions (34rem / 13px) and then transform-
   scaled to fit — so nothing re-wraps as it grows or shrinks. */
function FitPage({ meta, page, total }: { meta: FormMeta; page: FormPage; total: number }) {
  const REF_WIDTH = 544; // 34rem — the width the paper layout was tuned at
  const boxRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [fit, setFit] = React.useState({ scale: 1, w: REF_WIDTH, h: 0 });

  React.useLayoutEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!box || !content) return;
    const measure = () => {
      const availW = box.clientWidth;
      const availH = box.clientHeight;
      const natH = content.offsetHeight; // pre-transform height at the reference width
      if (!availW || !availH || !natH) return;
      const scale = Math.min(availW / REF_WIDTH, availH / natH);
      setFit({ scale, w: REF_WIDTH * scale, h: natH * scale });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(content);
    return () => ro.disconnect();
  }, [page, total]);

  return (
    <div ref={boxRef} className="flex h-full w-full items-center justify-center overflow-hidden">
      <div style={{ width: fit.w, height: fit.h }} className="relative">
        <div
          ref={contentRef}
          style={{ width: REF_WIDTH, transform: `scale(${fit.scale})`, transformOrigin: "top left" }}
          className="absolute left-0 top-0 rounded-md border border-border bg-white shadow-sm"
        >
          <PaperPage meta={meta} page={page} total={total} base={13} />
        </div>
      </div>
    </div>
  );
}

/* ── The full-page viewer (opens on click) ─────────────────────────────────── */

function PageViewer({
  name,
  docTitle,
  code,
  edition,
  validFrom,
  meta,
  pages,
  index,
  canCarry,
  onIndex,
  onToggleCarry,
  onClose,
}: {
  name: string;
  docTitle: string;
  code: string;
  edition: string;
  validFrom?: string;
  meta: FormMeta;
  pages: FormPage[];
  index: number;
  canCarry: boolean;
  onIndex: (i: number) => void;
  onToggleCarry: (n: number, next: boolean) => void;
  onClose: () => void;
}) {
  const page = pages[index];
  const atStart = index === 0;
  const atEnd = index === pages.length - 1;
  const panelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && index < pages.length - 1) onIndex(index + 1);
      else if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, pages.length, onIndex, onClose]);

  // Move focus into the panel on open, keep Tab inside it, and restore focus to
  // the control that opened it on close (WCAG 2.4.3 / 2.1.2; the viewer is a
  // hand-rolled dialog rather than a Radix one).
  React.useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusables = () =>
      panel
        ? Array.from(
            panel.querySelectorAll<HTMLElement>(
              'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null)
        : [];
    (focusables()[0] ?? panel)?.focus();
    function onTab(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const f = focusables();
      if (f.length === 0) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onTab);
    return () => {
      document.removeEventListener("keydown", onTab);
      opener?.focus?.();
    };
  }, []);

  if (!page) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${name} — page ${page.n}`}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-foreground/40 backdrop-blur-sm"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative z-10 flex h-full max-h-[96vh] w-full max-w-[94rem] overflow-hidden rounded-xl border border-border bg-background shadow-2xl outline-none"
      >
        {/* document — scaled to fit so the whole page is visible at once */}
        <div className="hidden flex-1 overflow-hidden bg-muted/40 p-6 md:block">
          <FitPage meta={meta} page={page} total={pages.length} />
        </div>

        {/* rail */}
        <aside className="flex w-full flex-col border-l border-border bg-background md:w-[21rem]">
          <div className="flex items-start justify-between gap-3 p-5">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-lg font-semibold text-foreground">{name}</h2>
              <span className="text-sm font-medium text-foreground">{docTitle}</span>
              <span className="text-sm text-muted-foreground">
                {code} · {edition}
                {validFrom ? ` · from ${fmtValidity(validFrom)}` : ""}
              </span>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
              <X />
            </Button>
          </div>

          <div className="flex flex-1 flex-col gap-5 overflow-auto px-5">
            {/* document on small screens */}
            <div className="rounded-md border border-border bg-white md:hidden">
              <PaperPage meta={meta} page={page} total={pages.length} base={10} />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-foreground" data-numeric>
                Page {page.n} of {pages.length} <span className="font-normal text-muted-foreground">· {page.kind}</span>
              </span>
              <span className="text-sm text-muted-foreground">{page.label}</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Agent&apos;s note
              </span>
              <p className="text-sm text-foreground">{page.agentNote}</p>
            </div>

            {canCarry ? (
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3">
                <Checkbox
                  checked={page.selected}
                  onCheckedChange={(v) => onToggleCarry(page.n, v === true)}
                  aria-label="Keep this page"
                />
                <span className="text-sm font-medium text-foreground">Keep this page</span>
              </label>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                Choose this edition to select its pages.
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-border p-5">
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" size="sm" disabled={atStart} onClick={() => onIndex(index - 1)}>
                <ArrowLeft /> Previous page
              </Button>
              <Button variant="outline" size="sm" disabled={atEnd} onClick={() => onIndex(index + 1)}>
                Next page <ArrowRight />
              </Button>
            </div>
            <span className="text-center text-xs text-muted-foreground">
              Use ← and → to move between pages.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ── The paper document renderer (thumbnail + viewer, one source of truth) ──── */

function PaperPage({
  meta,
  page,
  total,
  base,
}: {
  meta: FormMeta;
  page: FormPage;
  total: number;
  base: number;
}) {
  const doc = page.doc;
  const coverTag = doc.schema ? "Schema" : doc.deSections || doc.idFields ? "Formular" : "Formulaire";
  return (
    <div
      style={{ fontSize: `${base}px` }}
      className="flex w-full flex-col gap-[1em] bg-white px-[1.5em] py-[1.4em] font-sans text-[#1b1b1b]"
    >
      {/* header strip */}
      <div className="flex items-center justify-between text-[0.6em] font-semibold uppercase tracking-[0.12em] text-[#9a9a9a]">
        <span>{meta.authority}</span>
        <span data-numeric>
          {meta.formNo} · {page.n}/{total}
        </span>
      </div>

      {/* cover */}
      {doc.cover && (
        <div className="flex items-start justify-between gap-[1em] border-b border-[#e6e6e6] pb-[0.9em]">
          <div className="flex flex-col gap-[0.35em]">
            <span className="text-[1.3em] font-semibold leading-[1.1]">{meta.docTitle}</span>
            <span className="text-[0.62em] text-[#8a8a8a]">{meta.coverPublisher}</span>
          </div>
          <div className="flex shrink-0 flex-col items-center border border-[#1b1b1b] px-[0.9em] py-[0.45em] leading-none">
            <span className="text-[0.48em] uppercase tracking-[0.18em] text-[#8a8a8a]">{coverTag}</span>
            <span className="mt-[0.3em] text-[1.15em] font-bold" data-numeric>
              {meta.formNo}
            </span>
          </div>
        </div>
      )}

      {/* body */}
      {doc.schema ? (
        <SchemaView node={doc.schema} sub={doc.schemaSub} />
      ) : doc.records ? (
        <RecordsView groups={doc.records} note={doc.recordNote} />
      ) : doc.notes ? (
        <div className="flex flex-col gap-[0.8em]">
          <SectionBar>{doc.notes.heading}</SectionBar>
          {doc.notes.paragraphs.map((p, i) => (
            <p key={i} className="text-[0.66em] leading-[1.6] text-[#555]">
              {p}
            </p>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-[0.9em]">
          {doc.idFields && <IdFieldsView rows={doc.idFields} />}
          {doc.deSections && doc.deColumns && <DeColumnsHeader cols={doc.deColumns} />}
          {doc.deSections?.map((s) => (
            <DeSectionView key={s.letter ?? s.heading} section={s} />
          ))}
          {doc.sections?.map((s) => <SectionView key={s.heading} section={s} />)}
          {doc.table && <LineTableView table={doc.table} />}
          {doc.signature && <SignatureView label={doc.signature} />}
        </div>
      )}

      {/* footer */}
      <div className="mt-[0.3em] flex items-center justify-between border-t border-[#e6e6e6] pt-[0.6em] text-[0.56em] text-[#9a9a9a]">
        <span>{meta.docTitle}</span>
        <span data-numeric>{meta.footerEdition}</span>
      </div>
    </div>
  );
}

function SectionBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-[#f1f1ef] px-[0.7em] py-[0.4em] text-[0.6em] font-semibold uppercase tracking-[0.06em] text-[#3a3a3a]">
      {children}
    </div>
  );
}

/* The body of a parsed upload: each group as a labelled block of key → value rows,
   shown verbatim. A Kennziffer row carries its code as a small chip, so it reads
   the same as the box it maps to in Step 4. */
function RecordsView({ groups, note }: { groups: RecordGroup[]; note?: string }) {
  return (
    <div className="flex flex-col gap-[0.9em]">
      {note && <p className="text-[0.56em] italic text-[#9a9a9a]">{note}</p>}
      {groups.map((g, gi) => (
        <div key={`${g.heading}-${gi}`} className="flex flex-col gap-[0.3em]">
          <SectionBar>{g.heading}</SectionBar>
          <div className="flex flex-col">
            {g.rows.map((r, i) => (
              <div
                key={`${r.label}-${i}`}
                className="flex items-baseline justify-between gap-[0.8em] border-b border-[#f0f0f0] py-[0.28em] last:border-b-0"
              >
                <span className="flex items-center gap-[0.4em] text-[0.6em] leading-[1.25] text-[#444]">
                  {r.kz && (
                    <span
                      className="grid h-[1.4em] min-w-[2em] shrink-0 place-items-center rounded-[0.15em] bg-[#1b1b1b] px-[0.3em] text-[0.56em] font-bold text-white"
                      data-numeric
                    >
                      {r.kz}
                    </span>
                  )}
                  <span>{r.label}</span>
                </span>
                <span className="shrink-0 text-[0.62em] font-semibold text-[#1b1b1b]" data-numeric>
                  {r.value || "—"}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function SectionView({ section }: { section: DocSection }) {
  const isId = section.rows.every((r) => !r.grid);
  return (
    <div className="flex flex-col gap-[0.4em]">
      <SectionBar>{section.heading}</SectionBar>
      {isId ? (
        <div className="grid grid-cols-2 gap-[0.6em] pt-[0.2em]">
          {section.rows.map((r) => (
            <div
              key={r.label}
              className={["flex flex-col gap-[0.25em]", r.label === "Adresse" ? "col-span-2" : ""].join(" ")}
            >
              <span className="text-[0.56em] text-[#777]">{r.label}</span>
              <span className="h-[1.5em] rounded-[0.15em] border border-[#dadada] bg-[#fbfbfb]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col">
          {section.rows.map((r) => (
            <div key={r.grid ?? r.label} className="flex items-center gap-[0.6em] py-[0.22em]">
              <span className="flex-1 text-[0.6em] leading-[1.25] text-[#444]">{r.label}</span>
              <span
                className="grid h-[1.5em] w-[2em] shrink-0 place-items-center rounded-[0.15em] bg-[#1b1b1b] text-[0.56em] font-bold text-white"
                data-numeric
              >
                {r.grid}
              </span>
              <AmountCells />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AmountCells() {
  return (
    <span className="flex shrink-0 items-stretch gap-[0.12em]" aria-hidden>
      {Array.from({ length: 9 }).map((_, i) => (
        <span key={i} className="h-[1.5em] w-[0.72em] rounded-[0.08em] border border-[#d8d8d8] bg-white" />
      ))}
      <span className="px-[0.1em] text-[0.7em] font-semibold text-[#999]">,</span>
      {Array.from({ length: 2 }).map((_, i) => (
        <span key={i} className="h-[1.5em] w-[0.72em] rounded-[0.08em] border border-[#d8d8d8] bg-white" />
      ))}
    </span>
  );
}

function LineTableView({ table }: { table: { heading: string; columns: string[]; count: number } }) {
  return (
    <div className="flex flex-col gap-[0.35em]">
      <SectionBar>{table.heading}</SectionBar>
      <div className="flex items-center gap-[0.5em] px-[0.3em] text-[0.5em] font-semibold uppercase tracking-[0.05em] text-[#9a9a9a]">
        {table.columns.map((c, i) => (
          <span key={c} className={i === 0 ? "w-[1.6em]" : "flex-1"}>
            {c}
          </span>
        ))}
      </div>
      <div className="flex flex-col">
        {Array.from({ length: table.count }).map((_, i) => (
          <div key={i} className="flex items-center gap-[0.5em] border-b border-[#eee] py-[0.18em] px-[0.3em]">
            <span className="w-[1.6em] text-[0.52em] text-[#b0b0b0]" data-numeric>
              {i + 1}
            </span>
            {table.columns.slice(1).map((c) => (
              <span key={c} className="h-[0.95em] flex-1 rounded-[0.1em] bg-[#f4f4f4]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function SignatureView({ label }: { label: string }) {
  return (
    <div className="mt-[0.2em] flex items-end justify-between gap-[1em]">
      <span className="text-[0.6em] text-[#555]">{label}</span>
      <span className="h-[1.8em] w-[10em] rounded-[0.15em] border border-[#dadada] bg-[#fbfbfb]" />
    </div>
  );
}

/* ── German form rendering (identification block + Kennziffer sections) ─────── */

function KzChip({ n }: { n: string }) {
  return (
    <span
      className="grid h-[1.5em] min-w-[2em] shrink-0 place-items-center rounded-[0.15em] bg-[#1b1b1b] px-[0.3em] text-[0.56em] font-bold text-white"
      data-numeric
    >
      {n}
    </span>
  );
}

function IdFieldsView({ rows }: { rows: { label: string; grid?: string }[] }) {
  return (
    <div className="flex flex-col gap-[0.4em]">
      <SectionBar>Angaben zum Unternehmer</SectionBar>
      <div className="flex flex-col gap-[0.45em] pt-[0.1em]">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-[0.2em]">
            <span className="flex items-center gap-[0.35em] text-[0.56em] text-[#777]">
              {r.grid && <KzChip n={r.grid} />}
              {r.label}
            </span>
            <span className="h-[1.5em] rounded-[0.15em] border border-[#dadada] bg-[#fbfbfb]" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* The two right-hand amount columns ("Bemessungsgrundlage …" / "Steuer"). */
function DeColumnsHeader({ cols }: { cols: [string, string] }) {
  return (
    <div className="flex items-end gap-[0.5em] text-[0.5em] font-semibold uppercase tracking-[0.04em] text-[#9a9a9a]">
      <span className="flex-1" />
      <span className="w-[11.2em] shrink-0 text-right leading-[1.2]">{cols[0]}</span>
      <span className="w-[11.2em] shrink-0 text-right leading-[1.2]">{cols[1]}</span>
    </div>
  );
}

/* One amount column: a Kennziffer chip + the boxed digits, or an empty slot so
   the net and tax columns stay aligned when a row uses only one of them. */
function DeAmountCol({ kz, show }: { kz?: string; show: boolean }) {
  if (!show) return <span className="w-[11.2em] shrink-0" aria-hidden />;
  return (
    <span className="flex w-[11.2em] shrink-0 items-center justify-end gap-[0.3em]">
      {kz ? <KzChip n={kz} /> : <span className="w-[2em] shrink-0" />}
      <AmountCells />
    </span>
  );
}

function DeSectionView({ section }: { section: DeSection }) {
  return (
    <div className="flex flex-col gap-[0.35em]">
      <SectionBar>
        {section.letter ? `${section.letter} · ${section.heading}` : section.heading}
      </SectionBar>
      <div className="flex flex-col">
        {section.rows.map((r) => (
          <div key={r.label} className="flex items-center gap-[0.5em] py-[0.22em]">
            <span
              className={[
                "flex-1 text-[0.58em] leading-[1.25]",
                r.total ? "font-semibold text-[#1b1b1b]" : "text-[#444]",
              ].join(" ")}
            >
              {r.label}
            </span>
            {r.flag ? (
              <span className="flex w-[22.9em] shrink-0 items-center justify-end gap-[0.4em]">
                {r.netKz && <KzChip n={r.netKz} />}
                <span className="h-[1.5em] w-[1.5em] shrink-0 rounded-[0.1em] border border-[#bdbdbd] bg-white" />
                {r.hint && <span className="text-[0.5em] text-[#8a8a8a]">{r.hint}</span>}
              </span>
            ) : r.total && !r.netKz ? (
              <>
                <span className="w-[11.2em] shrink-0" aria-hidden />
                <DeAmountCol show kz={undefined} />
              </>
            ) : (
              <>
                <DeAmountCol show kz={r.netKz} />
                <DeAmountCol show={!!r.taxKz} kz={r.taxKz} />
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Schema (XSD) rendering — the Intrastat INSTAT/XML tree ─────────────────── */

function OccursBadge({ occurs }: { occurs?: string }) {
  if (!occurs) return null;
  const label =
    occurs === "required" ? "1" : occurs === "optional" ? "0 … 1" : occurs === "repeating" ? "0 … ∞" : occurs;
  const strong = occurs === "required";
  return (
    <span
      className={[
        "rounded-[0.2em] px-[0.3em] py-[0.05em] text-[0.46em] font-semibold uppercase tracking-[0.06em]",
        strong ? "bg-[#1b1b1b] text-white" : "bg-[#ededed] text-[#777]",
      ].join(" ")}
      data-numeric
    >
      {label}
    </span>
  );
}

function SchemaNodeView({ node }: { node: SchemaNode }) {
  return (
    <div className="flex flex-col gap-[0.18em]">
      <div className="flex flex-wrap items-baseline gap-x-[0.4em] gap-y-[0.1em]">
        <span
          className={[
            "font-mono text-[0.62em] font-semibold",
            node.attr ? "italic text-[#8a8a8a]" : "text-[#1b1b1b]",
          ].join(" ")}
        >
          {node.attr ? `@${node.name}` : node.name}
        </span>
        {node.type && <span className="text-[0.54em] text-[#8a8a8a]">{node.type}</span>}
        <OccursBadge occurs={node.occurs} />
      </div>
      {node.note && <p className="text-[0.52em] leading-[1.4] text-[#9a9a9a]">{node.note}</p>}
      {node.values && (
        <div className="flex flex-wrap gap-[0.25em]">
          {node.values.map((v) => (
            <span
              key={v}
              className="rounded-[0.2em] bg-[#f1f1ef] px-[0.35em] py-[0.08em] text-[0.5em] text-[#555]"
            >
              {v}
            </span>
          ))}
        </div>
      )}
      {node.children && (
        <div className="ml-[0.5em] mt-[0.1em] flex flex-col gap-[0.4em] border-l border-[#e6e6e6] pl-[0.7em]">
          {node.children.map((c) => (
            <SchemaNodeView key={(c.attr ? "@" : "") + c.name} node={c} />
          ))}
        </div>
      )}
    </div>
  );
}

function SchemaView({ node, sub }: { node: SchemaNode; sub?: string }) {
  return (
    <div className="flex flex-col gap-[0.6em]">
      {sub && (
        <div className="font-mono text-[0.54em] uppercase tracking-[0.08em] text-[#9a9a9a]">{sub}</div>
      )}
      <SchemaNodeView node={node} />
    </div>
  );
}

/* ── Use this edition — reason dialog ──────────────────────────────────────── */

function UseEditionDialog({
  state,
  forms,
  onClose,
  onConfirm,
}: {
  state: { returnId: string; formId: string; editionId: string } | null;
  forms: ReturnForm[];
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState("");
  React.useEffect(() => {
    if (state) setReason("");
  }, [state]);

  const edition =
    state &&
    forms
      .find((r) => r.id === state.returnId)
      ?.forms.find((f) => f.id === state.formId)
      ?.editions?.find((e) => e.id === state.editionId);
  const editionLabel = edition?.edition.replace(/^Edition /, "") ?? "";

  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <Fin state="needs-input" size={30} decorative className="shrink-0 text-primary" />
            <DialogTitle>Use the {editionLabel} edition</DialogTitle>
          </div>
          <DialogDescription>
            The other edition is set aside, not deleted. Your reason is kept for audit.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="edition-reason" className="sr-only">
            Reason
          </Label>
          <Textarea
            id="edition-reason"
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-32"
            placeholder="e.g. the 2026 edition adds code T, which the 2020 one predates"
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onConfirm(reason)}>Use this edition</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Discard this return type — reason dialog ──────────────────────────────── */

function DiscardFormDialog({
  state,
  onClose,
  onConfirm,
}: {
  state: { returnId: string; formId: string; name: string } | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState("");
  React.useEffect(() => {
    if (state) setReason("");
  }, [state]);

  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <Fin state="needs-input" size={30} decorative className="shrink-0 text-primary" />
            <DialogTitle>Discard {state?.name}?</DialogTitle>
          </div>
          <DialogDescription>
            No form came back for this return, so it won’t carry forward. Your reason is kept for the
            record, and you can re-add it on Return Types later.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="discard-reason" className="sr-only">
            Reason
          </Label>
          <Textarea
            id="discard-reason"
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-32"
            placeholder="e.g. no official form or schema is published, and the requirement isn’t in force yet"
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onConfirm(reason)}>Discard return type</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Buttons backed by a (prototype) file picker ───────────────────────────── */

/* A form's own controls: add another form to the return by uploading a PDF, or
   delete this one. "Add form" is capped per return type (canAdd). */
/* Pick a file, then set the period it's valid for before it's added. The file
   picker opens first; once a file is chosen a small dialog collects Valid from
   (required) and Valid to (optional) so every uploaded form carries its dates,
   the same as a retrieved one. The caller renders its own trigger via children. */
function UploadForm({
  name,
  onAdd,
  children,
}: {
  name: string;
  onAdd: (fileName: string, validFrom: string, validTo: string, text?: string) => void;
  children: (open: () => void) => React.ReactNode;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const [pending, setPending] = React.useState<string | null>(null);
  // The uploaded file's text, read for formats we can parse (XML / CSV / TXT); left
  // undefined for a binary format (PDF / XLS), which carries placeholder pages.
  const [pendingText, setPendingText] = React.useState<string | undefined>(undefined);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  function close() {
    setPending(null);
    setPendingText(undefined);
    setFrom("");
    setTo("");
  }
  const toBeforeFrom = !!to && !!from && to < from;
  function confirm() {
    if (!pending || !from || toBeforeFrom) return;
    onAdd(pending, from, to, pendingText);
    close();
  }

  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={ATTACH_ACCEPT}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setFrom("");
          setTo("");
          // Read the bytes now, while we have the File, so the dialog's "Add form"
          // can hand the parsed content straight to onAdd.
          const type = sourceTypeFromName(file.name);
          let txt: string | undefined;
          if (type === "XML" || type === "CSV" || type === "TXT") {
            try {
              txt = await file.text();
            } catch {
              txt = undefined;
            }
          }
          setPendingText(txt);
          setPending(file.name);
        }}
      />
      {children(() => ref.current?.click())}
      <Dialog open={pending !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add form to {name}</DialogTitle>
            <DialogDescription>
              Add another form for a different validity period. Start date is required; leave End
              date empty while it&apos;s still valid.
            </DialogDescription>
          </DialogHeader>
          <div className="flex min-w-0 flex-col gap-4 py-1">
            <div className="flex min-w-0 items-center gap-2.5 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
              <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 truncate font-medium text-foreground">{pending}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="add-valid-from">
                  Start date <span className="text-risk-foreground">*</span>
                </Label>
                <Input
                  id="add-valid-from"
                  type="date"
                  value={from}
                  className="w-full min-w-0"
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="add-valid-to">End date</Label>
                <Input
                  id="add-valid-to"
                  type="date"
                  value={to}
                  min={from || undefined}
                  className="w-full min-w-0"
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
            </div>
            {toBeforeFrom && (
              <p className="text-xs text-risk-foreground">End date can&apos;t be before start date.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button onClick={confirm} disabled={!from || toBeforeFrom}>
              Add form
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function FormControls({
  name,
  onDelete,
  onAdd,
  canAdd,
}: {
  name: string;
  onDelete: () => void;
  onAdd: (fileName: string, validFrom: string, validTo: string, text?: string) => void;
  canAdd: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <UploadForm name={name} onAdd={onAdd}>
        {(open) => {
          const addButton = (
            <Button variant="outline" size="sm" disabled={!canAdd} onClick={open}>
              <Plus /> Add form
            </Button>
          );
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                {canAdd ? addButton : <span tabIndex={0}>{addButton}</span>}
              </TooltipTrigger>
              <TooltipContent>
                {canAdd
                  ? "Add a form for another validity period"
                  : `Up to ${MAX_FORMS_PER_RETURN} forms per return type`}
              </TooltipContent>
            </Tooltip>
          );
        }}
      </UploadForm>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onDelete}
            aria-label="Delete form"
            className="text-risk-foreground hover:bg-risk-quiet hover:text-risk-foreground"
          >
            <Trash2 />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Delete form</TooltipContent>
      </Tooltip>
    </div>
  );
}

/* Attach a form to a return that came back empty. Adds the uploaded file as a real
   form (via onAdd → addForm), which replaces the not-found placeholder — so the
   attached file shows up in the card, rather than only firing a toast. */
function AttachButton({
  name,
  onAdd,
}: {
  name: string;
  onAdd: (fileName: string, validFrom: string, validTo: string, text?: string) => void;
}) {
  return (
    <UploadForm name={name} onAdd={onAdd}>
      {(open) => (
        <Button onClick={open}>
          <Paperclip /> Attach the form
        </Button>
      )}
    </UploadForm>
  );
}

/* One label→value row in the form-details card. */
function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 px-4 py-2.5">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="max-w-[60%] text-right text-sm font-medium text-balance text-foreground">
        {value}
      </dd>
    </div>
  );
}

/* The form's identity (code, document, edition, publisher) tucked behind a
   chevron: a small card with the document headlined and the rest as clean rows.
   The source link lives separately in the card's right-hand controls. */
function FormDetails({
  card,
  onSetValidity,
}: {
  card: FormCard;
  onSetValidity: (patch: ValidityPatch) => void;
}) {
  const uid = React.useId();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Validity and form details"
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
            card.validFrom
              ? "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
              : "border-attention-edge bg-attention-quiet text-attention-foreground hover:bg-attention-quiet/70"
          }`}
          data-numeric
        >
          <CalendarDays className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">
            {!card.validFrom
              ? "No start date set"
              : card.validTo
                ? `${fmtValidity(card.validFrom)} – ${fmtValidity(card.validTo)}`
                : `From ${fmtValidity(card.validFrom)} · still valid`}
          </span>
          <ChevronDown className="size-3.5 shrink-0 opacity-60" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[22rem] overflow-hidden p-0">
        <div className="flex items-start gap-3 border-b border-border px-4 py-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/50 text-muted-foreground">
            <FileText className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug text-foreground">{card.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground" data-numeric>
              {card.code}
            </p>
          </div>
        </div>
        <dl className="flex flex-col divide-y divide-border">
          <DetailRow label="Edition" value={card.edition} />
          <DetailRow label="Publisher" value={card.publisher} />
        </dl>
        {/* Validity — editable by the consultant; the source link is the evidence. */}
        <div className="flex flex-col gap-2.5 border-t border-border bg-muted/30 px-4 py-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <CalendarDays className="size-3.5" aria-hidden /> Validity
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-from`} className="text-xs text-muted-foreground">
                Start date <span className="text-risk-foreground">*</span>
              </Label>
              <Input
                id={`${uid}-from`}
                type="date"
                value={card.validFrom ?? ""}
                className="h-8"
                aria-invalid={!card.validFrom}
                onChange={(e) => onSetValidity({ validFrom: e.target.value || undefined })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-to`} className="text-xs text-muted-foreground">
                End date
              </Label>
              <Input
                id={`${uid}-to`}
                type="date"
                value={card.validTo ?? ""}
                min={card.validFrom || undefined}
                className="h-8"
                onChange={(e) => onSetValidity({ validTo: e.target.value || undefined })}
              />
            </div>
          </div>
          {!card.validFrom ? (
            <p className="text-xs text-attention-foreground">Set a start date for this edition.</p>
          ) : !card.validTo ? (
            <p className="text-xs text-muted-foreground">No end date — still valid.</p>
          ) : null}
          {card.sourceUrl ? (
            <a
              href={card.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1 text-xs font-medium text-primary underline underline-offset-2"
            >
              Source as evidence <ExternalLink className="size-3" aria-hidden />
            </a>
          ) : (
            <span className="text-xs text-muted-foreground">Uploaded form — no source link.</span>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
