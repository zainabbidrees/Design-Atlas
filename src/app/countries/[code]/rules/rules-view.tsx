"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Pencil,
  Copy,
  Rows3,
  Trash2,
  Plus,
  Search,
  Download,
  Upload,
  Columns3,
  Maximize2,
  Check,
  X,
  ArrowUpRight,
  MoreHorizontal,
  TriangleAlert,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/pager";
import { StableHeight } from "@/components/stable-height";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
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
  isFilterable,
  matchesColumnFilters,
} from "@/components/column-filter";
import { useWizardData, applyOverlay } from "@/lib/wizard-data";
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
  MANDATORY_COLUMNS,
  MANDATORY_ROWS,
  DROPDOWN_COLUMNS,
  DROPDOWN_ROWS,
} from "./tables-data";
import { columnLetter } from "../build/rule-sheet";
import type { ColumnType } from "../build/use-rule-edits";

type Country = { code: string; name: string };

/* What a column the expert adds holds — shown under its name so a reader knows
   what Comply will store there. Mirrors the Step-5 "Add column" dialog. */
const TYPE_LABELS: Record<ColumnType, string> = {
  text: "Text",
  number: "Number",
  boolean: "True / false",
  date: "Date",
};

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

/* The agent annotating the form as the step opens — the same shared AgentWorking
   view as Steps 1 and 2 (Fin cycles thinking → working → done, a progress bar
   fills, each subtask carries its own state), with this step's own copy. */
const RULES_PHASES: WorkPhase[] = [
  { state: "thinking", label: "Reading each form page by page…", to: 40 },
  { state: "working", label: "Mapping numbered boxes to the field map…", to: 85 },
  { state: "done", label: "Done — ready for your review.", to: 100 },
];
const RULES_SUBTASKS = ["Form boxes", "Field-map matches"];

type TabKey = "field-map" | "list-columns" | "dropdown" | "mandatory";

/* The box-mapping tabs by their display name — used in the Upload dialog's copy. */
const TAB_LABELS: Record<TabKey, string> = {
  "field-map": "Field map",
  "list-columns": "List Columns",
  dropdown: "Dropdown Options",
  mandatory: "Mandatory fields",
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
  // A row open for editing with empty required cells (reported up by the box
  // table). Every field is required, but this no longer blocks Continue — a
  // return with no form has its boxes filled in by hand, so it's a warning shown
  // in the approve dialog, and the expert can continue and come back to it.
  const [rowIncomplete, setRowIncomplete] = React.useState(false);
  const [approveOpen, setApproveOpen] = React.useState(false);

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
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold text-foreground">Form Annotations &amp; Return Boxes</h2>
              </div>

              {/* Return type picker */}
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="return-type" className="text-sm text-muted-foreground">
                  Return type
                </label>
                <Select value={returnType} onValueChange={setReturnType}>
                  <SelectTrigger id="return-type" className="w-[16rem]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {returnTypes.map((rt) => (
                      <SelectItem key={rt} value={rt}>
                        {rt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                onIncomplete={setRowIncomplete}
              />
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
              <Button onClick={() => setApproveOpen(true)}>
                Continue <ArrowRight />
              </Button>

              <AlertDialog open={approveOpen} onOpenChange={setApproveOpen}>
                <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                  <AlertDialogHeader className="gap-3">
                    <div className="flex items-center gap-3">
                      <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
                      <AlertDialogTitle className="text-xl">
                        Send {country.name}&rsquo;s box mapping for approval?
                      </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-[15px] leading-relaxed">
                      Sends this step&rsquo;s annotations and box mapping to your reviewer, then
                      continues to Tax Rules Generation.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  {/* A row left open with empty cells is a warning, not a block —
                      a return with no form has its boxes filled in by hand, so the
                      expert can continue and finish it before publish. */}
                  {rowIncomplete && (
                    <div className="flex items-start gap-2.5 rounded-lg border border-attention-edge bg-attention-quiet px-4 py-3 text-[13px] leading-relaxed text-attention-foreground">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span>
                        A box still has empty fields. Every field is required before{" "}
                        {country.name} is published — you can continue now and finish it later.
                      </span>
                    </div>
                  )}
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
                          summary: `Form annotations & box mapping for ${country.name}`,
                          viewHref: `/countries/${country.code}/rules?view`,
                          returnHref: `/countries/${country.code}/rules`,
                        });
                        toast.success("Sent for approval", {
                          description: `Box mapping · ${country.name}`,
                          icon: finDone,
                        });
                      }}
                    >
                      <Link href={`/countries/${country.code}/build`}>Confirm</Link>
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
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
          <span className="text-muted-foreground">{form ? form.docTitle : "No official PDF retrieved"}</span>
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
                {groups.map((g, i) => (
                  <TabsTrigger key={g.id} value={String(i)} className="gap-1.5">
                    {g.role ?? g.title}
                    {g.addedManually && (
                      <Badge
                        variant="secondary"
                        className="h-4 rounded-full px-1.5 text-[10px] leading-none"
                      >
                        Added manually
                      </Badge>
                    )}
                  </TabsTrigger>
                ))}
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

