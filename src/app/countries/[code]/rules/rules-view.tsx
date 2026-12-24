"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileSpreadsheet,
  Pencil,
  Copy,
  Trash2,
  Plus,
  Search,
  Download,
  Upload,
  Maximize2,
  Check,
  X,
  ArrowUpRight,
  MoreHorizontal,
  TriangleAlert,
  ListFilter,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/pager";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "@/components/ui/drawer";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { errorToast } from "@/components/error-toast";
import { AppSidebar } from "@/components/app-sidebar";
import { OnboardStepper } from "@/components/onboard-stepper";
import { PAGE_FRAME } from "@/lib/page-frame";
import {
  useReviewMode,
  useSkipIntro,
  useFromApprovals,
  ReadOnlyFieldset,
  ViewOnlyBanner,
  BackToApprovalsLink,
} from "@/components/read-only";
import { submitForApproval, EXPERT } from "@/lib/approvals";
import { StepReviewPanel } from "@/components/step-review-panel";
import { Fin } from "@/components/brand/fin";
import { FinStatus } from "@/components/brand/fin-status";
import { AgentWorking, type WorkPhase } from "@/components/agent-working";
import {
  ConfidenceBadge,
  ConfidenceFilterHeader,
  matchesConfidence,
  tallyConfidence,
  type Scored,
  type Confidence,
} from "@/components/confidence";
import {
  ColumnFilterHeader,
  columnFacets,
  matchesColumnFilters,
} from "@/components/column-filter";
import { useWizardData, applyOverlay } from "@/lib/wizard-data";
import { EmptyState } from "@/components/states/empty-state";
import {
  type AnnotatedForm,
  type AnnForm,
  type AnnPage,
  type Row,
  type Cluster,
  type Status,
} from "./annotated-form-data";
import { buildAnnotatedForms, FORM_SOURCE } from "./build-annotated";
import type { SchemaNode } from "../forms/forms-data";
import { BOX_COLUMNS, FIELD_MAP_BY_RETURN } from "./field-map-data";
import {
  LIST_COLUMNS_COLUMNS,
  LIST_COLUMNS_ROWS,
  DROPDOWN_COLUMNS,
  DROPDOWN_ROWS,
} from "./tables-data";
import { MandatoryFieldsCard } from "./mandatory-fields-card";

type Country = { code: string; name: string };

/* The return types this step covers, in the order the dropdown lists them. The
   Annual VAT Return carries the fully annotated facsimile; every return type
   carries its own real box-mapping data below. */
const RETURN_TYPES = [
  "Annual VAT Return",
  "VAT Return",
  "VIES Return",
  "VAT Advanced Payment",
  "Intrastat Dispatches",
  "Intrastat Arrivals",
] as const;

/* Columns that come straight from the database and must not be shown here —
   internal identifiers (id, *_id) and audit timestamps (created_at, updated_at).
   Business dates like start_date / end_date are kept. Applied to every box-mapping
   tab; rows are positional, so we filter cells by the same kept indices. */
const isConfidentialColumn = (key: string) =>
  key === "id" || key.endsWith("_id") || key === "created_at" || key === "updated_at";

/* Columns the page's own filters already fix: the country (one country per page)
   and the selected return type (the return-type dropdown above the table). Showing
   them as columns just repeats the filter on every row, so the list-style tabs drop
   them. */
const isFilterColumn = (key: string) => key === "country" || key === "return_type";

/* The indices of the columns to keep, so a positional row can be filtered in step
   with its column list. `dropFilterCols` also drops the columns the page filters
   already fix (country, return_type) — used by the list-style tabs. */
const keptColumnIdx = (keys: string[], dropFilterCols = false): number[] =>
  keys
    .map((_, i) => i)
    .filter((i) => !isConfidentialColumn(keys[i]) && !(dropFilterCols && isFilterColumn(keys[i])));

/* Free-text search is scoped per tab to where prose actually lives — the names and
   description columns — not every cell. The low-cardinality columns are reached
   through their header filters instead. List Columns adds the column-name field on
   top of the box name + descriptions. (Zainab, point 8.) */
const SEARCH_KEYS: Partial<Record<TabKey, Set<string>>> = {
  "field-map": new Set([
    "box_name",
    "display_name",
    "return_box_description",
    "return_box_description_local_language",
  ]),
  "list-columns": new Set([
    "return_box_name",
    "return_box_column_name",
    "return_box_column_key",
    "return_box_column_description",
    "return_box_column_description_local_language",
  ]),
};

/* The agent annotating the form as the step opens — the same shared AgentWorking
   view as Steps 1 and 2 (Fin cycles thinking → working → done, a progress bar
   fills, each subtask carries its own state), with this step's own copy. */
const RULES_PHASES: WorkPhase[] = [
  { state: "thinking", label: "Reading each form page by page…", to: 40 },
  { state: "working", label: "Mapping numbered boxes to the field map…", to: 85 },
  { state: "done", label: "Done — ready for your review.", to: 100 },
];
const RULES_SUBTASKS = ["Form boxes", "Field-map matches"];

type TabKey = "field-map" | "list-columns" | "dropdown";

/* The box-mapping tabs by their display name — used in the Upload dialog's copy. */
const TAB_LABELS: Record<TabKey, string> = {
  "field-map": "Field map",
  "list-columns": "List Columns",
  dropdown: "Dropdown Options",
};

/* The box map carries an is_required flag as a column of the field map (not a tab
   of its own). Until Zainab supplies the real required-field workbook it's a
   stand-in, derived from the box name — net boxes aren't required, the rest are. */
const placeholderRequired = (boxName: string) => (boxName.trim().endsWith("_net") ? "No" : "Yes");

/* A box the expert added by hand on a form page (via "Add a box on this page"). */
/* A box region on the form, as a rectangle in percent of the page (0–100 on each
   axis): (x1,y1) is one corner, (x2,y2) the opposite one — like a crop. */
type BoxRect = { x1: number; y1: number; x2: number; y2: number };
type AddedBox = { name: string; description: string; pos?: BoxRect };

const clampPct = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/* Order the corners so x1/y1 is top-left and x2/y2 bottom-right, whichever way
   the rectangle was dragged. */
const normRect = (r: BoxRect): BoxRect => ({
  x1: Math.min(r.x1, r.x2),
  y1: Math.min(r.y1, r.y2),
  x2: Math.max(r.x1, r.x2),
  y2: Math.max(r.y1, r.y2),
});

/* A centred starting rectangle shown when a page is first chosen — drag over the
   form to redraw it, or nudge an edge with the coordinate inputs. */
const DEFAULT_RECT: BoxRect = { x1: 35, y1: 45, x2: 65, y2: 55 };

/* Fin marks every toast — the agent's voice on a status message (same pattern as
   the earlier steps), so an alert never reads as a bare system notice. */
const finDone = <Fin state="done" size={18} decorative className="text-settled" />;
const finWorking = <Fin state="working" size={18} decorative className="text-primary" />;

/* Field-map columns that hold a 0/1 boolean — the bulk editor shows these as a
   Yes/No toggle (like the is_active cell), rather than a free-text box. Other
   kinds are read from the key/data: *_date → date, all-numeric → number, else
   text. The `is_*` columns are caught by prefix; these are the rest. */
const BOOLEAN_BOX_KEYS = new Set([
  "is_active", "is_calculated", "is_list", "is_rounded", "is_condition_checked",
  "is_non_numerical", "is_editable", "is_mask", "is_required",
  "convert_to_positive", "accepts_values_from_list", "client_can_set_default_value",
  "mandatory_for_txt_xml", "trigger_numerical_calculation",
  // List Columns booleans that don't carry an is_ name.
  "hide_in_excel", "zero_check_required", "is_numeric",
]);

/* Columns whose value comes from a FIXED list, not free text or a flag — shown as
   a dropdown of exactly those options, so a value its type doesn't allow can't be
   entered. These take priority over every other kind (a 1-of-14 rounding method is
   not a checkbox just because a return happens to use only value "1"). The option
   spellings match the source data so existing values stay selected. */
const ENUM_BOX_COLUMNS: Record<string, string[]> = {
  // Rounding method is a 1..14 code, never a tick box.
  rounding_method: Array.from({ length: 14 }, (_, i) => String(i + 1)),
  field_type: ["Text Field", "Drop Down", "Checkbox"],
  return_submission_type: ["Regular", "Amendment", "Supplementary"],
};

/* ── Status → pill classes (mapped = green, look = amber, nomatch = red) ─────── */

function pillClasses(s: Status) {
  return s === "mapped"
    ? "bg-settled text-white"
    : s === "look"
      ? "bg-attention text-white"
      : "bg-risk text-white";
}

/* A non-colour cue for each match state, so the annotation never relies on colour
   alone (WCAG 1.4.1): a leading glyph plus a screen-reader label. */
const STATUS_CUE: Record<Status, { glyph: string; label: string }> = {
  mapped: { glyph: "✓", label: "Mapped" },
  look: { glyph: "!", label: "Needs a look" },
  nomatch: { glyph: "✕", label: "Not matched" },
};
function boxBorder(s: Status) {
  return s === "mapped"
    ? "border-settled/60"
    : s === "look"
      ? "border-attention/60"
      : "border-risk/60";
}

/* How sure Fin is it mapped a return box, read from the box's own mapping cells —
   never an invented number. A calculated box with no formula can't yet compute, so
   it reads low; a box with no description reads medium (worth confirming what it
   reports); a box whose mapping fields are filled reads high. */
function fieldMapConfidence(row: string[]): Scored {
  const val = (key: string) => {
    const i = BOX_COLUMNS.findIndex((c) => c.key === key);
    return i >= 0 ? (row[i] ?? "").trim() : "";
  };
  const name = val("box_name") || "this box";
  // DEMO: a handful of boxes are pinned to Medium/Low so all three levels show
  // in the prototype (the real Germany data is otherwise almost all High).
  const seed = DEMO_SCORES[val("box_name")];
  if (seed) return { level: seed.level, reason: seed.reason };
  const calculated = val("is_calculated") === "1";
  const hasCalc = val("calculation") !== "";
  if (calculated && !hasCalc)
    return { level: "low", reason: `${name} is calculated but has no formula yet — it needs one to compute.` };
  const hasDesc = val("return_box_description") !== "" || val("return_box_description_local_language") !== "";
  if (!hasDesc)
    return { level: "medium", reason: `I mapped ${name} but carry no description for it — worth confirming what it reports.` };
  return {
    level: "high",
    reason: calculated
      ? `${name}'s description and calculation are both mapped from the source data.`
      : `${name}'s mapping is filled from the source data.`,
  };
}

/* The concrete signals behind a box's confidence, read from the same mapping cells
   as fieldMapConfidence — so the detail drawer explains the score honestly, never
   with an invented number. `good` = settled, `partial` = needs a look, `missing` =
   not set. */
type FmSignalState = "good" | "partial" | "missing";
type FmSignal = { label: string; detail: string; state: FmSignalState };

function fieldMapSignals(row: string[]): FmSignal[] {
  const val = (key: string) => {
    const i = BOX_COLUMNS.findIndex((c) => c.key === key);
    return i >= 0 ? (row[i] ?? "").trim() : "";
  };
  const calculated = val("is_calculated") === "1";
  const hasCalc = val("calculation") !== "";
  const desc = val("return_box_description") || val("return_box_description_local_language");

  const signals: FmSignal[] = [];

  // What the box reports — the description I carry for it.
  signals.push(
    desc
      ? { label: "Box description", detail: desc, state: "good" }
      : {
          label: "Box description",
          detail: "No description carried — worth confirming what it reports.",
          state: "missing",
        },
  );

  // Its formula — only meaningful for a calculated box.
  if (calculated)
    signals.push(
      hasCalc
        ? { label: "Calculation", detail: val("calculation"), state: "good" }
        : {
            label: "Calculation",
            detail: "Calculated box with no formula yet — it can't compute.",
            state: "missing",
          },
    );
  else signals.push({ label: "Calculation", detail: "Direct value — not a calculated box.", state: "good" });

  // DEMO: a pinned box leads with the signal behind its seeded score, so the
  // "How I scored this" drawer still reads honestly (the gap first, then what
  // IS mapped).
  const seeded = DEMO_SCORES[val("box_name")];
  if (seeded) signals.unshift(seeded.signal);

  return signals;
}

/* DEMO ONLY — a small, curated set of boxes shown at Medium/Low confidence so the
   prototype demonstrates all three levels. The authentic Germany box data is
   almost entirely complete, so every box would otherwise read High. Each seed
   carries the concrete signal behind its score; remove this map to fall back to
   the purely data-derived scoring above. Keyed by box_name. */
const DEMO_SCORES: Record<string, { level: Confidence; reason: string; signal: FmSignal }> = {
  // Medium — mapped, but something still needs confirming.
  box_500: {
    level: "medium",
    reason:
      "I mapped box_500, but the list of allowed entries it accepts isn’t loaded yet — worth confirming the options.",
    signal: {
      label: "Allowed values",
      detail: "Accepts values from a reference list that isn’t loaded in the prototype yet.",
      state: "partial",
    },
  },
  state_province_county: {
    level: "medium",
    reason:
      "state_province_county draws from a reference list that isn’t loaded yet — worth confirming the options it accepts.",
    signal: {
      label: "Allowed values",
      detail: "Accepts values from a reference list that isn’t loaded in the prototype yet.",
      state: "partial",
    },
  },
  box_35: {
    level: "medium",
    reason:
      "box_35 covers “other VAT rates” with no specific rate carried — worth confirming which rate applies before it’s filled.",
    signal: {
      label: "Tax rate",
      detail: "“Other VAT rates” line — the applicable rate isn’t fixed in the mapping.",
      state: "partial",
    },
  },
  box_36: {
    level: "medium",
    reason:
      "box_36 is the tax for “other VAT rates”, which depends on a rate that isn’t fixed yet — worth confirming before it’s filled.",
    signal: {
      label: "Tax rate",
      detail: "Tax for the “other VAT rates” line — the applicable rate isn’t fixed in the mapping.",
      state: "partial",
    },
  },
  // Low — needs a look before it can be filled.
  box_87: {
    level: "low",
    reason:
      "box_87 is a 0%-rate line I couldn’t tie to a source amount yet — it needs confirming before it can be filled.",
    signal: {
      label: "Source amount",
      detail: "No source amount mapped for this line yet — it can’t be computed.",
      state: "missing",
    },
  },
  box_80: {
    level: "low",
    reason:
      "box_80 maps to a special-scheme revenue line whose source I couldn’t confirm — it needs a look before it’s filled.",
    signal: {
      label: "Source",
      detail: "The special-scheme source for this line isn’t confirmed yet.",
      state: "missing",
    },
  },

  // Annual VAT Return — the return type the step opens on, so these show first.
  box_178_net: {
    level: "medium",
    reason:
      "box_178_net is a free-value supply line — the amount it should report isn’t fixed in the mapping yet, so it’s worth confirming.",
    signal: {
      label: "Reporting basis",
      detail: "Free-value supply line — the amount it should report isn’t fixed in the mapping yet.",
      state: "partial",
    },
  },
  box_179_net: {
    level: "medium",
    reason:
      "box_179_net is another free-value supply line whose reporting basis isn’t fixed yet — worth confirming before it’s filled.",
    signal: {
      label: "Reporting basis",
      detail: "Free-value supply line — the amount it should report isn’t fixed in the mapping yet.",
      state: "partial",
    },
  },
  box_275_net: {
    level: "medium",
    reason:
      "box_275_net maps a reduced-rate line — worth confirming it uses the right reduced rate before it’s filled.",
    signal: {
      label: "Tax rate",
      detail: "Reduced-rate line — confirm the applicable reduced rate.",
      state: "partial",
    },
  },
  box_195_net: {
    level: "low",
    reason:
      "box_195_net is a reduced-rate free-value line I couldn’t tie to a source amount — it needs a look before it’s filled.",
    signal: {
      label: "Source amount",
      detail: "No source amount mapped for this free-value line yet.",
      state: "missing",
    },
  },
  box_179_vat: {
    level: "low",
    reason:
      "box_179_vat’s tax computes from box_179_net, which still needs confirming — so it can’t be filled reliably yet.",
    signal: {
      label: "Depends on",
      detail: "Computes from box_179_net, which still needs confirming.",
      state: "missing",
    },
  },
};

/* ── The screen ────────────────────────────────────────────────────────────── */

export function RulesView({ country }: { country: Country }) {
  const review = useReviewMode();
  const fromApprovals = useFromApprovals();
  const [loading, setLoading] = React.useState(!useSkipIntro());
  // Cross-step overlay — return types added by hand on an earlier step join the
  // picker here (with no form / an empty field map to fill), and removed ones drop.
  const { overlay } = useWizardData(country.code);
  const returnTypes = React.useMemo(() => applyOverlay([...RETURN_TYPES], overlay), [overlay]);
  const [returnType, setReturnType] = React.useState<string>(RETURN_TYPES[0]);
  // Keep the open return type inside the carried-forward set: if Step 1 didn't
  // carry the current one (the default, or one later de-selected), fall back to
  // the first it did carry — so this step never opens on an unselected type.
  React.useEffect(() => {
    if (returnTypes.length && !returnTypes.includes(returnType)) {
      setReturnType(returnTypes[0]);
    }
  }, [returnTypes, returnType]);
  const [showBoxes, setShowBoxes] = React.useState(true);
  const [viewer, setViewer] = React.useState<number | null>(null); // open page index
  const [tab, setTab] = React.useState<TabKey>("field-map");

  // The field-map / tabs table edits, lifted here so the page viewer's "Add a
  // box on this page" writes to the same field map the table shows. Keyed by
  // `${tab}:${returnType}`.
  const [tableOverrides, setTableOverrides] = React.useState<Record<string, string[][]>>({});
  // Boxes the expert added on a given form page, by return type → page index.
  const [addedByPage, setAddedByPage] = React.useState<Record<string, Record<number, AddedBox[]>>>({});
  // The open "Add a box" dialog: the pre-selected page index, or null for none.
  const [addBox, setAddBox] = React.useState<{ page: number | null } | null>(null);
  // How many boxes in the current return's field map are missing a required field
  // (reported up by the box table). A box must carry every parameter the real data
  // always fills; while any is incomplete, Continue is blocked — the step can't be
  // sent for approval with a half-filled box. (Zainab: an error must stop progress.)
  const [incompleteCount, setIncompleteCount] = React.useState(0);
  // Bumped when Continue is blocked by an incomplete box — the box table watches
  // it to open its "which fields are missing" modal (it holds the per-box detail).
  const [revealIncomplete, setRevealIncomplete] = React.useState(0);
  const [approveOpen, setApproveOpen] = React.useState(false);
  // Every return type the expert has opened at least once. The step can't be sent
  // for approval until all are reviewed — editing each isn't required, but seeing
  // each one is, so nothing advances with unseen return types. Seeded as each type
  // is selected (including the one this step opens on).
  const [visited, setVisited] = React.useState<Set<string>>(new Set());
  // Blocks Continue until every return type has been opened; its modal lists the
  // ones still unreviewed and jumps to the first.
  const [reviewOpen, setReviewOpen] = React.useState(false);

  // Build the annotated forms at runtime so they reflect the expert's Step-3 forms
  // (kept editions, manually-added forms, page selections). Hydrated after mount so
  // the session draft is read client-side; server + first paint use the Germany
  // fallback, and the form area is gated behind the loading intro either way.
  const [annotatedForms, setAnnotatedForms] = React.useState<
    Record<string, AnnotatedForm | null>
  >({});
  React.useEffect(() => {
    setAnnotatedForms(buildAnnotatedForms(country.code));
  }, [country.code]);

  const form = annotatedForms[returnType] ?? null;

  // Mark the open return type reviewed — on mount and on every change, so visiting
  // a type (not just editing it) is what counts toward the review gate.
  React.useEffect(() => {
    if (returnType) setVisited((v) => (v.has(returnType) ? v : new Set(v).add(returnType)));
  }, [returnType]);
  // Return types not yet opened — Continue stays blocked while any remain.
  const unvisited = returnTypes.filter((rt) => !visited.has(rt));
  // Return types carrying unsaved edits — box-table overrides (keyed `${tab}:${rt}`)
  // or boxes added on a form page. The approval pop-up names these so the expert
  // confirms which return types the changes were made against.
  const editedReturnTypes = returnTypes.filter(
    (rt) =>
      Object.keys(tableOverrides).some((k) => k.endsWith(`:${rt}`)) ||
      Object.keys(addedByPage[rt] ?? {}).length > 0,
  );

  // Step 4 is an approvable screen: Continue asks Fin to confirm, then sends the
  // box mapping to the Tax Expert for review before advancing to Tax Rules
  // Generation. The step is read-only only when opened in review mode.
  const readOnly = review;

  function commitAddBox({
    name,
    description,
    page,
    pos,
  }: {
    name: string;
    description: string;
    page: number | null;
    pos: BoxRect | null;
  }) {
    const key = `field-map:${returnType}`;
    // Build over the same visible columns the field-map table shows — non-confidential
    // columns with iso_code swapped to the onboarded country, plus the trailing
    // is_required column — so added rows stay aligned with the displayed rows.
    const iso = country.code.toUpperCase();
    const keepIdx = keptColumnIdx(BOX_COLUMNS.map((c) => c.key));
    const nameI = BOX_COLUMNS.findIndex((c) => c.key === "box_name");
    const baseRows =
      tableOverrides[key] ??
      (FIELD_MAP_BY_RETURN[returnType] ?? []).map((r) => [
        ...keepIdx.map((i) => (BOX_COLUMNS[i].key === "iso_code" ? iso : r[i])),
        placeholderRequired(r[nameI] ?? ""),
      ]);
    // No two boxes may share a name — block a new box that collides with one.
    const nameCol = keepIdx.map((i) => BOX_COLUMNS[i].key).indexOf("box_name");
    if (nameCol >= 0 && baseRows.some((r) => (r[nameCol] ?? "").trim() === name.trim())) {
      toast.error(`A box named “${name}” already exists`, {
        description: "Give the new box a different name.",
        icon: <TriangleAlert className="size-[18px] text-risk" aria-hidden />,
      });
      return;
    }
    const row = [
      ...keepIdx
        .map((i) => BOX_COLUMNS[i])
        .map((c) =>
          c.key === "iso_code"
            ? iso
            : c.key === "box_name"
              ? name
              : c.key === "page_reference"
                ? page !== null && form ? form.pages[page].code : ""
                : c.key === "is_active"
                  ? "1"
                  : c.key === "return_type"
                    ? returnType
                    : c.key === "return_box_description"
                      ? description
                      : "",
        ),
      placeholderRequired(name),
    ];
    // Lead with the new box so a just-added row sits at the top of the field map.
    setTableOverrides((o) => ({ ...o, [key]: [row, ...baseRows] }));
    if (page !== null) {
      setAddedByPage((a) => {
        const forRt = { ...(a[returnType] ?? {}) };
        forRt[page] = [...(forRt[page] ?? []), { name, description, ...(pos ? { pos } : {}) }];
        return { ...a, [returnType]: forRt };
      });
    }
    setAddBox(null);
    if (tab !== "field-map") setTab("field-map");
    toast.success(`${name} added`, {
      description: "It joins the field map, unsaved until you save.",
      icon: finDone,
    });
  }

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

            <OnboardStepper current={3} code={country.code} review={review} />
          </div>
        </header>

        {/* Body */}
        <main className={`${PAGE_FRAME} flex-1 py-6`}>
          {loading ? (
            <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
              <AgentWorking
                title={`Annotating ${country.name}'s forms`}
                phases={RULES_PHASES}
                subtasks={RULES_SUBTASKS}
                onDone={() => setLoading(false)}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {!review && fromApprovals && <BackToApprovalsLink />}
              {review && <ViewOnlyBanner code={country.code} />}
              {review && (
                <StepReviewPanel
                  code={country.code}
                  step={4}
                  stepLabel="Form Annotations & Return Boxes"
                  country={country.name}
                />
              )}
              <ReadOnlyFieldset active={readOnly} mode="explore" className="flex flex-col gap-8">
              <div className="flex flex-col gap-1.5">
                <h2 className="text-xl font-semibold text-foreground">Form Annotations &amp; Return Boxes</h2>
                <p className="max-w-[65ch] text-sm text-muted-foreground">
                  Each return type&apos;s form, with every field mapped to its box on the return.
                </p>
              </div>

              {/* Return type picker — the active editing context. Made prominent so
                  it's always clear which return type every edit below applies to, and
                  it carries the review progress: all types must be opened before the
                  step can advance. */}
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-brand/35 bg-brand-quiet/40 p-4">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="return-type"
                    className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
                  >
                    Editing return type
                  </label>
                  <Select value={returnType} onValueChange={setReturnType}>
                    <SelectTrigger
                      id="return-type"
                      className="h-11 w-[20rem] border-brand bg-background"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {returnTypes.map((rt) => (
                        <SelectItem key={rt} value={rt}>
                          <span className="flex items-center gap-2">
                            {rt}
                            {visited.has(rt) && (
                              <Check className="size-3.5 text-settled" aria-label="reviewed" />
                            )}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col items-end gap-1 text-sm" data-numeric>
                  <span className="font-medium text-foreground">
                    {visited.size} of {returnTypes.length} return types reviewed
                  </span>
                  {unvisited.length > 0 ? (
                    <span className="text-xs text-muted-foreground">
                      Open each one before continuing
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-settled">
                      <Check className="size-3.5" aria-hidden /> All return types reviewed
                    </span>
                  )}
                </div>
              </div>

              {/* Annotated form card */}
              <FormCard
                key={returnType}
                returnType={returnType}
                form={form}
                showBoxes={showBoxes}
                onToggleBoxes={setShowBoxes}
                onOpen={(i) => setViewer(i)}
                addedByPage={addedByPage[returnType] ?? {}}
              />

              {/* Box mapping tabs + table */}
              <BoxMappingCard
                returnType={returnType}
                iso={country.code.toUpperCase()}
                tab={tab}
                onTab={setTab}
                overrides={tableOverrides}
                setOverrides={setTableOverrides}
                onAddBox={() => setAddBox({ page: null })}
                onIncomplete={setIncompleteCount}
                revealIncomplete={revealIncomplete}
              />

              {/* Mandatory fields — its own card, decoupled from the return-type
                  dropdown above (they're set once per return-type group). */}
              <MandatoryFieldsCard />
              </ReadOnlyFieldset>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
          {/* py-4 matches Step 1's bottom bar (and the sidebar's user footer),
              so every step's bottom bar sits on exactly the same line. */}
          <div className={`${PAGE_FRAME} flex items-center justify-between gap-4 py-4`}>
            <Button variant="ghost" asChild>
              <Link href={`/countries/${country.code}/forms`}>
                <ChevronLeft /> Back
              </Link>
            </Button>
            <ReadOnlyFieldset active={review} className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={() =>
                  toast.success("Changes saved", {
                    description: "Your box edits are kept, and restored if you return.",
                    icon: finDone,
                  })
                }
              >
                Save changes
              </Button>
              {/* An incomplete box blocks the step — the expert can't send a
                  half-filled mapping for approval. Trying to continue while any box
                  is incomplete pops an error toast (consistent with this step's other
                  validation), rather than an inline banner. */}
              <Button
                onClick={() => {
                  // An incomplete box opens the box table's "missing fields" modal
                  // (which names each box's gaps and jumps to them), rather than a
                  // bare toast that can't say which fields are missing or where.
                  if (incompleteCount > 0 && !review) {
                    setRevealIncomplete((n) => n + 1);
                    return;
                  }
                  // Every return type must be opened before the step advances — the
                  // modal lists the ones still unreviewed and jumps to the first.
                  if (unvisited.length > 0 && !review) {
                    setReviewOpen(true);
                    return;
                  }
                  setApproveOpen(true);
                }}
              >
                Continue <ArrowRight />
              </Button>

              <AlertDialog open={approveOpen} onOpenChange={setApproveOpen}>
                <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                  <AlertDialogHeader className="gap-3">
                    <div className="flex items-center gap-3">
                      <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
                      <AlertDialogTitle className="text-xl">
                        Send {country.name}&rsquo;s form annotations and return boxes for approval?
                      </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-[15px] leading-relaxed">
                      Sends this step&rsquo;s annotations and return boxes to your reviewer, then
                      continues to Tax Rules Generation.
                    </AlertDialogDescription>
                  </AlertDialogHeader>

                  {/* Name the return types the changes were made against, so the
                      expert confirms the scope before it's sent — the edits below
                      all applied to the type selected in the picker at the time. */}
                  <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm">
                    {editedReturnTypes.length > 0 ? (
                      <>
                        <p className="font-medium text-foreground">
                          Changes were made against {editedReturnTypes.length} of {returnTypes.length}{" "}
                          return {returnTypes.length === 1 ? "type" : "types"}:
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {editedReturnTypes.map((rt) => (
                            <Badge key={rt} variant="secondary">
                              {rt}
                            </Badge>
                          ))}
                        </div>
                        {returnTypes.length > editedReturnTypes.length && (
                          <p className="mt-3 text-xs text-muted-foreground">
                            The remaining {returnTypes.length - editedReturnTypes.length} were reviewed
                            with no edits.
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-muted-foreground">
                        No box edits were made — all {returnTypes.length} return types were reviewed.
                      </p>
                    )}
                  </div>
                  <AlertDialogFooter className="-mx-6 -mb-6 p-6">
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      asChild
                      onClick={() => {
                        // Record the submission so it reaches the Tax Expert queue
                        // and the consultant's progress tracker — the pop-up
                        // promised it's sent, so it must really be sent.
                        submitForApproval({
                          id: `${country.code}:step4`,
                          code: country.code,
                          country: country.name,
                          step: 4,
                          stepLabel: "Form Annotations & Return Boxes",
                          submittedBy: EXPERT,
                          summary: `Form annotations & return boxes for ${country.name}`,
                          viewHref: `/countries/${country.code}/rules?view`,
                          returnHref: `/countries/${country.code}/rules`,
                        });
                        toast.success("Sent for approval", {
                          description: `Form Annotations & Return Boxes · ${country.name}`,
                          icon: finDone,
                        });
                      }}
                    >
                      <Link href={`/countries/${country.code}/build`}>Confirm</Link>
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              {/* Review gate — every return type must be opened at least once before
                  the step can advance. Lists the ones still unreviewed and jumps to
                  the first; editing them isn't required, only seeing them. */}
              <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
                <DialogContent className="gap-6 p-7 sm:max-w-xl">
                  <DialogHeader className="gap-2">
                    <DialogTitle className="text-xl">Review every return type first</DialogTitle>
                    <DialogDescription className="text-[15px] leading-relaxed">
                      You&rsquo;ve reviewed {visited.size} of {returnTypes.length}. Open each
                      remaining return type at least once — you don&rsquo;t have to edit it —
                      before this step can go for approval.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="rounded-lg border border-risk-edge bg-risk-quiet p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-risk-foreground">
                      Not yet reviewed
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {unvisited.map((rt) => (
                        <Badge key={rt} variant="secondary" className="px-2.5 py-1 text-[13px]">
                          {rt}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="ghost">Cancel</Button>
                    </DialogClose>
                    <Button
                      onClick={() => {
                        const next = unvisited[0];
                        if (next) setReturnType(next);
                        setReviewOpen(false);
                      }}
                    >
                      Go to {unvisited[0] ?? "the next one"} <ArrowRight />
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </ReadOnlyFieldset>
          </div>
        </footer>
      </SidebarInset>

      {/* Annotated page viewer */}
      {form && viewer !== null && form.pages[viewer] && (
        <PageViewer
          form={form}
          index={viewer}
          showBoxes={showBoxes}
          onToggleBoxes={setShowBoxes}
          onIndex={(i) => setViewer(i)}
          onClose={() => setViewer(null)}
          added={addedByPage[returnType]?.[viewer] ?? []}
          onAddBox={() => setAddBox({ page: viewer })}
        />
      )}

      {/* Add a box — a field the agent missed */}
      <AddBoxDialog
        open={addBox !== null}
        pages={form?.pages ?? []}
        defaultPage={addBox?.page ?? null}
        onClose={() => setAddBox(null)}
        onAdd={commitAddBox}
      />

    </SidebarProvider>
  );
}

/* ── The annotated-form card (header + page thumbnails) ─────────────────────── */

const PAGES_PER_VIEW = 6;

/* A short period label for a form's validity — the start year, or "2025–2026" when
   it spans two years. null when the form carries no start date. Lets a tab show
   which period it annotates (e.g. a 2025 form next to a 2026 one). */
function periodChip(f: { validFrom?: string; validTo?: string }): string | null {
  if (!f.validFrom) return null;
  const startYear = f.validFrom.slice(0, 4);
  const endYear = f.validTo ? f.validTo.slice(0, 4) : null;
  return endYear && endYear !== startYear ? `${startYear}–${endYear}` : startYear;
}

function FormCard({
  returnType,
  form,
  showBoxes,
  onToggleBoxes,
  onOpen,
  addedByPage,
}: {
  returnType: string;
  form: AnnotatedForm | null;
  showBoxes: boolean;
  onToggleBoxes: (v: boolean) => void;
  onOpen: (i: number) => void;
  addedByPage: Record<number, AddedBox[]>;
}) {
  // A return type holds one or more forms (main + annexes, kept editions, added
  // uploads); each is its own tab with its own pages. Fall back to one implicit
  // group if an older shape has no `forms`.
  const groups: AnnForm[] = form
    ? form.forms.length
      ? form.forms
      : [{ id: "_all", title: form.docTitle, pages: form.pages }]
    : [];
  const multiForm = groups.length > 1;
  const [activeForm, setActiveForm] = React.useState(0);
  const af = Math.min(activeForm, Math.max(0, groups.length - 1));
  // The period of the form on screen — shown in the header so it's clear which
  // period's boxes these are, for a single form as well as the active tab.
  const activePeriod = groups[af] ? periodChip(groups[af]) : null;
  // The header title tracks the active form too (not just the return's first form),
  // so it never reads e.g. the 2025 file's name while the 2026 period is selected.
  const activeTitle = form
    ? multiForm && groups[af]
      ? (groups[af].role ?? groups[af].title)
      : form.docTitle
    : "No official PDF retrieved";

  // Which window of six pages (within the active form) is on screen. The card is
  // keyed on the return type by its parent, so this resets when the type changes.
  const [win, setWin] = React.useState(0);

  const activePages = groups[af]?.pages ?? [];
  // Offset of the active form's pages within the flat page list — the page viewer
  // and the added-boxes map are keyed by that flat index.
  const flatOffset = groups.slice(0, af).reduce((n, g) => n + g.pages.length, 0);
  const total = activePages.length;
  const lastWin = Math.max(0, Math.ceil(total / PAGES_PER_VIEW) - 1);
  const winSafe = Math.min(win, lastWin);
  const start = winSafe * PAGES_PER_VIEW;
  const shown = activePages.slice(start, start + PAGES_PER_VIEW);
  const hasPaging = total > PAGES_PER_VIEW;

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-semibold text-foreground">{returnType}</span>
          <span className="text-muted-foreground">{activeTitle}</span>
          {activePeriod && (
            <span className="text-muted-foreground" data-numeric>
              · valid {activePeriod}
            </span>
          )}
        </p>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <Switch checked={showBoxes} onCheckedChange={onToggleBoxes} aria-label="Show boxes" />
          Show boxes
        </label>
      </div>

      {form ? (
        <div className="flex flex-col gap-5 p-5">
          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => toast("Exporting annotated PDF…", { icon: finWorking })}
            >
              <FileText /> Export annotated PDF
            </Button>
          </div>

          {/* One tab per form — each its own pages to annotate. */}
          {multiForm && (
            <Tabs
              value={String(af)}
              onValueChange={(v) => {
                setActiveForm(Number(v));
                setWin(0);
              }}
            >
              <TabsList className="h-auto flex-wrap justify-start">
                {groups.map((g, i) => {
                  // An added form has no role and its title is the uploaded file
                  // name — use the return type as its name so the tab reads, e.g.
                  // "VAT Return · 2025" rather than the raw file name. The period
                  // chip is what tells two same-type forms apart.
                  const label = g.role ?? (g.addedManually ? returnType : g.title);
                  const period = periodChip(g);
                  return (
                    <TabsTrigger key={g.id} value={String(i)} className="gap-1.5">
                      {label}
                      {period && (
                        <Badge
                          variant="secondary"
                          className="h-4 rounded-full px-1.5 text-[10px] leading-none"
                          data-numeric
                        >
                          {period}
                        </Badge>
                      )}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>
          )}

          {/* Up to six pages in a row; arrows page through the rest. */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {shown.map((p, li) => (
              <PageThumb
                key={p.n}
                page={p}
                showBoxes={showBoxes}
                addedCount={addedByPage[flatOffset + start + li]?.length ?? 0}
                onOpen={() => onOpen(flatOffset + start + li)}
              />
            ))}
          </div>

          {hasPaging && (
            <div className="flex items-center justify-end gap-3">
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setWin(() => Math.max(0, winSafe - 1))}
                disabled={winSafe === 0}
                aria-label="Previous pages"
              >
                <ChevronLeft />
              </Button>
              <span className="text-sm text-muted-foreground" data-numeric>
                Pages {start + 1}–{Math.min(start + PAGES_PER_VIEW, total)} of {total}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setWin(() => Math.min(lastWin, winSafe + 1))}
                disabled={winSafe === lastWin}
                aria-label="Next pages"
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="px-6 py-12">
          <FinStatus
            variant="panel"
            state="idle"
            size={88}
            title={`No published form for ${returnType}`}
            description="I couldn’t retrieve an official form for this return, so there’s nothing to annotate yet — its return boxes are in the Field map below, and you can attach a form later."
          />
        </div>
      )}
    </div>
  );
}

function PageThumb({
  page,
  showBoxes,
  addedCount,
  onOpen,
}: {
  page: AnnPage;
  showBoxes: boolean;
  addedCount: number;
  onOpen: () => void;
}) {
  const toCheck = page.look + page.nomatch;
  const boxes = page.boxes + addedCount;
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open page ${page.n}`}
        className={cn(
          "group relative aspect-[1/1.3] overflow-hidden rounded-lg border bg-white text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          boxes > 0 ? "border-settled-edge" : "border-input hover:border-muted-foreground/50",
        )}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0">
          <AnnotatedPaperPage page={page} showBoxes={showBoxes} base={3.4} />
        </div>
        <span
          className="pointer-events-none absolute right-2 top-2 z-10 grid size-7 place-items-center rounded-md border border-border bg-background/90 text-muted-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
          aria-hidden
        >
          <Maximize2 className="size-3.5" />
        </span>
      </button>
      <div className="flex flex-col gap-0.5 px-0.5">
        <span className="text-xs">
          <span className="font-medium text-foreground" data-numeric>
            Page {page.n}
          </span>{" "}
          <span className="text-muted-foreground">· {page.code}</span>
        </span>
        <span className="text-[11px] text-muted-foreground" data-numeric>
          {boxes > 0 ? (
            <>
              {boxes} boxes · <span className="font-medium text-attention-foreground">{toCheck} to check</span>
            </>
          ) : (
            "0 boxes"
          )}
        </span>
      </div>
    </div>
  );
}

/* ── The full annotated-page viewer ─────────────────────────────────────────── */

function PageViewer({
  form,
  index,
  showBoxes,
  onToggleBoxes,
  onIndex,
  onClose,
  added,
  onAddBox,
}: {
  form: AnnotatedForm;
  index: number;
  showBoxes: boolean;
  onToggleBoxes: (v: boolean) => void;
  onIndex: (i: number) => void;
  onClose: () => void;
  added: AddedBox[];
  onAddBox: () => void;
}) {
  const page = form.pages[index];
  const atStart = index === 0;
  const atEnd = index === form.pages.length - 1;

  // ← / → move between pages. Focus-trap, Escape and overlay-dismiss are handled
  // by the Radix Dialog, so only the page-nav shortcuts live here.
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight" && index < form.pages.length - 1) onIndex(index + 1);
      else if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, form.pages.length, onIndex]);

  const toCheck = page.look + page.nomatch;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[96vh] w-[calc(100%-2rem)] max-w-[94rem] flex-col gap-0 overflow-hidden p-0 sm:max-w-[94rem]">
        <DialogHeader className="flex-row items-start justify-between gap-3 space-y-0 border-b border-border p-4 pr-12">
          <div className="flex flex-col gap-1 text-left">
            <DialogTitle className="text-base">{form.docTitle}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground" data-numeric>
              Page {page.n} of {form.pages.length} · {page.code}
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
          {/* document — scaled to fit so the whole page is visible at once */}
          <div className="hidden flex-1 overflow-hidden bg-muted/40 p-6 md:block">
            <FitAnnotatedPage page={page} showBoxes={showBoxes} added={added} />
          </div>

          {/* rail */}
          <aside className="flex w-full flex-col overflow-auto border-t border-border md:w-[20rem] md:border-l md:border-t-0">
            <div className="flex flex-1 flex-col gap-5 overflow-auto p-5">
              {/* document on small screens */}
              <div className="rounded-md border border-border bg-white md:hidden">
                <AnnotatedPaperPage page={page} showBoxes={showBoxes} base={8} />
              </div>

              {page.boxes > 0 || added.length > 0 ? (
                <div className="flex flex-col gap-3">
                  <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">On this page</span>
                  <StatRow color="bg-settled" label="Mapped" n={page.mapped + added.length} />
                  <StatRow color="bg-attention" label="Needs a look" n={page.look} />
                  <StatRow color="bg-risk" label="Not matched" n={page.nomatch} />
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                  No boxes on this page. {toCheck > 0 ? "" : "Nothing to check here."}
                </div>
              )}

              {added.length > 0 && (
                <div className="flex flex-col gap-2 rounded-lg border border-settled-edge bg-settled-quiet/50 p-3">
                  <span className="text-xs font-medium uppercase tracking-wide text-settled-foreground">
                    Added by you
                  </span>
                  {added.map((b) => (
                    <div key={b.name} className="flex items-center gap-2 text-sm">
                      <Check className="size-3.5 shrink-0 text-settled-foreground" aria-hidden />
                      <span className="font-medium text-foreground" data-numeric>
                        {b.name}
                      </span>
                      {b.description && <span className="truncate text-muted-foreground">· {b.description}</span>}
                      {b.pos && (
                        <span
                          className="ml-auto shrink-0 rounded bg-background px-1.5 py-0.5 text-[11px] text-muted-foreground"
                          data-numeric
                        >
                          {b.pos.x1},{b.pos.y1} · {b.pos.x2},{b.pos.y2}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <Button variant="outline" size="sm" className="justify-center" onClick={onAddBox} data-edit>
                <Plus /> Add a box on this page
              </Button>

              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3">
                <Switch checked={showBoxes} onCheckedChange={onToggleBoxes} aria-label="Show boxes" />
                <span className="text-sm font-medium text-foreground">Show boxes</span>
              </label>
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
              <span className="text-center text-xs text-muted-foreground">Use ← and → to move between pages.</span>
            </div>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StatRow({ color, label, n }: { color: string; label: string; n: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={cn("size-2.5 shrink-0 rounded-full", color)} aria-hidden />
      <span className="flex-1 text-sm text-foreground">{label}</span>
      <span className="text-sm font-semibold text-foreground" data-numeric>
        {n}
      </span>
    </div>
  );
}

/* ── The annotated paper renderer (thumbnail + viewer, one source of truth) ──── */

/* The annotated page scaled to fit its container — the whole form is visible at
   once (same approach as Step 3's FitPage), instead of a fixed-width page that
   leaves the modal half-empty. The added-box overlays sit inside the scaled
   paper so they move and size with it. */
function FitAnnotatedPage({
  page,
  showBoxes,
  added,
  base = 11,
}: {
  page: AnnPage;
  showBoxes: boolean;
  added: AddedBox[];
  base?: number;
}) {
  const REF_WIDTH = 672; // 42rem — the width the annotated layout was tuned at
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
  }, [page, showBoxes, added]);

  return (
    <div ref={boxRef} className="flex h-full w-full items-center justify-center overflow-hidden">
      <div style={{ width: fit.w, height: fit.h }} className="relative">
        <div
          ref={contentRef}
          style={{ width: REF_WIDTH, transform: `scale(${fit.scale})`, transformOrigin: "top left" }}
          className="absolute left-0 top-0 rounded-md border border-border bg-white shadow-sm"
        >
          <AnnotatedPaperPage page={page} showBoxes={showBoxes} base={base} />
          {showBoxes &&
            added
              .filter((b) => b.pos)
              .map((b) => <CoordRect key={b.name} rect={b.pos!} label={b.name} />)}
        </div>
      </div>
    </div>
  );
}

function AnnotatedPaperPage({ page, showBoxes, base }: { page: AnnPage; showBoxes: boolean; base: number }) {
  return (
    <div
      style={{ fontSize: `${base}px` }}
      className="flex w-full flex-col gap-[0.5em] bg-white px-[1.4em] py-[1.2em] font-sans text-[#1b1b1b]"
    >
      {/* running head */}
      <div className="flex items-center justify-between text-[0.62em] text-[#9a9a9a]">
        <span>{page.top ?? " "}</span>
        <span data-numeric>{page.pageMark ?? page.code}</span>
      </div>

      {page.rows.map((r, i) => (
        <AnnRowView key={i} row={r} showBoxes={showBoxes} />
      ))}

      {/* footer code */}
      <div className="mt-[0.4em] flex items-center justify-between border-t border-[#e6e6e6] pt-[0.5em] text-[0.56em] text-[#9a9a9a]">
        <span>Umsatzsteuererklärung 2025</span>
        <span data-numeric>{page.code}</span>
      </div>
    </div>
  );
}

function KzChip({ n }: { n: string }) {
  return (
    <span
      className="grid h-[1.5em] min-w-[1.9em] shrink-0 place-items-center rounded-[0.15em] bg-[#1b1b1b] px-[0.3em] text-[0.56em] font-bold text-white"
      data-numeric
    >
      {n}
    </span>
  );
}

function BoxPill({ code, s, showBoxes }: { code: string; s: Status; showBoxes: boolean }) {
  if (!showBoxes) return null;
  const cue = STATUS_CUE[s];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[0.25em] rounded-[0.2em] px-[0.4em] py-[0.12em] text-[0.56em] font-semibold",
        pillClasses(s),
      )}
    >
      <span aria-hidden>{cue.glyph}</span>
      <span className="sr-only">{cue.label}: </span>
      {code}
    </span>
  );
}

/* The right-hand value slot for a labelled row. */
function ValueSlot({ c, showBoxes }: { c: Cluster; showBoxes: boolean }) {
  return (
    <span className="flex items-center justify-end gap-[0.3em]">
      {c.kz && <KzChip n={c.kz} />}
      {c.box && <BoxPill code={c.box.code} s={c.box.s} showBoxes={showBoxes} />}
      {c.kind === "flag" && (
        <span className="flex items-center gap-[0.3em]">
          <span className="h-[1.4em] w-[1.4em] rounded-[0.12em] border border-[#bdbdbd] bg-white" />
          {c.hint && <span className="text-[0.52em] text-[#8a8a8a]">{c.hint}</span>}
        </span>
      )}
      {c.kind === "plain" && <span className="h-[1.4em] w-[1.4em] rounded-[0.12em] border border-[#bdbdbd] bg-white" />}
      {c.kind === "date" && <DateCells groups={["TT", "MM", "JJ"]} />}
      {c.kind === "range" && (
        <span className="flex items-center gap-[0.3em]">
          <span className="text-[0.5em] text-[#8a8a8a]">vom</span>
          <DateCells groups={["TT", "MM"]} />
          <span className="text-[0.5em] text-[#8a8a8a]">bis</span>
          <DateCells groups={["TT", "MM"]} />
        </span>
      )}
      {c.kind === "range2" && (
        <span className="flex items-center gap-[0.3em]">
          <DateCells groups={["TT", "MM"]} />
          <DateCells groups={["TT", "MM"]} />
        </span>
      )}
      {(c.kind === "amount" || c.kind === "tax") && <AmountCells tax={c.kind === "tax"} />}
    </span>
  );
}

function DateCells({ groups }: { groups: string[] }) {
  return (
    <span className="flex items-center gap-[0.25em]" aria-hidden>
      {groups.map((g, gi) => (
        <span key={gi} className="flex gap-[0.08em]">
          {g.split("").map((ch, ci) => (
            <span
              key={ci}
              className="grid h-[1.4em] w-[0.9em] place-items-center rounded-[0.08em] border border-[#d8d8d8] bg-white text-[0.5em] text-[#c4c4c4]"
            >
              {ch}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

function AmountCells({ tax }: { tax: boolean }) {
  return (
    <span className="flex shrink-0 items-stretch gap-[0.1em]" aria-hidden>
      {Array.from({ length: 7 }).map((_, i) => (
        <span key={i} className="h-[1.5em] w-[0.7em] rounded-[0.08em] border border-[#d8d8d8] bg-white" />
      ))}
      <span className="px-[0.1em] text-[0.7em] font-semibold text-[#999]">,</span>
      {tax ? (
        <>
          {Array.from({ length: 2 }).map((_, i) => (
            <span key={i} className="h-[1.5em] w-[0.7em] rounded-[0.08em] border border-[#d8d8d8] bg-white" />
          ))}
          <span className="ml-[0.2em] self-center text-[0.5em] text-[#9a9a9a]">EUR · Ct</span>
        </>
      ) : (
        <span className="ml-[0.2em] self-center text-[0.5em] text-[#9a9a9a]">—</span>
      )}
    </span>
  );
}

function AnnRowView({ row, showBoxes }: { row: Row; showBoxes: boolean }) {
  switch (row.t) {
    case "title":
      return (
        <div className="flex items-baseline justify-between border-b border-[#e6e6e6] pb-[0.5em]">
          <span className="text-[1.25em] font-semibold leading-[1.1]">{row.x}</span>
          <span className="text-[1.1em] font-bold" data-numeric>
            {row.year}
          </span>
        </div>
      );
    case "sec":
      return (
        <div className="mt-[0.3em] bg-[#1b1b1b] px-[0.6em] py-[0.35em] text-[0.62em] font-semibold text-white">
          {row.x}
        </div>
      );
    case "sub":
      return <div className="mt-[0.1em] text-[0.58em] font-semibold text-[#3a3a3a]">{row.x}</div>;
    case "cols":
      return (
        <div className="flex items-end justify-end gap-[0.5em] text-[0.5em] font-semibold uppercase tracking-[0.03em] text-[#9a9a9a]">
          {row.x.map((c, i) => (
            <span key={i} className="w-[9em] text-right leading-[1.2]">
              {c}
            </span>
          ))}
        </div>
      );
    case "note":
      return <p className="text-[0.52em] leading-[1.5] text-[#8a8a8a]">{row.x}</p>;
    case "sig":
      return (
        <div className="mt-[0.3em] flex items-end justify-between gap-[1em]">
          <span className="text-[0.56em] text-[#555]">{row.x}</span>
          <span className="h-[1.6em] w-[9em] rounded-[0.12em] border border-[#dadada] bg-[#fbfbfb]" />
        </div>
      );
    case "fields":
      return (
        <div className="flex items-stretch gap-[0.5em]">
          <LineNo n={row.n} />
          <div className="flex flex-1 gap-[0.4em]">
            {row.p.map((p) => (
              <span
                key={p.f}
                className={cn(
                  "relative flex h-[1.9em] flex-1 items-start rounded-[0.2em] border bg-white",
                  showBoxes ? boxBorder(p.s) : "border-[#dadada]",
                )}
              >
                {showBoxes && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-[0.25em] rounded-[0.18em] px-[0.4em] py-[0.1em] text-[0.52em] font-semibold",
                      pillClasses(p.s),
                    )}
                  >
                    <span aria-hidden>{STATUS_CUE[p.s].glyph}</span>
                    <span className="sr-only">{STATUS_CUE[p.s].label}: </span>
                    {p.f}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      );
    case "line":
      return (
        <div className="flex items-start gap-[0.5em] py-[0.08em]">
          <LineNo n={row.n} />
          <div className="flex flex-1 flex-col gap-[0.15em]">
            <span className={cn("text-[0.58em] leading-[1.3]", row.total ? "font-semibold text-[#1b1b1b]" : "text-[#444]")}>
              {row.x}
            </span>
            {row.sub && <span className="text-[0.5em] leading-[1.4] text-[#8a8a8a]">{row.sub}</span>}
          </div>
          {row.right && row.right.length > 0 && (
            <div className="flex shrink-0 items-start gap-[0.6em] pt-[0.1em]">
              {row.right.map((c, i) => (
                <ValueSlot key={i} c={c} showBoxes={showBoxes} />
              ))}
            </div>
          )}
        </div>
      );
    case "schema":
      return (
        <div className="flex flex-col gap-[0.6em]">
          {row.sub && (
            <div className="font-mono text-[0.54em] uppercase tracking-[0.08em] text-[#9a9a9a]">{row.sub}</div>
          )}
          <SchemaNodeView node={row.node} />
        </div>
      );
    case "table":
      return (
        <div className="flex flex-col gap-[0.35em]">
          <div className="bg-[#f1f1ef] px-[0.7em] py-[0.4em] text-[0.6em] font-semibold text-[#3a3a3a]">
            {row.heading}
          </div>
          <div className="flex items-center gap-[0.5em] px-[0.3em] text-[0.5em] font-semibold uppercase tracking-[0.05em] text-[#9a9a9a]">
            {row.columns.map((c, i) => (
              <span key={c} className={i === 0 ? "w-[1.6em]" : "flex-1"}>
                {c}
              </span>
            ))}
          </div>
          <div className="flex flex-col">
            {Array.from({ length: row.count }).map((_, i) => (
              <div key={i} className="flex items-center gap-[0.5em] border-b border-[#eee] px-[0.3em] py-[0.18em]">
                <span className="w-[1.6em] text-[0.52em] text-[#b0b0b0]" data-numeric>
                  {i + 1}
                </span>
                {row.columns.slice(1).map((c) => (
                  <span key={c} className="h-[0.95em] flex-1 rounded-[0.1em] bg-[#f4f4f4]" />
                ))}
              </div>
            ))}
          </div>
        </div>
      );
  }
}

/* XSD schema tree node (Intrastat INSTAT/XML), rendered compact. */
function SchemaNodeView({ node }: { node: SchemaNode }) {
  return (
    <div className="flex flex-col gap-[0.18em]">
      <div className="flex flex-wrap items-baseline gap-x-[0.4em] gap-y-[0.1em]">
        <span
          className={cn(
            "font-mono text-[0.62em] font-semibold",
            node.attr ? "italic text-[#8a8a8a]" : "text-[#1b1b1b]",
          )}
        >
          {node.attr ? `@${node.name}` : node.name}
        </span>
        {node.type && <span className="text-[0.54em] text-[#8a8a8a]">{node.type}</span>}
        {node.occurs && (
          <span className="rounded-[0.2em] bg-[#ededed] px-[0.3em] py-[0.05em] text-[0.46em] font-semibold uppercase tracking-[0.06em] text-[#777]">
            {node.occurs === "required" ? "1" : node.occurs === "optional" ? "0 … 1" : node.occurs === "repeating" ? "0 … ∞" : node.occurs}
          </span>
        )}
      </div>
      {node.note && <p className="text-[0.52em] leading-[1.4] text-[#9a9a9a]">{node.note}</p>}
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

function LineNo({ n }: { n?: number }) {
  return (
    <span className="grid w-[1.4em] shrink-0 place-items-center pt-[0.15em] text-[0.52em] font-medium text-[#b0b0b0]" data-numeric>
      {n ?? ""}
    </span>
  );
}

/* ── The box-mapping card (tabs + table) ────────────────────────────────────── */

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
/* A stable empty selection, so an unfiltered column header doesn't get a new Set
   on every render. */
const EMPTY_SET: Set<string> = new Set();

function BoxMappingCard({
  returnType,
  iso,
  tab,
  onTab,
  overrides,
  setOverrides,
  onAddBox,
  onIncomplete,
  revealIncomplete,
}: {
  returnType: string;
  // The onboarded country's ISO code, shown in the iso_code column (the source
  // workbook is Germany's, so the stored value is always "DE").
  iso: string;
  tab: TabKey;
  onTab: (t: TabKey) => void;
  // Edits, keyed by `${tab}:${returnType}`. Lifted to the parent so the page
  // viewer's "Add a box" writes into the same field map.
  overrides: Record<string, string[][]>;
  setOverrides: React.Dispatch<React.SetStateAction<Record<string, string[][]>>>;
  onAddBox: () => void;
  // Reports up how many field-map boxes are missing a required field, so the
  // footer's Continue blocks until they're all filled in.
  onIncomplete: (n: number) => void;
  // Bumped by the footer's Continue when it's blocked — opens the modal that
  // names each incomplete box's missing fields and jumps to them.
  revealIncomplete: number;
}) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [filter, setFilter] = React.useState("");
  // Narrow the field map to just the boxes missing a required field.
  const [showIncompleteOnly, setShowIncompleteOnly] = React.useState(false);
  // The "which fields are missing" modal, and a nonce that, once the field map is
  // showing, reveals (filters + scrolls to) the incomplete boxes.
  const [incompleteOpen, setIncompleteOpen] = React.useState(false);
  const [pendingReveal, setPendingReveal] = React.useState(0);
  const [page, setPage] = React.useState(0);
  const [pageSize, setPageSize] = React.useState<number>(10);
  const [confLevels, setConfLevels] = React.useState<Set<Confidence>>(new Set());
  const [editing, setEditing] = React.useState<number | null>(null);
  const [draft, setDraft] = React.useState<string[]>([]);
  const [deleteIdx, setDeleteIdx] = React.useState<number | null>(null);
  const [deleteReason, setDeleteReason] = React.useState("");
  const [viewIdx, setViewIdx] = React.useState<number | null>(null);
  // Clicking a confidence pill opens a drawer explaining how Fin scored that box.
  const [confIdx, setConfIdx] = React.useState<number | null>(null);
  // Per-column value filters, keyed by column index (reset when the view changes).
  const [colFilters, setColFilters] = React.useState<Record<number, Set<string>>>({});
  // A persistent way back from the last bulk change — a banner stays above the
  // table (not just a fleeting toast) until it's undone, dismissed, or superseded
  // by any other edit. Scoped to the tab+return-type it happened on.
  const [lastBulk, setLastBulk] = React.useState<{ key: string; prev: string[][]; count: number; note: string } | null>(null);
  // Multi-box editing: the set of selected field-map rows (by index) and the
  // "set one field on all of them" dialog. One box at a time stays the norm; this
  // is for setting a single field across many boxes at once. (Zainab.)
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false);
  const [bulkAssign, setBulkAssign] = React.useState<{ col: number; value: string }[]>([
    { col: -1, value: "" },
  ]);
  // Uploading a file back into a tab — add under what's there, or replace the tab.
  // The prototype doesn't parse the file (the counterpart to Export CSV).
  const [uploading, setUploading] = React.useState(false);
  const [upTab, setUpTab] = React.useState<TabKey>("field-map");
  const [upMode, setUpMode] = React.useState<"add" | "replace">("add");
  const [upFile, setUpFile] = React.useState<File | null>(null);
  const upFileRef = React.useRef<HTMLInputElement>(null);
  // Export — pick CSV or Excel in a popup before the download fires.
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exportFormat, setExportFormat] = React.useState<"csv" | "excel">("csv");

  const counts: Record<TabKey, number> = {
    "field-map": (FIELD_MAP_BY_RETURN[returnType] ?? []).length,
    "list-columns": (LIST_COLUMNS_ROWS[returnType] ?? []).length,
    dropdown: (DROPDOWN_ROWS[returnType] ?? []).length,
  };

  const active: { columns: string[]; rows: string[][]; letters?: string[]; blurb: string } = (() => {
    if (tab === "field-map") {
      const allRows = FIELD_MAP_BY_RETURN[returnType] ?? [];
      // Drop confidential columns, keeping columns, letters, and each row's cells
      // aligned by filtering them all by the same kept indices.
      const keepIdx = keptColumnIdx(BOX_COLUMNS.map((c) => c.key));
      const nameI = BOX_COLUMNS.findIndex((c) => c.key === "box_name");
      // is_required rides along as the last column — folded in from its old tab, a
      // stand-in flag derived from each box's name.
      return {
        columns: [...keepIdx.map((i) => BOX_COLUMNS[i].label), "is_required"],
        letters: [...keepIdx.map((i) => BOX_COLUMNS[i].letter), ""],
        rows: allRows.map((r) => [
          ...keepIdx.map((i) => (BOX_COLUMNS[i].key === "iso_code" ? iso : r[i])),
          placeholderRequired(r[nameI] ?? ""),
        ]),
        blurb: `${allRows.length} return boxes — the mapping the SQL spec is built from.`,
      };
    }
    if (tab === "list-columns") {
      const allRows = LIST_COLUMNS_ROWS[returnType] ?? [];
      const keepIdx = keptColumnIdx(LIST_COLUMNS_COLUMNS, true);
      return {
        columns: keepIdx.map((i) => LIST_COLUMNS_COLUMNS[i]),
        rows: allRows.map((r) => keepIdx.map((i) => r[i])),
        blurb: allRows.length
          ? `${allRows.length} list columns for ${returnType} — the columns a return's list rows carry.`
          : `No list columns for ${returnType}. Add one if this return needs a list.`,
      };
    }
    const allRows = DROPDOWN_ROWS[returnType] ?? [];
    const keepIdx = keptColumnIdx(DROPDOWN_COLUMNS, true);
    return {
      columns: keepIdx.map((i) => DROPDOWN_COLUMNS[i]),
      rows: allRows.map((r) => keepIdx.map((i) => r[i])),
      blurb: allRows.length
        ? `${allRows.length} dropdown options for ${returnType}.`
        : `No dropdown options for ${returnType}. Add one if a box takes a fixed list.`,
    };
  })();

  const key = `${tab}:${returnType}`;
  const dirty = key in overrides;
  const baseRows = overrides[key] ?? active.rows;

  // Reset the per-view state when the tab or return type changes (the React
  // "adjust state during render" pattern — not an effect).
  const [prevKey, setPrevKey] = React.useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    setEditing(null);
    setPage(0);
    setFilter("");
    setConfLevels(new Set());
    setColFilters({});
    setShowIncompleteOnly(false);
    setSelected(new Set());
  }

  const isActiveIdx = active.columns.indexOf("is_active");
  const nameIdx = (() => {
    for (const name of ["box_name", "return_box_name", "template_field", "name"]) {
      const i = active.columns.indexOf(name);
      if (i >= 0) return i;
    }
    return 1;
  })();
  const nameOf = (i: number) => baseRows[i]?.[nameIdx] || "this row";
  // What a single row is called on this tab — for the delete confirmation copy.
  const rowKind =
    tab === "field-map" ? "box" : tab === "list-columns" ? "list column" : "dropdown option";

  // ── Box completeness ──────────────────────────────────────────────────────────
  // "All parameters" is read from the data, not hardcoded: a field-map column counts
  // as required when every original box for this return carries a value there (the
  // confidential columns are already dropped from the view). A box missing any
  // required field is incomplete and blocks Continue. Computed for the field map
  // whatever tab is open, so it can't be sidestepped by switching tabs. (Mirrors the
  // field-map branch of `active` above — same transform.)
  const fmView = (() => {
    const allRows = FIELD_MAP_BY_RETURN[returnType] ?? [];
    const keepIdx = keptColumnIdx(BOX_COLUMNS.map((c) => c.key));
    const nameI = BOX_COLUMNS.findIndex((c) => c.key === "box_name");
    return {
      colCount: keepIdx.length + 1,
      rows: allRows.map((r) => [
        ...keepIdx.map((i) => (BOX_COLUMNS[i].key === "iso_code" ? iso : r[i])),
        placeholderRequired(r[nameI] ?? ""),
      ]),
    };
  })();
  // The column key at each fmView position, so completeness can tell a tick-box from
  // a value field. Positional: same order fmView builds its rows.
  const fmColKeys = [
    ...keptColumnIdx(BOX_COLUMNS.map((c) => c.key)).map((i) => BOX_COLUMNS[i].key),
    "is_required",
  ];
  // A tick-box column (is_rounded, convert_to_positive, …) is never "missing": an
  // unchecked box is a valid 0, not an empty required field. So it's left out of the
  // required set even though every original row happens to carry a 0/1 there.
  const isTickboxCol = (ci: number) => {
    const key = fmColKeys[ci] ?? "";
    return BOOLEAN_BOX_KEYS.has(key) || /^is_/.test(key);
  };
  const fmRequiredIdx =
    fmView.rows.length > 0
      ? Array.from({ length: fmView.colCount }, (_, ci) => ci).filter(
          (ci) =>
            !isTickboxCol(ci) && fmView.rows.every((r) => (r[ci] ?? "").trim() !== ""),
        )
      : [];
  const rowIncomplete = (r: string[]) => fmRequiredIdx.some((ci) => (r[ci] ?? "").trim() === "");
  // The current field-map rows (saved overrides win), with any unsaved edit folded
  // in so clearing a required field is caught the moment it happens.
  const fmRows = overrides[`field-map:${returnType}`] ?? fmView.rows;
  const fmEffective =
    tab === "field-map" && editing !== null
      ? fmRows.map((r, i) => (i === editing ? draft : r))
      : fmRows;
  const fmIncompleteCount = fmEffective.filter(rowIncomplete).length;
  React.useEffect(() => {
    onIncomplete(fmIncompleteCount);
  }, [fmIncompleteCount, onIncomplete]);
  // Clear the gate when this card unmounts (tab/return-type swap mounts a fresh one).
  React.useEffect(() => () => onIncomplete(0), [onIncomplete]);
  // Once nothing's incomplete, drop the "incomplete only" filter — its toggle lives
  // in the error banner, which is gone by then, so otherwise the table reads empty.
  React.useEffect(() => {
    if (fmIncompleteCount === 0 && showIncompleteOnly) setShowIncompleteOnly(false);
  }, [fmIncompleteCount, showIncompleteOnly]);

  // The field-map column labels (label === key), in the same order fmView builds
  // its rows — so an index into a required/missing list names the right field.
  const fmColumns = React.useMemo(() => {
    const keepIdx = keptColumnIdx(BOX_COLUMNS.map((c) => c.key));
    return [...keepIdx.map((i) => BOX_COLUMNS[i].label), "is_required"];
  }, []);
  const fmBoxNameIdx = fmColumns.indexOf("box_name");
  // Each incomplete box with the exact fields it's missing — what the modal shows,
  // so the expert sees which parameters to fill, not just a count.
  const incompleteBoxes = fmEffective
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => rowIncomplete(r))
    .map(({ r, i }) => ({
      name: (r[fmBoxNameIdx] ?? "").trim() || "Unnamed box",
      missing: fmRequiredIdx
        .filter((ci) => (r[ci] ?? "").trim() === "")
        .map((ci) => fmColumns[ci] ?? ""),
      index: i,
    }));

  // The footer's Continue bumps `revealIncomplete` when it's blocked — open the
  // modal (once per bump) while any box is still incomplete.
  const seenReveal = React.useRef(revealIncomplete);
  React.useEffect(() => {
    if (revealIncomplete > seenReveal.current) {
      seenReveal.current = revealIncomplete;
      if (fmIncompleteCount > 0) setIncompleteOpen(true);
    }
  }, [revealIncomplete, fmIncompleteCount]);

  // "Take me to the fields" bumps pendingReveal and switches to the field map; once
  // we're on it, narrow to the incomplete boxes and scroll the card into view. Runs
  // after the tab swap's state reset, so the filter sticks.
  React.useEffect(() => {
    if (pendingReveal === 0 || tab !== "field-map") return;
    setShowIncompleteOnly(true);
    setPage(0);
    setFilter("");
    setConfLevels(new Set());
    setColFilters({});
    setSelected(new Set());
    setPendingReveal(0);
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    // The error itself is a red pop-up, not an inline strip: the table is now
    // narrowed to the boxes that still need fields, with a way back to all boxes.
    errorToast(
      `${fmIncompleteCount} ${fmIncompleteCount === 1 ? "box is" : "boxes are"} missing required fields`,
      "Showing only those boxes — fill each row's empty parameters, then Continue.",
      { action: { label: "Show all boxes", onClick: () => setShowIncompleteOnly(false) } },
    );
  }, [pendingReveal, tab]);

  const q = filter.trim().toLowerCase();
  // Confidence counts + filter only apply on the field-map tab (the one with a
  // Confidence column); other tabs carry no per-row score.
  const confCounts =
    tab === "field-map"
      ? tallyConfidence(baseRows.map(fieldMapConfidence))
      : { high: 0, medium: 0, low: 0 };
  // Each data column's distinct values, so a short-listed column (e.g. is_numeric,
  // data_type) gets a funnel in its header. The is_active checkbox column is left
  // out — it reads as a tick, not a value to pick from a list.
  const facets = columnFacets(active.columns.length, baseRows);
  // The named columns for this tab always get a funnel (even is_active, even a
  // column with one value or none); every other column earns one only when its
  // values fall into a short list.
  // Search is scoped per tab to the name + description columns (List Columns also
  // searches the column name); a tab with no scope keeps matching across every cell.
  const searchKeys = SEARCH_KEYS[tab];
  const searchIdx = searchKeys
    ? active.columns.map((c, i) => (searchKeys.has(c) ? i : -1)).filter((i) => i >= 0)
    : null;
  // Every column gets a header filter EXCEPT the free-text columns the scoped search
  // already covers (box name, display name, descriptions). So high-cardinality
  // columns like calculation_order and position_nr get a funnel too — not just the
  // short-list ones — and the dropdown carries its own search when the list is long.
  // (Zainab, point 4.) Empty columns still show the funnel's empty state.
  const filterableCol = (ci: number) => !(searchKeys?.has(active.columns[ci]) ?? false);
  const filtered = baseRows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) =>
      !q
        ? true
        : searchIdx
          ? searchIdx.some((i) => (r[i] ?? "").toLowerCase().includes(q))
          : r.some((c) => c.toLowerCase().includes(q)),
    )
    .filter(({ r }) => tab !== "field-map" || matchesConfidence(fieldMapConfidence(r), confLevels))
    .filter(({ r }) => matchesColumnFilters(r, colFilters))
    .filter(({ r, i }) =>
      !(showIncompleteOnly && tab === "field-map")
        ? true
        // The row being edited stays put: judged on its draft, it turns "complete"
        // the moment its first missing field gets a character — and it would vanish
        // from this filtered view mid-edit, with the input unmounting under the cursor.
        : i === editing || rowIncomplete(r),
    );
  const anyColFilter = Object.values(colFilters).some((s) => s.size > 0);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageSafe = Math.min(page, pageCount - 1);
  const shown = filtered.slice(pageSafe * pageSize, pageSafe * pageSize + pageSize);

  function commit(next: string[][]) {
    setOverrides((o) => ({ ...o, [key]: next }));
    // Any fresh edit invalidates the last bulk snapshot, so its undo banner can't
    // revert changes made after it. A bulk edit re-arms it right after.
    setLastBulk(null);
  }
  function startEdit(i: number) {
    setEditing(i);
    setDraft([...baseRows[i]]);
  }
  // Box names must stay unique on the field map — each box is one row. Other tabs
  // legitimately repeat a box name across its options or columns, so they aren't
  // held to it.
  const uniqueNames = tab === "field-map";
  const nameTaken = (name: string, exceptIdx: number) =>
    baseRows.some((r, idx) => idx !== exceptIdx && (r[nameIdx] ?? "").trim() === name.trim());
  // Live validation for the box-name cell — the field map's one identifier column.
  // A box name must be code-safe (letters, numbers, underscores), unique, and set.
  // An "error" blocks the save (saveEdit re-checks it); a "warn" (empty) only flags
  // the box as incomplete. Other tabs legitimately repeat names, so they're exempt.
  const nameCellError = (
    name: string,
    idx: number | null,
  ): { kind: "error" | "warn"; msg: string } | null => {
    if (!uniqueNames) return null;
    const v = name.trim();
    if (v === "") return { kind: "warn", msg: "Box name is required" };
    if (!/^[A-Za-z0-9_]+$/.test(v))
      return { kind: "error", msg: "Letters, numbers and underscores only — no spaces or symbols" };
    if (idx !== null && nameTaken(v, idx)) return { kind: "error", msg: "Another box already uses this name" };
    return null;
  };
  /** The next free `${stem}_copyN` for a duplicated box, so copies never collide. */
  function uniqueCopyName(sourceName: string): string {
    const stem = sourceName.trim().replace(/_copy\d*$/, "");
    const taken = new Set(baseRows.map((r) => (r[nameIdx] ?? "").trim()));
    let n = 1;
    while (taken.has(`${stem}_copy${n}`)) n += 1;
    return `${stem}_copy${n}`;
  }
  function saveEdit() {
    if (editing === null) return;
    const name = (draft[nameIdx] ?? "").trim();
    // A box name must be code-safe — letters, numbers and underscores only — the
    // same rule the Add box dialog enforces, applied here to inline edits too.
    if (uniqueNames && name !== "" && !/^[A-Za-z0-9_]+$/.test(name)) {
      toast.error("Use letters, numbers and underscores only", {
        description: "A box name can’t contain spaces or symbols.",
        icon: <TriangleAlert className="size-[18px] text-risk" aria-hidden />,
      });
      return;
    }
    // Block a save that would leave two boxes with the same name.
    if (uniqueNames && name !== "" && nameTaken(name, editing)) {
      toast.error(`A box named “${name}” already exists`, {
        description: "Give this box a different name before saving.",
        icon: <TriangleAlert className="size-[18px] text-risk" aria-hidden />,
      });
      return;
    }
    commit(baseRows.map((r, idx) => (idx === editing ? draft : r)));
    setEditing(null);
    toast.success("Row updated", { icon: finDone });
  }
  function duplicate(i: number) {
    const copy = [...baseRows[i]];
    if (copy[nameIdx] !== undefined && copy[nameIdx] !== "") {
      copy[nameIdx] = uniqueNames ? uniqueCopyName(copy[nameIdx]) : `${copy[nameIdx]}_copy`;
    }
    commit([...baseRows.slice(0, i + 1), copy, ...baseRows.slice(i + 1)]);
    setEditing(i + 1);
    setDraft([...copy]);
    toast.success(`${nameOf(i)} duplicated`, { description: "Edit the copy, then save.", icon: finDone });
  }
  /* Add a blank dropdown option at the top, open for editing — the Dropdown
     Options tab's own "add", the counterpart to "Add box" on the field map. A new
     row defaults to active; every other field is filled in before it's saved. */
  function addDropdownOption() {
    const blank = active.columns.map((_, ci) => (ci === isActiveIdx ? "1" : ""));
    commit([blank, ...baseRows]);
    setEditing(0);
    setDraft([...blank]);
    setPage(0);
    setFilter("");
    toast("New dropdown option added at the top", { icon: finDone });
  }
  /* Add a blank box at the top of the field map, open for editing — like Step 5's
     "Add row": the fields are filled in inline, not in a popup. The contextual
     columns default (country, return type, active); the rest are filled before
     saving. Filters and search clear so the new row is visible at the top. */
  function addBoxInline() {
    const blank = active.columns.map((col, ci) => {
      if (ci === isActiveIdx) return "1";
      if (col === "iso_code") return iso;
      if (col === "return_type") return returnType;
      return "";
    });
    commit([blank, ...baseRows]);
    setEditing(0);
    setDraft([...blank]);
    setPage(0);
    setFilter("");
    setConfLevels(new Set());
    setColFilters({});
    toast("New box added at the top", { description: "Fill in its fields, then save.", icon: finDone });
  }
  /* Add a blank list column at the top, open for editing. Each row of the List
     Columns table stands for one column of a list box (needed for numerical boxes
     that have Is list = true), so adding a column means adding a record here —
     filled in inline, like Add box, not a popup and with no developer alert. */
  function addColumnInline() {
    const blank = active.columns.map((_, ci) => (ci === isActiveIdx ? "1" : ""));
    commit([blank, ...baseRows]);
    setEditing(0);
    setDraft([...blank]);
    setPage(0);
    setFilter("");
    setConfLevels(new Set());
    setColFilters({});
    toast("New list column added at the top", {
      description: "Fill in its fields, then save.",
      icon: finDone,
    });
  }
  function confirmDelete() {
    if (deleteIdx === null) return;
    const name = nameOf(deleteIdx);
    commit(baseRows.filter((_, idx) => idx !== deleteIdx));
    if (editing === deleteIdx) setEditing(null);
    setDeleteIdx(null);
    setDeleteReason("");
    toast(`Removed ${rowKind} “${name}”`, {
      description: "It comes off this return when you save — logged in the change history.",
      icon: finDone,
    });
  }
  const setDraftCell = (ci: number, v: string) => setDraft((d) => d.map((x, k) => (k === ci ? v : x)));

  /** Sets (or clears) the value filter on a column, and returns to the first page. */
  function setColFilter(ci: number, next: Set<string>) {
    setColFilters((f) => {
      const copy = { ...f };
      if (next.size === 0) delete copy[ci];
      else copy[ci] = next;
      return copy;
    });
    setPage(0);
  }

  // ── Multi-box editing ──────────────────────────────────────────────────────────
  // Columns you can set in bulk — everything except the name (each box keeps its
  // own) and the derived is_required flag.
  const bulkEditableCols = active.columns
    .map((c, ci) => ({ c, ci }))
    .filter(({ c, ci }) => ci !== nameIdx && c !== "is_required");
  // What kind of input a bulk value needs, read from the chosen column so the
  // value field matches the field's type (boolean toggle / date / number / text).
  // For the field map the column label IS the key, so we read it straight.
  type FieldKind = "boolean" | "enum" | "date" | "number" | "text";
  const fieldKind = (ci: number): FieldKind => {
    const key = active.columns[ci] ?? "";
    // A fixed-list column is a dropdown first of all — before any value-based guess,
    // so a column that happens to hold only "1" in one return isn't mistaken for a
    // flag or a number.
    if (ENUM_BOX_COLUMNS[key]) return "enum";
    if (BOOLEAN_BOX_KEYS.has(key) || /^is_/.test(key)) return "boolean";
    if (/_date$/.test(key)) return "date";
    const vals = baseRows.map((r) => (r[ci] ?? "").trim()).filter(Boolean);
    if (vals.length > 0 && vals.every((v) => /^-?\d+(\.\d+)?$/.test(v))) return "number";
    return "text";
  };
  // A sensible starting value for a freshly-picked field: booleans default to "0"
  // (an explicit No), everything else to empty (which clears the field on apply).
  const defaultFor = (ci: number) => (ci >= 0 && fieldKind(ci) === "boolean" ? "0" : "");
  // The filtered rows' indices, for the header "select all" box.
  const filteredIdxs = filtered.map(({ i }) => i);
  const allFilteredSelected =
    filteredIdxs.length > 0 && filteredIdxs.every((i) => selected.has(i));
  const someFilteredSelected = filteredIdxs.some((i) => selected.has(i));
  function toggleRow(i: number) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  }
  function toggleAllFiltered() {
    setSelected((s) => {
      const n = new Set(s);
      if (allFilteredSelected) filteredIdxs.forEach((i) => n.delete(i));
      else filteredIdxs.forEach((i) => n.add(i));
      return n;
    });
  }
  function openBulkEdit() {
    const first = bulkEditableCols[0]?.ci ?? -1;
    setBulkAssign([{ col: first, value: defaultFor(first) }]);
    setBulkEditOpen(true);
  }
  /** Sets the chosen field on every selected box at once, with a persistent undo. */
  function applyBulkEdit() {
    const assigns = bulkAssign.filter((a) => a.col >= 0);
    if (selected.size === 0 || assigns.length === 0) return;
    const prev = baseRows;
    const next = baseRows.map((r, idx) => {
      if (!selected.has(idx)) return r;
      const copy = [...r];
      for (const a of assigns) copy[a.col] = a.value;
      return copy;
    });
    const n = selected.size;
    commit(next);
    setLastBulk({
      key,
      prev,
      count: n,
      note: `Edited ${assigns.length} field${assigns.length === 1 ? "" : "s"} on ${n} ${n === 1 ? "box" : "boxes"}.`,
    });
    setSelected(new Set());
    setBulkEditOpen(false);
    toast.success(`Updated ${n} ${n === 1 ? "box" : "boxes"}`, {
      description: `${assigns.length} field${assigns.length === 1 ? "" : "s"} set across the selection.`,
      icon: finDone,
      action: { label: "Undo", onClick: () => commit(prev) },
    });
  }

  function openUpload() {
    setUpTab(tab);
    setUpMode("add");
    setUpFile(null);
    setUploading(true);
  }
  /** Uploads a file into a tab — the same flow as Step 5's Upload rules. The
   *  prototype doesn't parse it: Add just acknowledges; Replace empties the tab
   *  (for the selected return type) and can be undone. */
  function confirmUpload() {
    if (!upFile) return;
    const label = TAB_LABELS[upTab];
    const name = upFile.name;
    const k = `${upTab}:${returnType}`;
    if (upMode === "replace") {
      const prev = overrides[k];
      setOverrides((o) => ({ ...o, [k]: [] }));
      toast(`${label} replaced by ${name}`, {
        description: `The current ${label.toLowerCase()} rows were removed. Its contents aren’t parsed in this prototype.`,
        icon: finDone,
        action: {
          label: "Undo",
          onClick: () =>
            setOverrides((o) => {
              const next = { ...o };
              if (prev === undefined) delete next[k];
              else next[k] = prev;
              return next;
            }),
        },
      });
    } else {
      toast.success(`${name} added to ${label}`, {
        description: "Its contents aren’t parsed in this prototype — they’ll be read on publish.",
        icon: finDone,
      });
    }
    if (upTab !== tab) onTab(upTab);
    setUploading(false);
    setUpFile(null);
  }

  return (
    <div ref={cardRef} className="scroll-mt-28 rounded-xl border border-border bg-card">
      <div className="flex flex-col gap-4 border-b border-border p-5">
        <Tabs value={tab} onValueChange={(v) => onTab(v as TabKey)}>
          <TabsList className="flex-wrap">
            <TabTrigger value="field-map" label="Field map" n={counts["field-map"]} />
            <TabTrigger value="list-columns" label="List Columns" n={counts["list-columns"]} />
            <TabTrigger value="dropdown" label="Dropdown Options" n={counts.dropdown} />
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-[48ch] text-sm text-muted-foreground">{active.blurb}</p>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(0);
                }}
                placeholder={
                  tab === "field-map"
                    ? "Search box name or description"
                    : tab === "list-columns"
                      ? "Search name, column or description"
                      : "Search rows"
                }
                className="h-9 w-[14rem] pl-8"
                aria-label="Search rows"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => setExportOpen(true)}>
              <Download /> Export
            </Button>
            {/* Upload a file back after editing it outside the UI — the escape
                hatch for large returns too big to edit row-by-row here. Field map
                only. Opens the same Upload dialog as Step 5 (add or replace). */}
            {tab === "field-map" && (
              <Button variant="outline" size="sm" onClick={openUpload} data-edit>
                <Upload /> Upload
              </Button>
            )}
            {tab === "dropdown" ? (
              <Button size="sm" onClick={addDropdownOption} data-edit>
                <Plus /> Add option
              </Button>
            ) : tab === "field-map" ? (
              // Add box builds a field-map box — a blank row inline (like Step 5's
              // Add row), not a popup.
              <Button size="sm" onClick={addBoxInline} data-edit>
                <Plus /> Add box
              </Button>
            ) : tab === "list-columns" ? (
              // Add column adds a record to the List Columns table — each row is a
              // column of a list box. Inline, no popup, no developer alert.
              <Button size="sm" onClick={addColumnInline} data-edit>
                <Plus /> Add column
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Persistent way back from the last bulk overwrite — stays until undone,
          dismissed, or replaced by any other edit, so a bulk change is never a
          dead end once the toast is gone. */}
      {lastBulk && lastBulk.key === key && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-attention-edge bg-attention-quiet px-4 py-2.5 text-[13px] text-attention-foreground">
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">{lastBulk.note}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              commit(lastBulk.prev);
              toast("Bulk change undone", { description: "The rows are back to how they were.", icon: finDone });
            }}
          >
            Undo
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setLastBulk(null)}>
            Dismiss
          </Button>
        </div>
      )}

      {/* Multi-box edit bar — appears once boxes are ticked, to change them all at
          once instead of one at a time. */}
      {tab === "field-map" && selected.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-brand bg-brand-quiet px-4 py-2.5 text-[13px] text-foreground">
          <span className="min-w-0 flex-1 font-medium">
            {selected.size} {selected.size === 1 ? "box" : "boxes"} selected
          </span>
          <Button size="sm" onClick={openBulkEdit}>
            <Pencil /> Edit {selected.size} {selected.size === 1 ? "box" : "boxes"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}

      {/* Filtered-to-incomplete indicator — the error is a red pop-up (fired when
          the filter turns on); this is just the neutral filter state, with a way
          back to all boxes, so it never reads as an error strip. */}
      {tab === "field-map" && showIncompleteOnly && fmIncompleteCount > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-2 text-[13px] text-muted-foreground">
          <ListFilter className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            Filtered to the {fmIncompleteCount} {fmIncompleteCount === 1 ? "box" : "boxes"} still
            missing required fields.
          </span>
          <Button size="sm" variant="outline" onClick={() => setShowIncompleteOnly(false)}>
            Show all boxes
          </Button>
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            {tab === "field-map" && (
              <TableHead scope="col" className="h-auto w-9 py-2.5 pl-5 align-bottom">
                <Checkbox
                  checked={allFilteredSelected ? true : someFilteredSelected ? "indeterminate" : false}
                  onCheckedChange={toggleAllFiltered}
                  aria-label="Select all filtered boxes"
                />
              </TableHead>
            )}
            {tab === "field-map" && (
              <TableHead scope="col" className="h-auto py-2.5 pl-2 align-bottom">
                <span className="block text-xs font-medium text-foreground">
                  <ConfidenceFilterHeader
                    active={confLevels}
                    onChange={(next) => {
                      setConfLevels(next);
                      setPage(0);
                    }}
                    counts={confCounts}
                  />
                </span>
              </TableHead>
            )}
            {active.columns.map((c, i) => (
              <TableHead key={c + i} scope="col" className={cn("h-auto py-2.5 align-bottom", i === 0 && tab !== "field-map" && "pl-5")}>
                {active.letters && active.letters[i] ? (
                  <span className="block text-[11px] font-normal text-muted-foreground/80" data-numeric>
                    {active.letters[i]}
                  </span>
                ) : null}
                {filterableCol(i) ? (
                  <ColumnFilterHeader
                    label={c}
                    facet={facets[i]}
                    active={colFilters[i] ?? EMPTY_SET}
                    onChange={(next) => setColFilter(i, next)}
                    className="text-xs font-medium text-foreground"
                  />
                ) : (
                  <span className="block text-xs font-medium text-foreground">{c}</span>
                )}
              </TableHead>
            ))}
            {/* Actions pinned to the right edge, so they stay in view as the
                wide box table scrolls sideways. */}
            <TableHead scope="col" className="sticky right-0 z-10 h-auto bg-card py-2.5 align-bottom text-xs text-muted-foreground shadow-[inset_1px_0_0_var(--border)]">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.length === 0 ? (
            <TableRow>
              <TableCell colSpan={active.columns.length + 1 + (tab === "field-map" ? 2 : 0)} className="py-10 text-center text-muted-foreground">
                {q ? (
                  "No rows match your search."
                ) : anyColFilter ? (
                  "No rows match your filters."
                ) : confLevels.size > 0 ? (
                  "No boxes at this confidence level."
                ) : (
                  /* Genuinely empty tab (no search/filter) — a led empty state, not
                     a bare line of text. */
                  <EmptyState
                    fin="idle"
                    title="No mapping yet"
                    description="Nothing is mapped on this tab yet."
                  />
                )}
              </TableCell>
            </TableRow>
          ) : (
            shown.map(({ r, i }) => {
              const isEdit = editing === i;
              const cells = isEdit ? draft : r;
              const incomplete = tab === "field-map" && rowIncomplete(cells);
              const missing = incomplete
                ? fmRequiredIdx.filter((ci) => (cells[ci] ?? "").trim() === "").map((ci) => active.columns[ci])
                : [];
              return (
                <TableRow key={i} data-state={isEdit || selected.has(i) ? "selected" : undefined}>
                  {tab === "field-map" && (
                    <TableCell className="w-9 pl-5">
                      <Checkbox
                        checked={selected.has(i)}
                        onCheckedChange={() => toggleRow(i)}
                        aria-label={`Select ${nameOf(i)}`}
                      />
                    </TableCell>
                  )}
                  {tab === "field-map" && (() => {
                    const sc = fieldMapConfidence(r);
                    return (
                      <TableCell className="pl-2">
                        <span className="flex flex-col items-start gap-1">
                          {sc ? (
                            <ConfidenceBadge
                              level={sc.level}
                              reason={sc.reason}
                              onClick={() => setConfIdx(i)}
                            />
                          ) : (
                            <span className="text-muted-foreground">–</span>
                          )}
                          {incomplete && (
                            <Badge
                              variant="destructive"
                              title={`Missing: ${missing.join(", ")}`}
                            >
                              <TriangleAlert className="size-3" aria-hidden />
                              Incomplete
                            </Badge>
                          )}
                        </span>
                      </TableCell>
                    );
                  })()}
                  {cells.map((cell, ci) => {
                    // The cell's editor matches its field type (the same read used
                    // by the multi-box editor): a boolean shows a Yes/No toggle, a
                    // *_date a date picker, an all-numeric column a number box, and
                    // everything else a text box — so a field can't be typed with a
                    // value its type wouldn't allow.
                    const kind = fieldKind(ci);
                    return (
                      <TableCell key={ci} className={cn(ci === 0 && tab !== "field-map" && "pl-5")}>
                        {kind === "boolean" ? (
                          // A boolean reads as a checkbox in both states, disabled
                          // until the row is being edited — like the is_active cell.
                          <Checkbox
                            checked={cell === "1"}
                            disabled={!isEdit}
                            onCheckedChange={(v) => setDraftCell(ci, v === true ? "1" : "0")}
                            aria-label={active.columns[ci]}
                          />
                        ) : kind === "enum" ? (
                          // A fixed-list column is a dropdown of its allowed values in
                          // both states, disabled until the row is being edited.
                          isEdit ? (
                            <EnumSelect
                              options={ENUM_BOX_COLUMNS[active.columns[ci]] ?? []}
                              value={cell}
                              onChange={(v) => setDraftCell(ci, v)}
                              label={active.columns[ci]}
                            />
                          ) : cell === "" ? (
                            <span className="text-muted-foreground">–</span>
                          ) : (
                            <span className="text-foreground" data-numeric={/^\d+$/.test(cell) ? "" : undefined}>
                              {cell}
                            </span>
                          )
                        ) : isEdit ? (
                          (() => {
                            // The name cell validates live (code-safe, unique, set),
                            // so a bad value is flagged as you type — not only via a
                            // toast when you hit Save.
                            const err = ci === nameIdx ? nameCellError(cell, editing) : null;
                            return (
                              <div className="flex min-w-[7rem] flex-col gap-1">
                                <Input
                                  type={kind === "date" ? "date" : kind === "number" ? "number" : "text"}
                                  inputMode={kind === "number" ? "decimal" : undefined}
                                  value={cell}
                                  onChange={(e) => setDraftCell(ci, e.target.value)}
                                  aria-invalid={err?.kind === "error" || undefined}
                                  aria-describedby={err ? `cell-err-${i}-${ci}` : undefined}
                                  className={cn(
                                    "h-8",
                                    kind === "date" ? "min-w-[9rem]" : "min-w-[7rem]",
                                    err?.kind === "warn" && "border-attention",
                                  )}
                                  aria-label={active.columns[ci]}
                                />
                                {err && (
                                  <span
                                    id={`cell-err-${i}-${ci}`}
                                    className={cn(
                                      "flex items-start gap-1 text-[11px] leading-tight",
                                      err.kind === "error"
                                        ? "text-risk-foreground"
                                        : "text-attention-foreground",
                                    )}
                                  >
                                    <TriangleAlert className="mt-px size-3 shrink-0" aria-hidden />
                                    {err.msg}
                                  </span>
                                )}
                              </div>
                            );
                          })()
                        ) : cell === "" ? (
                          <span className="text-muted-foreground">–</span>
                        ) : (
                          <span
                            className="text-foreground"
                            data-numeric={/^[\d.]+$/.test(cell) ? "" : undefined}
                            title={cell.length > 60 ? cell : undefined}
                          >
                            {cell.length > 60 ? cell.slice(0, 60) + "…" : cell}
                          </span>
                        )}
                      </TableCell>
                    );
                  })}
                  <TableCell className="sticky right-0 z-10 bg-card shadow-[inset_1px_0_0_var(--border)]">
                    <div className="flex items-center gap-0.5">
                      <RowAction icon={FileText} label={`View ${nameOf(i)}`} onClick={() => setViewIdx(i)} />
                      {isEdit ? (
                        <RowAction icon={Check} label="Save row" highlight onClick={saveEdit} />
                      ) : (
                        <RowAction icon={Pencil} label={`Edit ${nameOf(i)}`} onClick={() => startEdit(i)} />
                      )}
                      <RowAction icon={Copy} label={`Duplicate ${nameOf(i)}`} onClick={() => duplicate(i)} />
                      <RowAction icon={Trash2} label={`Delete ${nameOf(i)}`} onClick={() => setDeleteIdx(i)} />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border p-4 text-[13px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span data-numeric>
            {filtered.length === 0
              ? "0 of 0"
              : `${pageSafe * pageSize + 1}–${Math.min(pageSafe * pageSize + pageSize, filtered.length)} of ${filtered.length}`}
          </span>
          <label className="flex items-center gap-2">
            <span>Rows per page</span>
            <NativeSelect
              size="sm"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(0);
              }}
              aria-label="Rows per page"
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <NativeSelectOption key={n} value={n}>
                  {n}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          {dirty ? (
            <span className="text-attention-foreground" aria-live="polite">
              Unsaved changes
            </span>
          ) : null}
        </div>
        <Pager
          page={pageSafe + 1}
          pageCount={pageCount}
          onPageChange={(p) => setPage(p - 1)}
          always
        />
      </div>

      {/* View — where the box's values came from (the shared evidence design) */}
      <Drawer direction="right" open={viewIdx !== null} onOpenChange={(o) => !o && setViewIdx(null)}>
        <DrawerContent className="data-[vaul-drawer-direction=right]:sm:max-w-3xl">
          <DrawerHeader className="flex flex-row items-start justify-between gap-4 border-b border-border p-6 text-left sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Fin state="done" size={48} className="shrink-0 text-primary" decorative />
              <div className="flex min-w-0 flex-col gap-0.5">
                <DrawerTitle className="text-xl font-semibold text-foreground">
                  Where these values came from
                </DrawerTitle>
                <p className="text-[13px] text-muted-foreground">
                  The mapping on{" "}
                  <span className="font-medium text-foreground">{viewIdx !== null ? nameOf(viewIdx) : "this box"}</span>{" "}
                  — the form it reads from and the wording it carries.
                </p>
              </div>
            </div>
            <DrawerClose asChild>
              <button
                type="button"
                aria-label="Close"
                className="shrink-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="size-5" aria-hidden />
              </button>
            </DrawerClose>
          </DrawerHeader>
          <div className="flex-1 overflow-auto">
            <div className="flex w-full flex-col gap-6 p-6 sm:p-8">
              {viewIdx !== null &&
                boxEvidence(baseRows[viewIdx], active.columns, returnType).map((ev) => (
                  <BoxEvidenceSection key={ev.field} ev={ev} />
                ))}
              {viewIdx !== null && boxEvidence(baseRows[viewIdx], active.columns, returnType).length === 0 && (
                <p className="text-sm text-muted-foreground">No source detail has been recorded for this box yet.</p>
              )}
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      {/* How Fin scored a box — opened by clicking its confidence pill. Shows the
          level and Fin's "why", then the mapping signals it read, so the score is
          never a bare colour. */}
      <Drawer direction="right" open={confIdx !== null} onOpenChange={(o) => !o && setConfIdx(null)}>
        <DrawerContent className="data-[vaul-drawer-direction=right]:sm:max-w-lg">
          <DrawerHeader className="flex flex-row items-start justify-between gap-4 border-b border-border p-6 text-left sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Fin state="done" size={48} className="shrink-0 text-primary" decorative />
              <div className="flex min-w-0 flex-col gap-0.5">
                <DrawerTitle className="text-xl font-semibold text-foreground">
                  How I scored this
                </DrawerTitle>
                <p className="text-[13px] text-muted-foreground">
                  For <span className="font-medium text-foreground">{confIdx !== null ? nameOf(confIdx) : "this box"}</span>{" "}
                  — the signals behind its confidence.
                </p>
              </div>
            </div>
            <DrawerClose asChild>
              <button
                type="button"
                aria-label="Close"
                className="shrink-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="size-5" aria-hidden />
              </button>
            </DrawerClose>
          </DrawerHeader>
          <div className="flex-1 overflow-auto">
            {confIdx !== null &&
              (() => {
                const sc = fieldMapConfidence(baseRows[confIdx]);
                if (!sc) return null;
                const signals = fieldMapSignals(baseRows[confIdx]);
                return (
                  <div className="flex w-full flex-col gap-6 p-6 sm:p-8">
                    {/* the level and Fin's reason */}
                    <div className="flex flex-col gap-3 rounded-xl border border-border p-4">
                      <div className="flex items-center gap-2">
                        <ConfidenceBadge level={sc.level} />
                        <span className="text-sm font-medium text-foreground">confidence</span>
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">{sc.reason}</p>
                    </div>

                    {/* the concrete signals that set it */}
                    <div className="flex flex-col gap-3">
                      <h3 className="text-sm font-semibold text-foreground">What this is based on</h3>
                      <dl className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border">
                        {signals.map((s) => (
                          <div key={s.label} className="flex items-start gap-3 p-4">
                            <span
                              className={cn(
                                "mt-1.5 size-2 shrink-0 rounded-full",
                                s.state === "good"
                                  ? "bg-settled"
                                  : s.state === "partial"
                                    ? "bg-attention"
                                    : "bg-muted-foreground",
                              )}
                              aria-hidden
                            />
                            <div className="flex min-w-0 flex-col gap-0.5">
                              <dt className="text-[13px] text-muted-foreground">{s.label}</dt>
                              <dd className="text-sm text-foreground">{s.detail}</dd>
                            </div>
                          </div>
                        ))}
                      </dl>
                    </div>

                    {/* how the three levels are set — a short, honest legend */}
                    <div className="flex flex-col gap-3">
                      <h3 className="text-sm font-semibold text-foreground">How I set the level</h3>
                      <ul className="flex flex-col gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
                        <li className="flex items-start gap-2.5">
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-settled" aria-hidden />
                          <span>
                            <span className="font-medium text-foreground">High</span> — the mapping is
                            filled, with a description (and its formula, for a calculated box).
                          </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-attention" aria-hidden />
                          <span>
                            <span className="font-medium text-foreground">Medium</span> — mapped, but with
                            no description to confirm what it reports.
                          </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-risk" aria-hidden />
                          <span>
                            <span className="font-medium text-foreground">Low</span> — a calculated box
                            with no formula yet, so it can&apos;t compute.
                          </span>
                        </li>
                      </ul>
                    </div>

                    {/* a way through to where the box's values came from */}
                    <Button
                      type="button"
                      variant="outline"
                      className="w-fit gap-1.5"
                      onClick={() => {
                        const idx = confIdx;
                        setConfIdx(null);
                        setViewIdx(idx);
                      }}
                    >
                      Where these values came from
                      <ChevronRight className="size-4" aria-hidden />
                    </Button>
                  </div>
                );
              })()}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Delete — with a reason kept on the record */}
      <AlertDialog
        open={deleteIdx !== null}
        onOpenChange={(o) => {
          if (!o) {
            setDeleteIdx(null);
            setDeleteReason("");
          }
        }}
      >
        <AlertDialogContent className="gap-5 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <Trash2 className="size-8 shrink-0 text-destructive" aria-hidden />
              <AlertDialogTitle className="text-xl">
                Remove the {rowKind} &ldquo;{deleteIdx !== null ? nameOf(deleteIdx) : "this one"}&rdquo;?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              It&rsquo;s taken off this return when you save the step. The removal is written to the
              change history (the Audit log) — with the reason you give below — so a reviewer can
              always see what went and why.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="delete-reason" className="text-sm font-medium text-foreground">
              Reason <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="delete-reason"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder="e.g. not on the 2025 edition of the form"
            />
          </div>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Remove {rowKind}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Multi-box edit — set one or more fields across every selected box at once. */}
      <Dialog open={bulkEditOpen} onOpenChange={setBulkEditOpen}>
        <DialogContent className="gap-5 p-6 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Edit {selected.size} {selected.size === 1 ? "box" : "boxes"}
            </DialogTitle>
            <DialogDescription>
              Set one field on every selected box at once. Each box keeps its own name —
              only the field you pick changes. You can undo it afterwards.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <Select
              value={bulkAssign[0]?.col >= 0 ? String(bulkAssign[0].col) : undefined}
              onValueChange={(v) => {
                const ci = Number(v);
                // Picking a new field resets the value to that type's default, so a
                // boolean never carries a stale text value, and vice versa.
                setBulkAssign([{ col: ci, value: defaultFor(ci) }]);
              }}
            >
              <SelectTrigger className="w-[13rem] shrink-0">
                <SelectValue placeholder="Choose a field" />
              </SelectTrigger>
              <SelectContent>
                {bulkEditableCols.map(({ c, ci }) => (
                  <SelectItem key={ci} value={String(ci)}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* The value input matches the chosen field's type. */}
            {(() => {
              const col = bulkAssign[0]?.col ?? -1;
              const value = bulkAssign[0]?.value ?? "";
              const setVal = (nv: string) => setBulkAssign((list) => [{ ...list[0], value: nv }]);
              if (col < 0) {
                return (
                  <Input disabled placeholder="Choose a field first" className="flex-1" aria-label="New value" />
                );
              }
              const kind = fieldKind(col);
              if (kind === "enum") {
                return (
                  <EnumSelect
                    options={ENUM_BOX_COLUMNS[active.columns[col]] ?? []}
                    value={value}
                    onChange={setVal}
                    label="New value"
                    className="h-9 flex-1"
                  />
                );
              }
              if (kind === "boolean") {
                const on = value === "1";
                return (
                  <label className="flex h-9 flex-1 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-sm">
                    <Checkbox
                      checked={on}
                      onCheckedChange={(v) => setVal(v === true ? "1" : "0")}
                      aria-label="New value"
                    />
                    <span className="text-foreground">{on ? "Yes (1)" : "No (0)"}</span>
                  </label>
                );
              }
              if (kind === "date") {
                return (
                  <Input
                    type="date"
                    value={value}
                    onChange={(e) => setVal(e.target.value)}
                    className="flex-1"
                    aria-label="New value"
                  />
                );
              }
              if (kind === "number") {
                return (
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={value}
                    onChange={(e) => setVal(e.target.value)}
                    placeholder="New value (blank clears it)"
                    className="flex-1"
                    aria-label="New value"
                  />
                );
              }
              return (
                <Input
                  value={value}
                  onChange={(e) => setVal(e.target.value)}
                  placeholder="New value (blank clears it)"
                  className="flex-1"
                  aria-label="New value"
                />
              );
            })()}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button onClick={applyBulkEdit} disabled={!bulkAssign.some((a) => a.col >= 0)}>
              Apply to {selected.size} {selected.size === 1 ? "box" : "boxes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Uploading a file back into a tab — the same dialog as Step 5's Upload
          rules. The prototype doesn't parse the file. */}
      <Dialog
        open={uploading}
        onOpenChange={(open) => {
          setUploading(open);
          if (!open) setUpFile(null);
        }}
      >
        <DialogContent className="gap-6 p-6 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Upload boxes</DialogTitle>
            <DialogDescription>
              Upload a CSV or Excel file — the same formats Export produces, so there&rsquo;s no need
              to convert first. Choose whether to add the boxes to what&rsquo;s there or replace it.
              The file&rsquo;s contents aren&rsquo;t parsed in this prototype — they&rsquo;re read on publish.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-1">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-medium text-foreground">How to apply</legend>
              {(
                [
                  {
                    v: "add",
                    title: "Add to the existing boxes",
                    desc: `Keeps the current ${TAB_LABELS[upTab]} rows and adds the uploaded ones under them.`,
                  },
                  {
                    v: "replace",
                    title: "Replace with totally new boxes",
                    desc: `Removes all current ${TAB_LABELS[upTab]} rows first — only this set. You can undo it.`,
                  },
                ] as const
              ).map((o) => {
                const on = upMode === o.v;
                return (
                  <label
                    key={o.v}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-3",
                      on ? "border-brand bg-brand-quiet" : "border-border",
                    )}
                  >
                    <input
                      type="radio"
                      name="rules-upload-mode"
                      value={o.v}
                      checked={on}
                      onChange={() => setUpMode(o.v)}
                      className="mt-0.5 accent-brand"
                    />
                    <span>
                      <span className="block text-sm font-medium text-foreground">{o.title}</span>
                      <span className="block text-[13px] text-muted-foreground">{o.desc}</span>
                    </span>
                  </label>
                );
              })}
            </fieldset>

            <div className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-foreground">File</span>
              <input
                ref={upFileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  setUpFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" type="button" onClick={() => upFileRef.current?.click()}>
                  <Upload /> Choose file
                </Button>
                <span className="min-w-0 truncate text-[13px] text-muted-foreground">
                  {upFile ? upFile.name : "No file chosen"}
                </span>
              </div>
              <span className="text-[12px] text-muted-foreground">Accepts .csv, .xlsx or .xls.</span>
              {/* A ready-made sample so the uploader can see the expected format. */}
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] text-muted-foreground">
                Not sure of the format?
                <a
                  href="/samples/germany-vat-return-boxes-sample.csv"
                  download="germany-vat-return-boxes-sample.csv"
                  className="inline-flex items-center gap-1 font-medium text-primary underline-offset-2 hover:underline"
                >
                  <Download className="size-3.5" aria-hidden /> Download a sample CSV
                </a>
              </p>
            </div>

            {upMode === "replace" && (
              <div className="flex items-start gap-2.5 rounded-lg border border-attention-edge bg-attention-quiet px-4 py-3 text-[13px] leading-relaxed text-attention-foreground">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  All current {TAB_LABELS[upTab].toLowerCase()} rows will be removed, and the other
                  sets left as they are. You can undo it from the confirmation.
                </span>
              </div>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button onClick={confirmUpload} disabled={!upFile}>
              {upMode === "replace" ? "Replace boxes" : "Add boxes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Export — pick a format (CSV or Excel) before the download fires. CSV
          downloads a real sample pulled from the Germany box database (3 rows,
          public/samples); Excel is still acknowledged with a toast. */}
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="gap-6 p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Export {TAB_LABELS[tab].toLowerCase()}</DialogTitle>
            <DialogDescription>
              Choose a format for the {active.rows.length} {TAB_LABELS[tab].toLowerCase()} rows in
              view.
            </DialogDescription>
          </DialogHeader>
          <fieldset className="flex flex-col gap-2 py-1">
            <legend className="sr-only">Export format</legend>
            {(
              [
                { v: "csv", title: "CSV file", desc: "Comma-separated — opens anywhere.", icon: FileText },
                { v: "excel", title: "Excel file", desc: "An .xlsx workbook.", icon: FileSpreadsheet },
              ] as const
            ).map((o) => {
              const on = exportFormat === o.v;
              return (
                <label
                  key={o.v}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg border p-3",
                    on ? "border-brand bg-brand-quiet" : "border-border",
                  )}
                >
                  <input
                    type="radio"
                    name="rules-export-format"
                    value={o.v}
                    checked={on}
                    onChange={() => setExportFormat(o.v)}
                    className="accent-brand"
                  />
                  <o.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span>
                    <span className="block text-sm font-medium text-foreground">{o.title}</span>
                    <span className="block text-[13px] text-muted-foreground">{o.desc}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button
              onClick={() => {
                setExportOpen(false);
                if (exportFormat === "csv") {
                  // Prototype: download a genuine sample taken from the Germany box DB.
                  const a = document.createElement("a");
                  a.href = "/samples/germany-vat-return-boxes-sample.csv";
                  a.download = "germany-vat-return-boxes-sample.csv";
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  toast("Downloading CSV sample…", {
                    icon: finWorking,
                    description: "3 rows from the Germany box database.",
                  });
                } else {
                  toast("Exporting Excel…", { icon: finWorking });
                }
              }}
            >
              <Download /> Export {exportFormat === "csv" ? "CSV" : "Excel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Incomplete-box gate — Continue can't send a half-filled mapping for
          approval. Rather than a bare toast, this modal names each incomplete box
          and the exact fields it's missing, and jumps the expert straight to them. */}
      <Dialog open={incompleteOpen} onOpenChange={setIncompleteOpen}>
        <DialogContent className="gap-5 p-6 sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={36} className="shrink-0 text-primary" decorative />
              <DialogTitle className="text-xl">
                {fmIncompleteCount} {fmIncompleteCount === 1 ? "box is" : "boxes are"} missing required fields
              </DialogTitle>
            </div>
            <DialogDescription className="text-[15px] leading-relaxed">
              Every box must carry all its required fields before this step can go for
              approval. Here&rsquo;s what&rsquo;s still empty — fill these, then continue.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex max-h-[18rem] flex-col gap-2.5 overflow-auto">
            {incompleteBoxes.map((b) => (
              <li key={b.index} className="rounded-lg border border-border bg-background p-3">
                <div className="flex items-center gap-2">
                  <TriangleAlert className="size-4 shrink-0 text-risk" aria-hidden />
                  <span className="font-medium text-foreground" data-numeric>
                    {b.name}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="text-xs text-muted-foreground">Missing:</span>
                  {b.missing.map((f) => (
                    <Badge key={f} variant="destructive" className="font-normal" data-numeric>
                      {f}
                    </Badge>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button
              onClick={() => {
                // Switch to the field map, then let the reveal effect filter to the
                // incomplete boxes and scroll them into view.
                onTab("field-map");
                setPendingReveal((n) => n + 1);
                setIncompleteOpen(false);
              }}
            >
              Take me to the fields <ArrowRight />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TabTrigger({ value, label, n }: { value: string; label: string; n: number }) {
  return (
    <TabsTrigger value={value} className="gap-1.5">
      {label}
      <Badge
        variant="secondary"
        className="h-4 min-w-4 justify-center rounded-full px-1 text-[10px] leading-none"
        data-numeric
      >
        {n}
      </Badge>
    </TabsTrigger>
  );
}

/* ── "Where these values came from" — the shared evidence design (as Step 3) ─── */

type BoxEvidence = {
  field: string;
  source: { label: string; url?: string; authority: string; locator?: string };
  quote?: string;
  mono?: boolean;
  context?: string;
  facts?: { label: string; value: string }[];
};

/* Turn one real box row into evidence cards: the official form it reads from
   (the source — bold + underlined), its exact wording, the calculation, and its
   format flags. Everything is the box's own data; nothing is invented. */
function boxEvidence(row: string[], columns: string[], returnType: string): BoxEvidence[] {
  const val = (c: string) => row[columns.indexOf(c)] ?? "";
  const src = FORM_SOURCE[returnType];
  const formSource = (locator?: string): BoxEvidence["source"] =>
    src
      ? { label: `${src.code} — ${src.title}`, url: src.url, authority: src.authority, locator }
      : { label: "Germany box database", authority: "Fintua Comply · box mapping", locator };
  const out: BoxEvidence[] = [];

  const desc = val("return_box_description");
  const local = val("return_box_description_local_language");
  if (desc || local) {
    const locator = val("page_reference") || (val("position_nr") ? `Position ${val("position_nr")}` : undefined);
    out.push({
      field: "What the box reports",
      source: formSource(locator),
      quote: desc || local,
      context: desc && local ? `Local wording — ${local}` : val("info_note") || undefined,
    });
  }

  if (val("is_calculated") === "1" && val("calculation")) {
    out.push({
      field: "How it's calculated",
      source: formSource(val("calculation_order") ? `Calculation order ${val("calculation_order")}` : undefined),
      quote: val("calculation"),
      mono: true,
      context: "Computed, not entered by the filer.",
    });
  }

  const facts: { label: string; value: string }[] = (
    [
      ["Data type", val("data_type")],
      ["Return box value", val("return_box_value")],
      [
        "Rounded",
        val("is_rounded") === "1"
          ? `Yes${val("rounding_method") ? ` · method ${val("rounding_method")}` : ""}`
          : val("is_rounded") === "0"
            ? "No"
            : "",
      ],
      ["Active", val("is_active") === "1" ? "Yes" : val("is_active") === "0" ? "No" : ""],
      ["Position", val("position_nr")],
    ] as [string, string][]
  )
    .filter(([, v]) => v)
    .map(([label, value]) => ({ label, value }));
  if (facts.length) {
    out.push({ field: "Format & flags", source: formSource(), facts });
  }

  return out;
}

function BoxEvidenceSection({ ev }: { ev: BoxEvidence }) {
  const [showContext, setShowContext] = React.useState(false);
  return (
    <section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-6">
      <h3 className="text-sm font-semibold text-primary">{ev.field}</h3>
      {ev.source.url ? (
        <a
          href={ev.source.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-fit items-center gap-2 rounded-sm text-lg font-semibold text-primary underline underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <FileText className="size-5 shrink-0" aria-hidden />
          {ev.source.label}
          <ArrowUpRight className="size-5 shrink-0" aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : (
        <span className="inline-flex w-fit items-center gap-2 text-lg font-semibold text-foreground">
          <FileText className="size-5 shrink-0" aria-hidden />
          {ev.source.label}
        </span>
      )}
      <p className="text-[13px] text-muted-foreground">{ev.source.authority}</p>

      {ev.source.locator && (
        <p className="inline-flex w-fit items-center gap-1.5 rounded-md bg-muted/70 px-2 py-1 text-[12px] font-medium text-muted-foreground">
          <FileText className="size-3.5 shrink-0" aria-hidden />
          {ev.source.locator}
        </p>
      )}

      {ev.facts ? (
        <dl className="mt-1 grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg bg-muted/50 p-4 ring-1 ring-inset ring-border/60">
          {ev.facts.map((f) => (
            <div key={f.label} className="flex flex-col gap-0.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{f.label}</dt>
              <dd className="text-sm font-medium text-foreground" data-numeric>
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="mt-1 rounded-lg bg-muted/50 p-4 ring-1 ring-inset ring-border/60">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Quoted from the source</p>
          <p className={cn("mt-2 leading-relaxed text-foreground", ev.mono ? "font-mono text-[12px] break-words" : "text-[15px] font-medium")}>
            {ev.quote}
          </p>
        </div>
      )}

      {ev.context && (
        <>
          <button
            type="button"
            onClick={() => setShowContext((v) => !v)}
            aria-expanded={showContext}
            className="inline-flex w-fit items-center gap-2 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <MoreHorizontal className="size-4" aria-hidden />
            {showContext ? "Hide context" : "Show in context"}
          </button>
          {showContext && (
            <p className="rounded-lg bg-muted/40 p-3 text-[13px] leading-relaxed text-muted-foreground">{ev.context}</p>
          )}
        </>
      )}
    </section>
  );
}

/* ── Add a box — the dialog behind "Add a box on this page" / "Add box" ──────── */

/* The box region drawn on the page (a rectangle in percent of the page, like a
   crop). Used both on the live page in the viewer and inside the Add-a-box
   position picker; the corner handles mark (x1,y1) and (x2,y2). */
function CoordRect({ rect, label }: { rect: BoxRect; label?: string }) {
  const r = normRect(rect);
  const handle =
    "absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary shadow";
  return (
    <span
      className="pointer-events-none absolute z-10 rounded-sm border-2 border-primary bg-primary/15"
      style={{
        left: `${r.x1}%`,
        top: `${r.y1}%`,
        width: `${r.x2 - r.x1}%`,
        height: `${r.y2 - r.y1}%`,
      }}
      aria-hidden
    >
      <span className={cn(handle, "left-0 top-0")} />
      <span className={cn(handle, "left-full top-full")} />
      {label && (
        <span
          className="absolute bottom-full left-0 mb-0.5 whitespace-nowrap rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground shadow"
          data-numeric
        >
          {label}
        </span>
      )}
    </span>
  );
}

/* The box-region picker: drag a rectangle over the page preview to mark the box
   — like a crop — or type the X1 / Y1 / X2 / Y2 coordinates. Both stay in sync;
   coordinates are a percent of the page, so the rectangle lines up with the one
   shown on the live form. */
function BoxPositionField({
  page,
  pos,
  onChange,
}: {
  page: AnnPage;
  pos: BoxRect | null;
  onChange: (r: BoxRect) => void;
}) {
  const surfaceRef = React.useRef<HTMLDivElement>(null);
  // While a drag is in progress we hold the fixed corner the rectangle grows from.
  const drawing = React.useRef(false);
  const start = React.useRef<{ x: number; y: number } | null>(null);

  // The paper is scaled to fit the available crop area (same approach as the page
  // viewer's FitAnnotatedPage), so the whole page is visible and large. The drag
  // surface sits on the scaled box, so pointer→percent math stays correct.
  const REF_WIDTH = 672; // 42rem — the width the annotated layout was tuned at
  const fitRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [fit, setFit] = React.useState({ scale: 1, w: REF_WIDTH, h: 0 });

  React.useLayoutEffect(() => {
    const box = fitRef.current;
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
  }, [page]);

  // Pointer → page fraction, as a whole-percent point clamped to the page.
  function pointFromEvent(e: React.PointerEvent): { x: number; y: number } | null {
    const el = surfaceRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: clampPct(((e.clientX - rect.left) / rect.width) * 100),
      y: clampPct(((e.clientY - rect.top) / rect.height) * 100),
    };
  }

  // One cell per coordinate — edits keep the other three, so you can nudge a
  // single edge after drawing the crop.
  function setCoord(key: keyof BoxRect, value: number) {
    const base = pos ?? { x1: 0, y1: 0, x2: 0, y2: 0 };
    onChange({ ...base, [key]: clampPct(value) });
  }

  const fields: { key: keyof BoxRect; label: string }[] = [
    { key: "x1", label: "X1 %" },
    { key: "y1", label: "Y1 %" },
    { key: "x2", label: "X2 %" },
    { key: "y2", label: "Y2 %" },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div ref={fitRef} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        <div
          ref={surfaceRef}
          style={{ width: fit.w, height: fit.h }}
          className="relative overflow-hidden rounded-lg border border-border bg-white shadow-sm"
        >
          <div
            ref={contentRef}
            style={{ width: REF_WIDTH, transform: `scale(${fit.scale})`, transformOrigin: "top left" }}
            className="pointer-events-none absolute left-0 top-0 select-none"
          >
            <AnnotatedPaperPage page={page} showBoxes base={11} />
          </div>
          {pos && <CoordRect rect={pos} />}

          {/* drag surface — press and drag to draw the rectangle; dragging again
              redraws it from the new starting corner. */}
          <div
            className="absolute inset-0 cursor-crosshair touch-none"
          onPointerDown={(e) => {
            const p = pointFromEvent(e);
            if (!p) return;
            drawing.current = true;
            start.current = p;
            e.currentTarget.setPointerCapture(e.pointerId);
            onChange({ x1: p.x, y1: p.y, x2: p.x, y2: p.y });
          }}
          onPointerMove={(e) => {
            if (!drawing.current || !start.current) return;
            const p = pointFromEvent(e);
            if (!p) return;
            onChange({ x1: start.current.x, y1: start.current.y, x2: p.x, y2: p.y });
          }}
          onPointerUp={(e) => {
            if (drawing.current && start.current) {
              const p = pointFromEvent(e);
              if (p) onChange(normRect({ x1: start.current.x, y1: start.current.y, x2: p.x, y2: p.y }));
            }
            drawing.current = false;
            start.current = null;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {}
          }}
          onPointerCancel={() => {
            drawing.current = false;
            start.current = null;
          }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        {fields.map(({ key, label }) => (
          <div key={key} className="flex flex-col gap-1">
            <Label htmlFor={`box-${key}`} className="text-xs text-muted-foreground">
              {label}
            </Label>
            <Input
              id={`box-${key}`}
              type="number"
              min={0}
              max={100}
              className="h-10 w-20 text-base"
              data-numeric
              value={pos?.[key] ?? ""}
              onChange={(e) => setCoord(key, Number(e.target.value) || 0)}
            />
          </div>
        ))}
        <span className="pb-1.5 text-xs text-muted-foreground">Drag a rectangle over the area, like a crop — drag again to redraw. Or type the X1 / Y1 / X2 / Y2 percentages.</span>
      </div>
    </div>
  );
}

function AddBoxDialog({
  open,
  pages,
  defaultPage,
  onClose,
  onAdd,
}: {
  open: boolean;
  pages: AnnPage[];
  defaultPage: number | null;
  onClose: () => void;
  onAdd: (b: { name: string; description: string; page: number | null; pos: BoxRect | null }) => void;
}) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [page, setPage] = React.useState<number | null>(defaultPage);
  const [pos, setPos] = React.useState<BoxRect | null>(defaultPage !== null ? DEFAULT_RECT : null);

  // Reset the form each time the dialog opens (render-time pattern, not an effect).
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName("");
      setDescription("");
      setPage(defaultPage);
      setPos(defaultPage !== null ? DEFAULT_RECT : null);
    }
  }

  const valid = /^[A-Za-z0-9_]+$/.test(name.trim());

  // Placement (page + coordinates) only when the dialog is opened from the form
  // card above (a page is pre-selected). From the tables it's a plain add — name
  // and description — and the box is placed on the form from the page viewer.
  const showPlacement = defaultPage !== null;

  // Choosing a page gives it a default centre rectangle to adjust; "No page" clears it.
  function choosePage(i: number | null) {
    setPage(i);
    setPos(i === null ? null : (pos ?? DEFAULT_RECT));
  }

  const nameField = (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="add-box-name">Box name</Label>
      <Input
        id="add-box-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. box_99"
      />
      <span className="text-xs text-muted-foreground">As the return names it — letters, numbers and underscores.</span>
    </div>
  );
  const descField = (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="add-box-desc">Description</Label>
      <Input
        id="add-box-desc"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What the box reports"
      />
      <span className="text-xs text-muted-foreground">Optional. You can fill in the rest of its columns in the field map.</span>
    </div>
  );
  const submit = () =>
    onAdd({ name: name.trim(), description: description.trim(), page, pos: page !== null ? pos : null });

  // Placed from the form card: a near-full-page modal so the form is large and
  // readable (boxes and all), with the big crop surface on the left and the
  // naming + page controls in a side rail — mirrors the page viewer.
  if (showPlacement) {
    return (
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="flex h-[96vh] w-[calc(100%-2rem)] max-w-[94rem] flex-col gap-0 overflow-hidden p-0 sm:max-w-[94rem]">
          <DialogHeader className="space-y-1 border-b border-border p-4 pr-12 text-left">
            <DialogTitle className="text-primary">Add a box</DialogTitle>
            <DialogDescription>
              Draw the box and name it. It joins the field map, unsaved until you save.
            </DialogDescription>
          </DialogHeader>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
            {/* big crop surface — scaled to fit so the whole page is visible */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-muted/40 p-6">
              {page !== null ? (
                <BoxPositionField key={page} page={pages[page]} pos={pos} onChange={setPos} />
              ) : (
                <div className="grid h-full place-items-center">
                  <p className="rounded-lg border border-dashed border-border bg-background p-4 text-sm text-muted-foreground">
                    Pick a page in the rail to place the box, or leave it off the form.
                  </p>
                </div>
              )}
            </div>

            {/* rail */}
            <aside className="flex w-full flex-col overflow-hidden border-t border-border md:w-[22rem] md:border-l md:border-t-0">
              <div className="flex flex-1 flex-col gap-5 overflow-auto p-5">
                {nameField}
                {descField}
                {pages.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <Label>Where on the form</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {pages.map((p, i) => (
                        <PageChoice key={p.n} selected={page === i} dimmed={page === null} onClick={() => choosePage(i)} title={`Page ${p.n}`} sub={p.code} />
                      ))}
                      <PageChoice selected={page === null} onClick={() => choosePage(null)} title="No page" sub="Not on the form" />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 border-t border-border p-4">
                <Button variant="ghost" onClick={onClose}>
                  Cancel
                </Button>
                <Button disabled={!valid} onClick={submit}>
                  Add box
                </Button>
              </div>
            </aside>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Added from a table: a plain name + description dialog — the box is placed on
  // the form later from the page viewer.
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-primary">Add a box</DialogTitle>
          <DialogDescription>
            Name the box. It joins the field map, unsaved until you save.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {nameField}
          {descField}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!valid} onClick={submit}>
            Add box
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PageChoice({
  selected,
  dimmed = false,
  onClick,
  title,
  sub,
}: {
  selected: boolean;
  dimmed?: boolean;
  onClick: () => void;
  title: string;
  sub: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-start gap-0.5 rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "border-brand-edge bg-brand-quiet" : "border-border hover:bg-muted",
        // While "No page" is chosen nothing is placed on the form, so the pages read
        // as greyed-out until one is picked (hover restores them — they stay clickable).
        dimmed && !selected && "border-dashed bg-muted/30 opacity-55 hover:opacity-100",
      )}
    >
      <span className="flex items-center gap-1 text-sm font-medium text-foreground">
        {title}
        {selected && <Check className="size-3.5 text-primary" aria-hidden />}
      </span>
      <span className="text-[11px] text-muted-foreground" data-numeric>
        {sub}
      </span>
    </button>
  );
}

/* A dropdown bound to a fixed list of options (ENUM_BOX_COLUMNS), used in both the
   inline cell editor and the multi-box editor. A "None" item clears the cell —
   Radix forbids an empty item value, so it rides a sentinel. */
const ENUM_NONE = "__none__";
function EnumSelect({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
  className?: string;
}) {
  return (
    <Select
      value={value === "" ? undefined : value}
      onValueChange={(v) => onChange(v === ENUM_NONE ? "" : v)}
    >
      <SelectTrigger className={cn("h-8 min-w-[9rem]", className)} aria-label={label}>
        <SelectValue placeholder="Choose…" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ENUM_NONE}>None</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o} data-numeric={/^\d+$/.test(o) ? "" : undefined}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function RowAction({
  icon: Icon,
  label,
  onClick,
  highlight,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  highlight?: boolean;
}) {
  return (
    <Button
      variant={highlight ? "default" : "ghost"}
      size="icon-sm"
      aria-label={label}
      className={highlight ? undefined : "text-muted-foreground hover:text-foreground"}
      onClick={onClick}
    >
      <Icon className="size-3.5" />
    </Button>
  );
}