const PAGE_SIZE = 10;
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
  // Reports up when a row is open for editing with empty required cells, so the
  // footer's Continue can hold until the row is filled in.
  onIncomplete: (v: boolean) => void;
}) {
  const [filter, setFilter] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [confLevels, setConfLevels] = React.useState<Set<Confidence>>(new Set());
  const [editing, setEditing] = React.useState<number | null>(null);
  const [draft, setDraft] = React.useState<string[]>([]);
  const [deleteIdx, setDeleteIdx] = React.useState<number | null>(null);
  const [deleteReason, setDeleteReason] = React.useState("");
  const [viewIdx, setViewIdx] = React.useState<number | null>(null);
  // Row selection (Mandatory fields tab) — a set of baseRows indices.
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  // Per-column value filters, keyed by column index (reset when the view changes).
  const [colFilters, setColFilters] = React.useState<Record<number, Set<string>>>({});
  // The "apply this row to all filtered rows" confirm.
  const [applyOpen, setApplyOpen] = React.useState(false);
  // Uploading a file back into a tab — add under what's there, or replace the tab.
  // The prototype doesn't parse the file (the counterpart to Export CSV).
  const [uploading, setUploading] = React.useState(false);
  const [upTab, setUpTab] = React.useState<TabKey>("field-map");
  const [upMode, setUpMode] = React.useState<"add" | "replace">("add");
  const [upFile, setUpFile] = React.useState<File | null>(null);
  const upFileRef = React.useRef<HTMLInputElement>(null);
  // Columns the expert adds on the List Columns tab — name, type, and the value
  // every row gets. Keyed by return type; only the List Columns tab can add them.
  const [addedCols, setAddedCols] = React.useState<
    Record<string, { name: string; type: ColumnType; value: string }[]>
  >({});
  const [addingCol, setAddingCol] = React.useState(false);
  const [colName, setColName] = React.useState("");
  const [colType, setColType] = React.useState<ColumnType>("text");
  const [colValue, setColValue] = React.useState("");

  const counts: Record<TabKey, number> = {
    "field-map": (FIELD_MAP_BY_RETURN[returnType] ?? []).length,
    "list-columns": (LIST_COLUMNS_ROWS[returnType] ?? []).length,
    dropdown: (DROPDOWN_ROWS[returnType] ?? []).length,
    mandatory: Object.values(MANDATORY_ROWS).flat().length,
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
      // Columns the expert added land at the end, each with its given value in
      // every row — the same shape the saved overrides carry (see addColumnNow).
      const extra = addedCols[returnType] ?? [];
      return {
        columns: [...keepIdx.map((i) => LIST_COLUMNS_COLUMNS[i]), ...extra.map((c) => c.name)],
        rows: allRows.map((r) => [...keepIdx.map((i) => r[i]), ...extra.map((c) => c.value)]),
        blurb: allRows.length
          ? `${allRows.length} list columns for ${returnType} — the columns a return's list rows carry.`
          : `No list columns for ${returnType}. Add one if this return needs a list.`,
      };
    }
    if (tab === "mandatory") {
      // Mandatory template fields are shown in full — every group's fields at
      // once, not filtered by the return type picked in the dropdown. Each row's
      // return_type_group column names its group (VAT Related Returns, Intrastat
      // Dispatches, Intrastat Arrivals, One Stop Shop Returns).
      const allRows = Object.values(MANDATORY_ROWS).flat();
      // is_active is a backend flag — not shown here, so drop it alongside the
      // confidential id/date columns.
      const keepIdx = keptColumnIdx(MANDATORY_COLUMNS).filter((i) => MANDATORY_COLUMNS[i] !== "is_active");
      return {
        columns: keepIdx.map((i) => MANDATORY_COLUMNS[i]),
        rows: allRows.map((r) => keepIdx.map((i) => r[i])),
        blurb: `${allRows.length} mandatory template fields across all return-type groups.`,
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
    setSelected(new Set());
    setColFilters({});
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

  // A row open for editing with one or more empty cells (the is_active checkbox
  // is never "empty") — every field is required, so Continue waits on it.
  const editIncomplete =
    editing !== null && draft.some((c, ci) => ci !== isActiveIdx && c.trim() === "");
  React.useEffect(() => {
    onIncomplete(editIncomplete);
  }, [editIncomplete, onIncomplete]);
  // Clear the gate when this card unmounts (tab/return-type swap mounts a fresh one).
  React.useEffect(() => () => onIncomplete(false), [onIncomplete]);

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
  const filterableCol = (ci: number) => ci !== isActiveIdx && isFilterable(facets[ci]);
  const filtered = baseRows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => !q || r.some((c) => c.toLowerCase().includes(q)))
    .filter(({ r }) => tab !== "field-map" || matchesConfidence(fieldMapConfidence(r), confLevels))
    .filter(({ r }) => matchesColumnFilters(r, colFilters));
  const anyColFilter = Object.values(colFilters).some((s) => s.size > 0);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, pageCount - 1);
  const shown = filtered.slice(pageSafe * PAGE_SIZE, pageSafe * PAGE_SIZE + PAGE_SIZE);

  function commit(next: string[][]) {
    setOverrides((o) => ({ ...o, [key]: next }));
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
  function confirmDelete() {
    if (deleteIdx === null) return;
    const name = nameOf(deleteIdx);
    commit(baseRows.filter((_, idx) => idx !== deleteIdx));
    if (editing === deleteIdx) setEditing(null);
    setDeleteIdx(null);
    setDeleteReason("");
    toast(`${name} removed`, { description: "It leaves the field map when you save.", icon: finDone });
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

  // The rows "Apply to all filtered" would write to — every filtered row but the
  // one being edited (which is the source).
  const applyTargets = editing === null ? [] : filtered.filter(({ i }) => i !== editing);

  /** Copies the row being edited into every other filtered row, keeping each
   *  row's own name so they stay distinct. The edit itself is saved too. */
  function applyToFiltered() {
    if (editing === null) return;
    const source = draft;
    const targets = new Set(applyTargets.map(({ i }) => i));
    const prev = baseRows;
    const next = baseRows.map((r, idx) => {
      if (idx === editing) return source;
      if (!targets.has(idx)) return r;
      return r.map((cell, ci) => (ci === nameIdx ? cell : (source[ci] ?? cell)));
    });
    commit(next);
    setEditing(null);
    setApplyOpen(false);
    const n = targets.size;
    toast.success(`Applied to ${n} ${n === 1 ? "row" : "rows"}`, {
      description: "The filtered rows now match this one — each keeps its own name.",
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

  /* Adds a column to the List Columns table — the same flow as Step 5: it lands
     at the end with the value given in every row, and the developer is alerted
     since Comply's database needs the column before rules can use it. */
  function addColumnNow() {
    const name = colName.trim();
    if (!name) return;
    const letter = columnLetter(active.columns.length);
    const extra = addedCols[returnType] ?? [];
    setAddedCols((m) => ({ ...m, [returnType]: [...extra, { name, type: colType, value: colValue }] }));
    // Widen any saved edits for this view so their cell count keeps matching the
    // columns (unedited rows get the new cell from `active` on the next render).
    setOverrides((o) => (key in o ? { ...o, [key]: o[key].map((r) => [...r, colValue]) } : o));
    toast(`${name} added as column ${letter}`, {
      description: `Developer alerted to add ${name} to the List Columns sheet. Comply's database needs the column before rules can use it.`,
      icon: finDone,
    });
    setAddingCol(false);
    setColName("");
    setColType("text");
    setColValue("");
  }

  // Row selection (Mandatory fields tab).
  function toggleSelected(i: number, on: boolean) {
    setSelected((s) => {
      const next = new Set(s);
      if (on) next.add(i);
      else next.delete(i);
      return next;
    });
  }
  function selectAllRows() {
    setSelected(new Set(baseRows.map((_, i) => i)));
  }
  function confirmSelected() {
    const n = selected.size;
    toast.success(`${n} mandatory field${n === 1 ? "" : "s"} confirmed`, {
      description: "Your selection is marked for this return.",
      icon: finDone,
    });
    setSelected(new Set());
  }
  const allSelected = baseRows.length > 0 && selected.size === baseRows.length;

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex flex-col gap-4 border-b border-border p-5">
        <Tabs value={tab} onValueChange={(v) => onTab(v as TabKey)}>
          <TabsList className="flex-wrap">
            <TabTrigger value="field-map" label="Field map" n={counts["field-map"]} />
            <TabTrigger value="list-columns" label="List Columns" n={counts["list-columns"]} />
            <TabTrigger value="dropdown" label="Dropdown Options" n={counts.dropdown} />
            <TabTrigger value="mandatory" label="Mandatory fields" n={counts.mandatory} />
          </TabsList>
        </Tabs>

        {tab === "mandatory" && selected.size > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-2 rounded-lg border border-brand-edge bg-brand-quiet px-3 py-2">
            <span className="mr-auto text-sm font-medium text-primary" data-numeric>
              {selected.size} selected
            </span>
            <Button variant="outline" size="sm" onClick={selectAllRows} disabled={allSelected}>
              Select all
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button size="sm" onClick={confirmSelected}>
              <Check /> Confirm all
            </Button>
          </div>
        )}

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
                placeholder="Search rows"
                className="h-9 w-[14rem] pl-8"
                aria-label="Search rows"
              />
            </div>
            {/* Copy the row being edited into every other filtered row — set one
                up, filter to the group it should match, then apply it to them all. */}
            {editing !== null && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setApplyOpen(true)}
                disabled={applyTargets.length === 0}
              >
                <Rows3 /> Apply to all filtered
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => toast("Exporting CSV…", { icon: finWorking })}>
              <Download /> Export CSV
            </Button>
            {/* Upload a file back after editing it outside the UI — the escape
                hatch for large returns too big to edit row-by-row here. Field map
                only. Opens the same Upload dialog as Step 5 (add or replace). */}
            {tab === "field-map" && (
              <Button variant="outline" size="sm" onClick={openUpload} data-edit>
                <Upload /> Upload CSV
              </Button>
            )}
            {tab === "list-columns" && (
              <Button variant="outline" size="sm" onClick={() => setAddingCol(true)} data-edit>
                <Columns3 /> Add column
              </Button>
            )}
            {tab === "dropdown" ? (
              <Button size="sm" onClick={addDropdownOption} data-edit>
                <Plus /> Add option
              </Button>
            ) : tab === "field-map" ? (
              // Add box builds a field-map box — only the field map takes one.
              // Adds a blank row inline (like Step 5's Add row), not a popup.
              // List Columns adds columns; Mandatory fields takes no row add.
              <Button size="sm" onClick={addBoxInline} data-edit>
                <Plus /> Add box
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <StableHeight>
      <Table>
        <TableHeader>
          <TableRow>
            {tab === "field-map" && (
              <TableHead scope="col" className="h-auto py-2.5 pl-5 align-bottom">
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
            {/* Row-select pinned to the left edge (Mandatory tab), so it stays in
                view as the table scrolls sideways — separate from the Actions. */}
            {tab === "mandatory" && (
              <TableHead scope="col" className="sticky left-0 z-10 h-auto w-px bg-card py-2.5 pl-5 pr-3 align-bottom">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={(v) => (v === true ? selectAllRows() : setSelected(new Set()))}
                  aria-label="Select all rows"
                />
              </TableHead>
            )}
            {active.columns.map((c, i) => (
              <TableHead key={c + i} scope="col" className={cn("h-auto py-2.5 align-bottom", i === 0 && tab !== "field-map" && tab !== "mandatory" && "pl-5")}>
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
              <TableCell colSpan={active.columns.length + 1 + (tab === "field-map" || tab === "mandatory" ? 1 : 0)} className="py-10 text-center text-muted-foreground">
                {q
                  ? "No rows match your search."
                  : anyColFilter
                    ? "No rows match your filters."
                    : confLevels.size > 0
                      ? "No boxes at this confidence level."
                      : "Nothing here yet."}
              </TableCell>
            </TableRow>
          ) : (
            shown.map(({ r, i }) => {
              const isEdit = editing === i;
              const cells = isEdit ? draft : r;
              return (
                <TableRow key={i} data-state={isEdit ? "selected" : undefined}>
                  {tab === "field-map" && (() => {
                    const sc = fieldMapConfidence(r);
                    return (
                      <TableCell className="pl-5">
                        {sc ? (
                          <ConfidenceBadge level={sc.level} reason={sc.reason} />
                        ) : (
                          <span className="text-muted-foreground">–</span>
                        )}
                      </TableCell>
                    );
                  })()}
                  {tab === "mandatory" && (
                    <TableCell className="sticky left-0 z-10 bg-card pl-5 pr-3">
                      <Checkbox
                        checked={selected.has(i)}
                        onCheckedChange={(v) => toggleSelected(i, v === true)}
                        aria-label={`Select ${nameOf(i)}`}
                      />
                    </TableCell>
                  )}
                  {cells.map((cell, ci) => (
                    <TableCell key={ci} className={cn(ci === 0 && tab !== "field-map" && tab !== "mandatory" && "pl-5")}>
                      {ci === isActiveIdx ? (
                        <Checkbox
                          checked={cell === "1"}
                          disabled={!isEdit}
                          onCheckedChange={(v) => setDraftCell(ci, v === true ? "1" : "0")}
                          aria-label="is_active"
                        />
                      ) : isEdit ? (
                        <Input
                          value={cell}
                          onChange={(e) => setDraftCell(ci, e.target.value)}
                          className="h-8 min-w-[7rem]"
                          aria-label={active.columns[ci]}
                        />
                      ) : cell === "" ? (
                        <span className="text-muted-foreground">–</span>
                      ) : (
                        <span className="text-foreground" data-numeric={/^[\d.]+$/.test(cell) ? "" : undefined}>
                          {cell.length > 60 ? cell.slice(0, 60) + "…" : cell}
                        </span>
                      )}
                    </TableCell>
                  ))}
                  <TableCell className="sticky right-0 z-10 bg-card shadow-[inset_1px_0_0_var(--border)]">
                    <div className="flex items-center gap-0.5">
                      {tab !== "mandatory" && (
                        <RowAction icon={FileText} label={`View ${nameOf(i)}`} onClick={() => setViewIdx(i)} />
                      )}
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
      </StableHeight>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4">
        <span className="text-sm text-attention-foreground" aria-live="polite">
          {dirty ? "Unsaved changes" : null}
        </span>
        <Pager
          page={pageSafe + 1}
          pageCount={pageCount}
          onPageChange={(p) => setPage(p - 1)}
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
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">Delete {deleteIdx !== null ? nameOf(deleteIdx) : "this box"}?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              It leaves the field map when you save. Say why — the reason is kept with the record.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="e.g. not on the 2025 edition of the form"
            aria-label="Reason for deleting"
          />
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Apply the edited row to every other filtered row. */}
      <AlertDialog open={applyOpen} onOpenChange={setApplyOpen}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader className="gap-3">
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">
                Apply this row to {applyTargets.length} filtered{" "}
                {applyTargets.length === 1 ? "row" : "rows"}?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              Every other row in the current filter takes this row&rsquo;s values — each keeps its
              own name. Their fields are overwritten; you can undo it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={applyToFiltered}>
              Apply to {applyTargets.length} {applyTargets.length === 1 ? "row" : "rows"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add a column to the List Columns table — the same dialog as Step 5. */}
      <Dialog
        open={addingCol}
        onOpenChange={(open) => {
          setAddingCol(open);
          if (!open) {
            setColName("");
            setColType("text");
            setColValue("");
          }
        }}
      >
        <DialogContent className="gap-6 p-6 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add a column to the List Columns table</DialogTitle>
            <DialogDescription>
              It lands as column {columnLetter(active.columns.length)} with the value you give in
              every row. Adding it alerts the developer — Comply&rsquo;s database needs the column
              before rules can use it.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-1">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-foreground">Column name</span>
              <Input
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                placeholder="e.g. Reporting note"
                autoFocus
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-foreground">Type</span>
              <NativeSelect value={colType} onChange={(e) => setColType(e.target.value as ColumnType)}>
                {(Object.keys(TYPE_LABELS) as ColumnType[]).map((t) => (
                  <NativeSelectOption key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-foreground">
                Value for every row <span className="text-muted-foreground">(optional)</span>
              </span>
              <Input
                value={colValue}
                onChange={(e) => setColValue(e.target.value)}
                placeholder="Left blank if empty"
              />
            </label>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button onClick={addColumnNow} disabled={!colName.trim()}>
              Add column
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
              Choose which set the boxes are for, and whether to add them to what&rsquo;s there or
              replace it. The file&rsquo;s contents aren&rsquo;t parsed in this prototype — they&rsquo;re
              read on publish.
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
