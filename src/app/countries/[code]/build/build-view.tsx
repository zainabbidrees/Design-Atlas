"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ArrowRight,
  ArrowLeft,
  Undo2,
  Plus,
  Columns3,
  Rows3,
  Upload,
  TriangleAlert,
  Search,
  Clock,
  Mail,
  Check,
  FileText,
  ArrowUpRight,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "@/components/ui/drawer";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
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
import { StepReviewPanel } from "@/components/step-review-panel";
import {
  EXPERT,
  APPROVER,
  type Person,
  type ApprovalRequest,
  submitForApproval,
  useApprovalRequest,
  fmtWhen,
} from "@/lib/approvals";
import { Fin } from "@/components/brand/fin";
import { AgentWorking, type WorkPhase } from "@/components/agent-working";
import { matchesConfidence, tallyConfidence, type Scored, type Confidence } from "@/components/confidence";
import { columnFacets, isFilterable, matchesColumnFilters, FILTER_MAX_VALUES } from "@/components/column-filter";
import { Pager } from "@/components/pager";
import { errorToast } from "@/components/error-toast";
import { RuleSheet, columnLetter, DateCellEditor } from "./rule-sheet";
import { useRuleEdits, type SheetId, type ColumnType } from "./use-rule-edits";
import { RATE_NOTES, RATES, RATES_COLUMNS } from "./tax-rules-data";
import { FORM_SOURCE, type FormSource } from "../rules/build-annotated";

type Country = { code: string; name: string };
// Step 5 — Tax Rules Generation screen.

/* `rowName` is the column that names a row — the rate, or the transaction
   type. Only the sales and purchase sheets take new columns; the rates sheet's
   shape is fixed by what a rate is. */
const SHEETS: {
  id: SheetId;
  label: string;
  pinned: number;
  rowName: number;
  canAddColumn: boolean;
}[] = [
  { id: "rates", label: "Rates", pinned: 1, rowName: 0, canAddColumn: false },
  { id: "sales", label: "Sales", pinned: 2, rowName: 1, canAddColumn: true },
  { id: "purchases", label: "Purchases", pinned: 2, rowName: 1, canAddColumn: true },
];

const TYPE_LABELS: Record<ColumnType, string> = {
  text: "Text",
  number: "Number",
  boolean: "True / false",
  date: "Date",
};

/* A stable empty selection, so an unfiltered column header doesn't get a new Set
   on every render. */
const EMPTY_SET: Set<string> = new Set();

/* The workbook every generated rule traces back to — the documented source in
   tax-rules-data.ts. Named in the evidence drawer so a row points at where it
   came from, never an invented reference. */
const SOURCE_WORKBOOK = "HU_01012025_NA.xlsx";
const SOURCE_SHEET: Record<SheetId, string> = {
  rates: "Rates sheet",
  sales: "Sale sheet",
  purchases: "Purchase sheet",
};

/* The openable official source behind the generated rules — the same form the
   step-four box mapping reads from, so the evidence drawer links out the way the
   earlier screens do. The rules fill the periodic VAT return's boxes, so that
   form leads; the annual return, then any other retrieved form, stand in when it
   carries no link. Returns undefined when none has a URL (then no link shows). */
const RULE_SOURCE_ORDER = ["VAT Return", "Annual VAT Return", "VIES Return"];
function ruleFormSource(): FormSource | undefined {
  for (const rt of RULE_SOURCE_ORDER) {
    if (FORM_SOURCE[rt]?.url) return FORM_SOURCE[rt];
  }
  return Object.values(FORM_SOURCE).find((s) => s.url);
}

/* Rate code → its name, so a rule reads "the Zero Rate" rather than just "ZR". */
const RATE_NAME: Record<string, string> = Object.fromEntries(
  RATES.map((r) => [r[1], r[0]]),
);

/* The Rates sheet's own exhaustive lists — its names and its codes — read
   straight off the source rows (nothing invented). On that sheet the Rate and
   Code columns are picked from these rather than typed, so neither is mistyped. */
const RATE_NAMES: string[] = RATES.map((r) => r[0]);
const RATE_CODES: string[] = RATES.map((r) => r[1]);
const rateOptions = (col: string): readonly string[] | null =>
  col === "Rate" ? RATE_NAMES : col === "Code" ? RATE_CODES : null;

/* A VAT-return-box column — the boxes a rule routes to. Its values are a
   different taxonomy from the plain input columns (compound, "Box 01, Box 37"),
   so it's never dropped into the distinct-value dropdowns; it keeps free text
   until the mapped-box picker is wired in. */
const isBoxColumn = (col: string): boolean => /return box|return_box_name/i.test(col);

/* On the Rates sheet the validity dates don't make a rate distinct: two rates
   with the same name, code and percentage are the same rate even when their
   start/end dates differ — or are both blank/NUL. So the duplicate key drops the
   date columns for rates (identified by header, so column order can shift). */
const RATES_DATE_COLS = new Set(
  RATES_COLUMNS.map((c, i) => (/date/i.test(c) ? i : -1)).filter((i) => i >= 0),
);

/** A row's identity for duplicate detection: two rows are the same rule when
    their cells match on every field. Each cell is trimmed and lower-cased so
    case and stray spaces don't let a repeat slip through, a percentage is read
    without its "%" so "27" and "27%" count as one, and trailing empty cells are
    dropped so a ragged row (one padded with blanks, one not) still matches. On
    the Rates sheet the start/end date columns are left out, so two rates with the
    same name, code and percentage match even if only their dates differ. */
function rowKey(row: readonly string[], sheetId?: SheetId): string {
  const drop = sheetId === "rates" ? RATES_DATE_COLS : null;
  const cells = row
    .map((c, i) => (drop?.has(i) ? null : (c ?? "").trim().toLowerCase().replace(/%$/, "")))
    .filter((c): c is string => c !== null);
  while (cells.length > 0 && cells[cells.length - 1] === "") cells.pop();
  return cells.join("\u0001");
}

/** A refused duplicate, shown as the shared red error pop-up (risk palette) so a
    block reads unmistakably as an error wherever it's turned away — a commit, a
    Save, a Send. */
function duplicateToast(title: string, description: string) {
  errorToast(title, description);
}

/** One evidence card: the row's own fields, plus an optional plain-language
 *  reading of them with the key values marked for emphasis. */
type RuleEvidence = {
  field: string;
  facts: { label: string; value: string }[];
  /* A sentence that reads the row back in plain terms — the same cells, nothing
     added — shown like the step-two context, with `highlights` marked. */
  context?: string;
  highlights?: string[];
};

/* The evidence behind a generated row: the inputs it matches on, and the return
   box it routes to. Every value is the row's own cell — nothing is invented. */
function ruleEvidence(sheet: SheetId, columns: readonly string[], row: string[]): RuleEvidence[] {
  const val = (name: string) => row[columns.indexOf(name)] ?? "";
  /* A not-set date (blank or the sheet's NUL/N/A) carries no fact to show. */
  const dateVal = (name: string) => {
    const v = val(name).trim();
    return !v || /^(nul|null|n\/?a)$/i.test(v) ? "" : v;
  };
  const pick = (pairs: [string, string][]) =>
    pairs.filter(([, v]) => v && v.trim() !== "").map(([label, value]) => ({ label, value }));

  if (sheet === "rates") {
    const name = val("Rate");
    const code = val("Code");
    const value = val("Percentage");
    return [
      {
        field: "What this rate is",
        facts: pick([
          ["Rate", name],
          ["Code", code],
          ["Value", value],
          ["Start date", dateVal("Start date")],
          ["End date", dateVal("End date")],
        ]),
        context: value
          ? `The ${name} (${code}) is applied at ${value}.`
          : `The ${name} (${code}) has no value set in the source sheet yet.`,
        highlights: [name, code, value].filter(Boolean),
      },
    ];
  }

  // A plain-language reading of the rule, from its own cells: what it matches on,
  // and the return box it feeds.
  const txn = val("Transaction type2");
  const rateCode = val("Rate");
  const rateLabel = RATE_NAME[rateCode] ?? (rateCode === "ALL" ? "all rates" : rateCode);
  const quals = [val("Region"), val("Goods/Services")].filter((q) => q && q !== "ALL");
  const sub = val("sub_category");
  const boxName = val("return_box_name");
  const deductibility = val("Deductibility");
  const deductible = sheet === "purchases" && /\d/.test(deductibility);
  const where = boxName
    ? `reports it to ${boxName} on the VAT return`
    : "does not route it to a return box";
  const context =
    `This rule matches ${txn} at the ${rateLabel}` +
    (quals.length ? ` (${quals.join(", ")})` : "") +
    (sub ? `, for ${sub.toLowerCase()},` : "") +
    ` and ${where}.` +
    (deductible ? ` Input VAT is ${deductibility} deductible.` : "");

  const out: RuleEvidence[] = [
    {
      field: "What this rule matches",
      facts: pick([
        ["Transaction type", txn],
        ["Document Type", val("Document Type")],
        ["Region", val("Region")],
        ["Goods / Services", val("Goods/Services")],
        ["Rate", rateCode],
        ...(sheet === "purchases"
          ? ([["Deductibility", deductibility]] as [string, string][])
          : []),
        ["Sub-category", sub],
      ]),
      context,
      highlights: [txn, rateLabel, ...quals, sub, boxName, deductible ? deductibility : ""].filter(
        Boolean,
      ),
    },
  ];
  const boxes = pick(
    sheet === "sales"
      ? [
          ["Tax base box", val("VAT return box - OUT (TAX BASE)")],
          ["Output tax box", val("VAT return box - OUT (OUTPUT TAX)")],
          ["Box name", val("return_box_name")],
        ]
      : [
          ["Input tax base box", val("VAT return box - IN (TAX BASE)")],
          ["Deductible input tax box", val("VAT return box - IN (DEDUCTIBLE INPUT TAX)")],
          ["Output tax base box", val("VAT return box - OUT (TAX BASE)")],
          ["Output tax box", val("VAT return box - OUT (OUTPUT TAX)")],
          ["Box name", val("return_box_name")],
        ],
  );
  if (boxes.length) out.push({ field: "Where it reports to", facts: boxes });
  return out;
}

/* The agent generating the rules as the step opens — the same shared AgentWorking
   view as the earlier steps (Fin cycles thinking → working → done, a progress bar
   fills, each subtask carries its own state), with this step's own copy drawn
   from the box mapping confirmed at step four. */
const BUILD_PHASES: WorkPhase[] = [
  { state: "thinking", label: "Reading the box mapping confirmed at step four…", to: 30 },
  { state: "working", label: "Generating sales and purchase rules, and their deductibility…", to: 85 },
  { state: "done", label: "Done — every rule lands on a return box.", to: 100 },
];
const BUILD_SUBTASKS = ["VAT rates", "Sales rules", "Purchase rules"];

/* Fin marks every toast — the agent's voice on a status message, the same pattern
   as the earlier steps. */
const finDone = <Fin state="done" size={18} decorative className="text-settled" />;
const finWorking = <Fin state="working" size={18} decorative className="text-primary" />;

/**
 * What a rule is called where there is no row number to point at: a rate by
 * its name; a sales or purchase rule by its transaction type and rate, since
 * many share a type.
 */
function ruleName(
  rowNameCol: number,
  columns: readonly string[],
  row: readonly string[],
): string {
  const name = row[rowNameCol] ?? "";
  const rate = rowNameCol === 0 ? "" : (row[columns.indexOf("Rate")] ?? "");
  return [name, rate].filter(Boolean).join(" · ");
}

function matches(term: string, row: string[]) {
  const q = term.trim().toLowerCase();
  return !q || row.some((c) => c.toLowerCase().includes(q));
}

/* How sure Fin is of a generated rule, read from the rule's own cells — never an
   invented number. A rate reads high once it carries a value; a sales or purchase
   rule reads high once it routes to a return box, medium when Fin left an open
   question in the comments, and low when nothing routes it to a box yet. */
function ruleConfidence(sheet: SheetId, columns: readonly string[], row: string[]): Scored {
  const val = (name: string) => row[columns.indexOf(name)] ?? "";
  if (sheet === "rates") {
    return val("Percentage").trim()
      ? { level: "high", reason: "the rate value comes straight from the source rate sheet." }
      : { level: "medium", reason: "the source sheet carries no value for this rate yet — set it before publishing." };
  }
  // A sales or purchase rule's job is to route a transaction to its return box(es).
  const boxes = columns
    .filter((c) => /return box/i.test(c))
    .map(val)
    .filter((v) => v.trim() !== "");
  if (boxes.length === 0)
    return { level: "low", reason: "I couldn't route this rule to a return box — it needs one before it can run." };
  const comments = columns
    .filter((c) => /^comment/i.test(c))
    .map(val)
    .join(" ");
  if (comments.includes("?"))
    return { level: "medium", reason: "I routed this rule but left an open question in the comments — worth a read." };
  return { level: "high", reason: `routed to return box ${boxes.join(", ")}.` };
}

/**
 * Step 5, Tax Rules Generation. The agent generates the tax rules from the
 * confirmed box mapping, visibly, then the rules land as three sheets — rates,
 * sales, purchases — each a workbook sheet you can correct row by row.
 */
export function BuildView({ country }: { country: Country }) {
  const review = useReviewMode();
  const fromApprovals = useFromApprovals();

  // ── Step-5 approval gate ────────────────────────────────────────────────────
  // This is the last step a consultant builds: Continue submits the generated tax
  // rules for approval, and the Query Builder stays locked until the approver
  // signs off. Status reads from the shared approval store, so this screen and the
  // Approvals screen move together. (`undefined` = never submitted.)
  const requestId = `${country.code}:step5`;
  const request = useApprovalRequest(requestId);
  const status = request?.status;
  // The consultant keeps edit access on every step, including while this one is
  // out for approval — the step is read-only only when an approver opens it in
  // review mode, the same as steps one through four. Submitting still gates the
  // Query Builder until sign-off; it just no longer freezes this screen.
  const readOnly = review;
  const [gateOpen, setGateOpen] = React.useState(false); // "waiting on approval" modal
  const [goReady, setGoReady] = React.useState(false); // "Go to approvals" revealed
  const [decisionOpen, setDecisionOpen] = React.useState(false); // approved / changes modal
  const [blockOpen, setBlockOpen] = React.useState(false); // "finish the open row" gate

  // The waiting-on-approval gate belongs at the *end* of the step — it opens when
  // the consultant sends it for approval (submitForReview), not on arrival. So
  // moving in from step four onto a step that's already pending no longer pops it.
  // Only a sent-back step surfaces on arrival, so the expert sees the reviewer's
  // note and can act on it. Never in read-only review mode.
  React.useEffect(() => {
    if (review) return;
    // Once the approver has signed off (or sent it back), surface the verdict and
    // close the "waiting on approval" gate — we're no longer waiting. On approval
    // this is the "all steps approved" pop-up that sends the editor to the
    // Countries dashboard, where Send to Comply picks the pipeline back up.
    if (status === "approved" || status === "rejected") {
      setDecisionOpen(true);
      setGateOpen(false);
    }
  }, [status, review]);

  // The "Go to approvals" button surfaces a beat after the gate opens — the
  // request is reaching the approver first.
  React.useEffect(() => {
    if (!gateOpen) {
      setGoReady(false);
      return;
    }
    const t = setTimeout(() => setGoReady(true), 3200);
    return () => clearTimeout(t);
  }, [gateOpen]);

  function submitForReview() {
    if (blockedByDuplicate("send")) {
      setGateOpen(false);
      return;
    }
    submitForApproval({
      id: requestId,
      code: country.code,
      country: country.name,
      step: 5,
      stepLabel: "Tax Rules Generation",
      submittedBy: EXPERT,
      summary: `Generated tax rules for ${country.name}`,
      viewHref: `/countries/${country.code}/build?view`,
      returnHref: `/countries/${country.code}/build`,
    });
    toast.success("Sent for approval", {
      description: `Tax rules · ${country.name}`,
      icon: finDone,
    });
    setGateOpen(true);
    // The latest edits are now what's under review — reset the resend baseline.
    pendingBaseline.current = edits.changed.size;
  }

  const [loading, setLoading] = React.useState(!useSkipIntro());
  const [tab, setTab] = React.useState<SheetId>("rates");
  const current = SHEETS.find((s) => s.id === tab) ?? SHEETS[0];

  const edits = useRuleEdits();

  /* The row whose evidence drawer is open, by its index in the current sheet;
     it closes when the tab changes, since an index means a different row there. */
  const [viewIdx, setViewIdx] = React.useState<number | null>(null);

  /* Each sheet keeps its own filter and page, so switching tabs keeps your
     place. Pages are long on purpose (50 a page by default) so hundreds of rules
     are a handful of pages, not a dozen — the size is adjustable below. */
  const [terms, setTerms] = React.useState<Record<SheetId, string>>({
    rates: "",
    sales: "",
    purchases: "",
  });
  const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
  const [pageSize, setPageSize] = React.useState<number>(25);
  const [pages, setPages] = React.useState<Record<SheetId, number>>({
    rates: 1,
    sales: 1,
    purchases: 1,
  });
  /* A validity period for the whole sheet — the dates every rule on it is in
     force for, unless a row sets its own Start/End date to override. Empty until
     the expert sets it, so nothing is invented; stored as yyyy-mm-dd like the
     row dates. Kept per sheet (Rates, Sales, Purchases each own theirs). */
  const [validity, setValidity] = React.useState<Record<SheetId, { start: string; end: string }>>({
    rates: { start: "", end: "" },
    sales: { start: "", end: "" },
    purchases: { start: "", end: "" },
  });
  const setValidityDate = (edge: "start" | "end", value: string) =>
    setValidity((v) => ({ ...v, [current.id]: { ...v[current.id], [edge]: value } }));
  /* Rows whose Start / End date the expert set by hand on the row itself (keyed by
     the row's stable ruleKey). "Apply to all" fills every other row with the
     sheet's generic dates but leaves these alone — a hand-set date is deliberate
     and must win over the blanket one. */
  const [manualDates, setManualDates] = React.useState<
    Record<SheetId, { start: Set<string>; end: Set<string> }>
  >({
    rates: { start: new Set(), end: new Set() },
    sales: { start: new Set(), end: new Set() },
    purchases: { start: new Set(), end: new Set() },
  });
  /* The Start / End date column positions on the current sheet (by header, so a
     shifted column order still resolves). -1 when the sheet has none. */
  const dateColsOf = (sheetId: SheetId) => {
    const cols = edits.columns[sheetId];
    return {
      start: cols.findIndex((c) => /start/i.test(c) && /date/i.test(c)),
      end: cols.findIndex((c) => /end/i.test(c) && /date/i.test(c)),
    };
  };
  /* A per-row cell edit. When it lands on a date column, that row's date is now
     hand-set, so remember it and keep "Apply to all" off it from here on. */
  function changeCell(row: number, col: number, value: string) {
    const name = edits.columns[current.id][col] ?? "";
    if (/date/i.test(name)) {
      const edge = /end/i.test(name) ? "end" : /start/i.test(name) ? "start" : null;
      if (edge) {
        const key = edits.ruleKey(current.id, row);
        setManualDates((m) => ({
          ...m,
          [current.id]: { ...m[current.id], [edge]: new Set(m[current.id][edge]).add(key) },
        }));
      }
    }
    edits.setCell(current.id, row, col, value);
  }
  /* Push the sheet's generic validity dates onto every row's Start / End date,
     skipping any row whose date was set by hand (those stay as the expert set
     them). An empty generic date is left out, so it never wipes a row. Undoable. */
  function applyValidityToAll() {
    const { start: startCol, end: endCol } = dateColsOf(current.id);
    const { start, end } = validity[current.id];
    if ((startCol < 0 || !start) && (endCol < 0 || !end)) return;
    const man = manualDates[current.id];
    const rows = edits.rows[current.id];
    const prev = rows.map((r) => [...r]);
    let filled = 0;
    const next = rows.map((row, i) => {
      const key = edits.ruleKey(current.id, i);
      const copy = [...row];
      let touched = false;
      if (startCol >= 0 && start && !man.start.has(key)) {
        copy[startCol] = start;
        touched = true;
      }
      if (endCol >= 0 && end && !man.end.has(key)) {
        copy[endCol] = end;
        touched = true;
      }
      if (touched) filled += 1;
      return copy;
    });
    edits.setAllCells(current.id, next);
    toast.success(`Applied to ${filled} ${filled === 1 ? "row" : "rows"}`, {
      description: "Rows without a date of their own now use the validity dates above; any date set by hand on a row is kept.",
      icon: finDone,
      action: { label: "Undo", onClick: () => edits.setAllCells(current.id, prev) },
    });
  }
  /* Whether "Apply to all" has anything to do: a generic date is set for a column
     the sheet actually has. */
  const canApplyValidity = (() => {
    const { start: sc, end: ec } = dateColsOf(current.id);
    const { start, end } = validity[current.id];
    return (sc >= 0 && !!start) || (ec >= 0 && !!end);
  })();
  /* Each sheet also keeps its own confidence-column filter (empty = all). */
  const [confBySheet, setConfBySheet] = React.useState<Record<SheetId, Set<Confidence>>>({
    rates: new Set(),
    sales: new Set(),
    purchases: new Set(),
  });
  /* And its own per-column value filters, keyed by column index. */
  const [colFiltersBySheet, setColFiltersBySheet] = React.useState<
    Record<SheetId, Record<number, Set<string>>>
  >({ rates: {}, sales: {}, purchases: {} });
  const [applyOpen, setApplyOpen] = React.useState(false);
  const confLevels = confBySheet[current.id];
  const term = terms[current.id];
  const scoreOf = (row: string[]) => ruleConfidence(current.id, edits.columns[current.id], row);
  const confCounts = tallyConfidence(edits.rows[current.id].map(scoreOf));
  // Each column's distinct values, so a short-listed column earns a header funnel.
  const sheetCols = edits.columns[current.id];
  const facets = columnFacets(sheetCols.length, edits.rows[current.id]);
  /* The allowed values for each input column, read straight off the workbook: a
     column whose values fall into a short, closed set becomes a dropdown so a
     value can't be mistyped. Nothing is invented — the options are exactly the
     distinct values the sheet already holds, commonest first. Box columns and
     the Rates sheet's Rate/Code are handled on their own, below. Date columns
     are excluded by the sheet itself (they take the picker). */
  const colOptions = React.useMemo<(readonly string[] | null)[]>(
    () =>
      sheetCols.map((col, i) => {
        /* Box columns get their own picker; comment/note columns are free prose,
           not a closed set, so they stay text even when a small sample happens
           to repeat. */
        if (isBoxColumn(col) || /comment|note/i.test(col)) return null;
        const f = facets[i];
        if (!f || f.size < 1 || f.size > FILTER_MAX_VALUES) return null;
        return [...f.entries()]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([v]) => v);
      }),
    [sheetCols, facets],
  );
  /* Rates: the Rate name and Code come from their own exhaustive lists. Every
     other sheet: a column's allowed values are the ones found in the workbook. */
  const optionsFor =
    current.id === "rates"
      ? (col: string) => rateOptions(col)
      : (_col: string, i: number) => colOptions[i] ?? null;
  /* The rows of the current sheet that are identical to another row, so both
     members of every duplicate pair can be flagged in place. Built once per
     change from the same key `findDuplicate` uses, so the table flag, the commit
     block and the Save block all agree on what "identical" means. */
  const dupRows = React.useMemo(() => {
    const rows = edits.rows[current.id];
    const seen = new Map<string, number[]>();
    rows.forEach((row, i) => {
      const k = rowKey(row, current.id);
      const group = seen.get(k);
      if (group) group.push(i);
      else seen.set(k, [i]);
    });
    const out = new Set<number>();
    for (const group of seen.values()) if (group.length > 1) for (const i of group) out.add(i);
    return out;
  }, [edits.rows, current.id]);

  const colFilters = colFiltersBySheet[current.id];
  const entries = edits.rows[current.id]
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => matches(term, row))
    .filter(({ row }) => matchesConfidence(scoreOf(row), confLevels))
    .filter(({ row }) => matchesColumnFilters(row, colFilters));
  const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
  const pageSafe = Math.min(Math.max(1, pages[current.id]), pageCount);
  const paged = entries.slice((pageSafe - 1) * pageSize, (pageSafe - 1) * pageSize + pageSize);
  const goToPage = (n: number) =>
    setPages((p) => ({ ...p, [current.id]: Math.min(Math.max(1, n), pageCount) }));
  const unsaved = edits.changed.size;
  // Track edits made AFTER the step was sent for approval. The submission is a
  // snapshot, so further changes mean the approver is looking at stale rules — the
  // Send button then offers to resend instead of just reopening the gate
  // (build-resubmit). Baseline is the changed-count captured when the step entered
  // "pending"; it's reset on each (re)send.
  const pendingBaseline = React.useRef<number | null>(null);
  React.useEffect(() => {
    if (status === "pending") {
      if (pendingBaseline.current === null) pendingBaseline.current = edits.changed.size;
    } else {
      pendingBaseline.current = null;
    }
  }, [status, edits.changed.size]);
  const editedSincePending =
    status === "pending" &&
    pendingBaseline.current !== null &&
    edits.changed.size > pendingBaseline.current;
  /* A file uploaded against this sheet, if any — noted above the table, and the
     reason an emptied sheet shows the upload empty state. */
  const upload = edits.uploads[current.id];
  const sheetEmpty = edits.rows[current.id].length === 0;

  // Apply-to-all-filtered: enabled only while exactly one row in this sheet is
  // open for editing — that row is the source copied into the others.
  const editingIndices = edits.rows[current.id]
    .map((_, i) => i)
    .filter((i) => edits.editing.has(edits.ruleKey(current.id, i)));
  const sourceIndex = editingIndices.length === 1 ? editingIndices[0] : null;
  const applyTargets =
    sourceIndex === null ? [] : entries.filter(({ index }) => index !== sourceIndex);

  const setTerm = (value: string) => {
    setTerms((t) => ({ ...t, [current.id]: value }));
    setPages((p) => ({ ...p, [current.id]: 1 }));
  };

  const setConfLevels = (next: Set<Confidence>) => {
    setConfBySheet((c) => ({ ...c, [current.id]: next }));
    setPages((p) => ({ ...p, [current.id]: 1 }));
  };

  const setColFilter = (ci: number, next: Set<string>) => {
    setColFiltersBySheet((f) => {
      const forSheet = { ...f[current.id] };
      if (next.size === 0) delete forSheet[ci];
      else forSheet[ci] = next;
      return { ...f, [current.id]: forSheet };
    });
    setPages((p) => ({ ...p, [current.id]: 1 }));
  };
  const anyColFilter = Object.values(colFilters).some((s) => s.size > 0);

  /** Copies the row being edited into every other filtered row, keeping each
   *  row's own name so they stay distinct. One draft update, with an undo. */
  function applyToFiltered() {
    if (sourceIndex === null) return;
    const rows = edits.rows[current.id];
    const source = rows[sourceIndex];
    const targets = new Set(applyTargets.map(({ index }) => index));
    const prev = rows.map((r) => [...r]);
    const next = rows.map((r, i) =>
      targets.has(i) ? r.map((cell, ci) => (ci === current.rowName ? cell : (source[ci] ?? cell))) : r,
    );
    edits.setAllCells(current.id, next);
    edits.commitEdit(current.id, sourceIndex);
    setApplyOpen(false);
    const n = targets.size;
    toast.success(`Applied to ${n} ${n === 1 ? "rule" : "rules"}`, {
      description: "The filtered rules now match this one — each keeps its own name.",
      icon: finDone,
      action: { label: "Undo", onClick: () => edits.setAllCells(current.id, prev) },
    });
  }

  /* What names a row in a toast or a dialog: its rate or transaction type. */
  const nameOf = (row: string[]) =>
    ruleName(current.rowName, edits.columns[current.id], row) || "New rule";
  const rowLabel = (r: number) => nameOf(edits.rows[current.id][r] ?? []);

  /* A rule is a duplicate when another in the same sheet shares its identity. On
     the Rates sheet that's the same name, code and percentage (dates excluded, so
     a repeat can't hide behind a different or blank validity date); on Sales and
     Purchases it's identical cell-for-cell, where a transaction type repeats but a
     whole rule should not. Returns the clashing row, or null. */
  function findDuplicate(sheetId: SheetId, index: number): number | null {
    const meta = SHEETS.find((s) => s.id === sheetId);
    if (!meta) return null;
    const rows = edits.rows[sheetId];
    const target = rows[index];
    if (!target) return null;
    const k = rowKey(target, sheetId);
    for (let i = 0; i < rows.length; i++) if (i !== index && rowKey(rows[i], sheetId) === k) return i;
    return null;
  }

  function duplicateMessage(sheetId: SheetId, nm: string) {
    const label = SHEETS.find((s) => s.id === sheetId)?.label ?? sheetId;
    return sheetId === "rates"
      ? `A rate named “${nm || "—"}” with the same code and percentage is already in the ${label} sheet — start and end dates aren’t counted. Change the code or percentage to tell them apart; matching on upper- or lower-case counts as the same.`
      : `This rule is identical to one already in the ${label} sheet. Change a value to tell them apart, or remove it.`;
  }

  /* The first duplicate across every sheet, so Save and Send can be held too. */
  function firstDuplicate(): { sheetId: SheetId; index: number } | null {
    for (const s of SHEETS) {
      const rows = edits.rows[s.id];
      for (let i = 0; i < rows.length; i++)
        if (findDuplicate(s.id, i) !== null) return { sheetId: s.id, index: i };
    }
    return null;
  }

  /* Closing a row's pen: refused when it would leave a duplicate, so a repeat is
     never added. The row stays open for its name (or a value) to be changed. */
  function commitRule(r: number) {
    if (findDuplicate(current.id, r) !== null) {
      duplicateToast(
        "You can’t add a duplicate",
        duplicateMessage(current.id, nameOf(edits.rows[current.id][r] ?? [])),
      );
      return;
    }
    edits.commitEdit(current.id, r);
  }

  /* A new row lands at the top, open: drop the filter and go to the first page. */
  function addRow() {
    edits.addRow(current.id);
    setTerms((t) => ({ ...t, [current.id]: "" }));
    setPages((p) => ({ ...p, [current.id]: 1 }));
    toast("New rule added at the top", { icon: finDone });
  }

  function duplicateRow(r: number) {
    edits.duplicateRow(current.id, r);
    toast(`${rowLabel(r)} duplicated`, { icon: finDone });
  }

  /* The row waiting on a reason before it is deleted, and that reason. */
  const [deleting, setDeleting] = React.useState<number | null>(null);
  const [deleteReason, setDeleteReason] = React.useState("");
  function confirmDelete() {
    if (deleting === null) return;
    const sheet = current.id;
    const index = deleting;
    const reason = deleteReason.trim();
    const rule = edits.deleteRow(sheet, index);
    if (!rule) return;
    const name = ruleName(current.rowName, edits.columns[sheet], rule.cells) || "New rule";
    toast(`${name} deleted`, {
      description: `Reason: ${reason}`,
      icon: finDone,
      action: { label: "Undo", onClick: () => edits.restoreRow(sheet, index, rule) },
    });
  }

  /* Adding a column — sales and purchase sheets only. */
  const [addingColumn, setAddingColumn] = React.useState(false);
  const [colName, setColName] = React.useState("");
  const [colValue, setColValue] = React.useState("");
  const [colType, setColType] = React.useState<ColumnType>("text");
  function addColumn() {
    const name = colName.trim();
    if (!name) return;
    // A column name must be unique on the sheet — a duplicate would collide with
    // the existing column in Comply's database (build-col-dupe).
    if (edits.columns[current.id].some((c) => c.toLowerCase() === name.toLowerCase())) {
      toast.error(`A column named “${name}” already exists`, {
        description: "Give the new column a different name.",
      });
      return;
    }
    const letter = columnLetter(edits.columns[current.id].length);
    const sheet = current.label;
    edits.addColumn(current.id, name, colValue, colType);
    /* A new column changes what Comply stores, so the developer hears of it,
       with what it holds — what they need to create it. */
    toast(`${name} added as column ${letter}`, {
      description: `Developer alerted to add ${name} to the ${sheet} sheet. Comply's database needs the column before rules can use it.`,
      icon: finDone,
    });
    setAddingColumn(false);
    setColName("");
    setColValue("");
    setColType("text");
  }

  /* An added column can be taken out until the country is published. */
  function deleteColumn(name: string) {
    const taken = edits.deleteColumn(current.id, name);
    if (!taken) return;
    toast(`${name} deleted`, {
      description: "The developer's alert for it is withdrawn.",
      icon: finDone,
      action: { label: "Undo", onClick: () => edits.restoreColumn(taken) },
    });
  }

  /* Uploading rules against a sheet — add them under the current rules, or
     replace that sheet with totally new ones. The prototype does not parse the
     file; a replace clears only the chosen sheet, and can be undone. */
  const [uploading, setUploading] = React.useState(false);
  const [upSheet, setUpSheet] = React.useState<SheetId>("rates");
  const [upMode, setUpMode] = React.useState<"add" | "replace">("add");
  const [upFile, setUpFile] = React.useState<File | null>(null);
  const upFileRef = React.useRef<HTMLInputElement>(null);
  const upLabel = SHEETS.find((s) => s.id === upSheet)?.label ?? "";
  const upCount = edits.rows[upSheet].length;
  function openUpload() {
    setUpSheet(current.id);
    setUpMode("add");
    setUpFile(null);
    setUploading(true);
  }
  function confirmUpload() {
    if (!upFile) return;
    const sheet = upSheet;
    const label = SHEETS.find((s) => s.id === sheet)?.label ?? sheet;
    const name = upFile.name;
    if (upMode === "replace") {
      const taken = edits.replaceSheet(sheet, name);
      const n = taken.rules.length;
      toast(`${label} rules replaced by ${name}`, {
        description: `The ${n} previous ${label.toLowerCase()} ${n === 1 ? "rule" : "rules"} were removed. Its contents aren’t parsed in this prototype.`,
        icon: finDone,
        action: { label: "Undo", onClick: () => edits.restoreSheet(taken) },
      });
    } else {
      edits.noteUpload(sheet, name);
      toast.success(`${name} added to the ${label} rules`, {
        description: "Its contents aren’t parsed in this prototype — they’ll be read on publish.",
        icon: finDone,
      });
    }
    /* Show the sheet the file went to, cleared of any filter. */
    setTab(sheet);
    setViewIdx(null);
    setTerms((t) => ({ ...t, [sheet]: "" }));
    setPages((p) => ({ ...p, [sheet]: 1 }));
    setUploading(false);
    setUpFile(null);
  }

  /* A duplicate must not slip in by Save (or Send) either — a row left open can
     still carry one. Point the expert at it, and hold. */
  function blockedByDuplicate(verb: string): boolean {
    const dup = firstDuplicate();
    if (!dup) return false;
    setTab(dup.sheetId);
    setViewIdx(null);
    const meta = SHEETS.find((s) => s.id === dup.sheetId)!;
    const nm = ruleName(meta.rowName, edits.columns[dup.sheetId], edits.rows[dup.sheetId][dup.index]);
    duplicateToast(`You can’t ${verb} a duplicate`, duplicateMessage(dup.sheetId, nm));
    return true;
  }

  function saveChanges() {
    if (blockedByDuplicate("save")) return;
    edits.save();
    toast.success("Changes saved", {
      description: "Your edits are kept, and restored if you return.",
      icon: finDone,
    });
  }

  const counts: Record<SheetId, number> = {
    rates: edits.rows.rates.length,
    sales: edits.rows.sales.length,
    purchases: edits.rows.purchases.length,
  };

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset className="scroll-pt-28 scroll-pb-24 bg-background">
        <Toaster />

        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
          <div className={`${PAGE_FRAME} flex flex-col gap-4 py-4`}>
            <Link
              href="/countries"
              className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ChevronLeft className="size-3.5" /> Countries
            </Link>
            <h1 className="text-2xl">Onboard {country.name}</h1>
            <OnboardStepper current={4} code={country.code} review={review} />
          </div>
        </header>

        {/* Body */}
        <main className={`${PAGE_FRAME} flex-1 py-6`}>
          {loading ? (
            <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
              <AgentWorking
                title={`Generating ${country.name}'s tax rules`}
                phases={BUILD_PHASES}
                subtasks={BUILD_SUBTASKS}
                onDone={() => setLoading(false)}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {!review && fromApprovals && <BackToApprovalsLink />}
              {review && <ViewOnlyBanner code={country.code} />}
              {review && (
                <StepReviewPanel
                  code={country.code}
                  step={5}
                  stepLabel="Tax Rules Generation"
                  country={country.name}
                />
              )}
              <ReadOnlyFieldset active={readOnly} mode="explore" className="flex flex-col gap-6">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold text-foreground">Tax Rules Generation</h2>
                  <p className="mt-1.5 max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
                    Rates, and the rules that route each sales and purchase transaction to a return
                    box, generated from the mapping you confirmed.
                  </p>
                </div>
              </div>

              {/* The three generated sheets */}
              <div className="rounded-xl border border-border bg-card">
                {/* The sheet tabs + actions stay put while the long table scrolls,
                    so which sheet you're on (and Add row / Upload / filter) is always
                    in reach. It sticks just under the page header (its height). */}
                <div className="sticky top-[135px] z-10 flex flex-wrap items-center justify-between gap-3 rounded-t-xl border-b border-border bg-card p-5">
                  <Tabs
                    value={tab}
                    onValueChange={(v) => {
                      setTab(v as SheetId);
                      setViewIdx(null);
                    }}
                  >
                    <TabsList className="flex-wrap">
                      {SHEETS.map((s) => (
                        <TabTrigger key={s.id} value={s.id} label={s.label} n={counts[s.id]} />
                      ))}
                    </TabsList>
                  </Tabs>

                  <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search
                          className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                          aria-hidden
                        />
                        <Input
                          value={term}
                          onChange={(e) => setTerm(e.target.value)}
                          placeholder="Filter rows"
                          className="h-9 w-[14rem] pl-8"
                          aria-label="Filter rows"
                        />
                      </div>
                      {/* Copy the rule being edited into every other filtered rule. */}
                      {sourceIndex !== null && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setApplyOpen(true)}
                          disabled={applyTargets.length === 0}
                        >
                          <Rows3 /> Apply to all filtered
                        </Button>
                      )}
                    <Button variant="outline" size="sm" onClick={openUpload} data-edit>
                      <Upload /> Upload
                    </Button>
                    <Button size="sm" onClick={addRow} data-edit>
                      <Plus /> Add row
                    </Button>
                  </div>
                </div>

                {/* What came in by upload, noted above the rows it affected. */}
                {upload && (
                  <div className="flex items-start gap-2 border-b border-border px-6 py-2.5 text-[13px] text-muted-foreground">
                    <FileText className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>
                      <span className="font-medium text-foreground">{upload.name}</span>{" "}
                      {upload.mode === "replace"
                        ? `replaced the ${current.label} rules`
                        : `was added to the ${current.label} rules`}{" "}
                      — its contents aren&rsquo;t parsed in this prototype.
                    </span>
                  </div>
                )}

                {/* Validity for the whole sheet: the period every {label} rule is
                    in force for. A row's own Start/End date overrides it. */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-border px-6 py-2.5 text-[13px]">
                  <span className="font-medium text-foreground">
                    All {current.label.toLowerCase()} rules valid
                  </span>
                  <div className="flex items-center gap-2.5" data-edit>
                    <DateCellEditor
                      value={validity[current.id].start}
                      label={`Validity start date for ${current.label} rules`}
                      editing
                      compact
                      onChange={(v) => setValidityDate("start", v)}
                    />
                    <DateCellEditor
                      value={validity[current.id].end}
                      label={`Validity end date for ${current.label} rules`}
                      editing
                      compact
                      onChange={(v) => setValidityDate("end", v)}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={applyValidityToAll}
                    disabled={!canApplyValidity}
                    data-edit
                  >
                    <Rows3 /> Apply to all rows
                  </Button>
                  <span className="text-muted-foreground/70">
                    Applies to every row unless the row sets its own dates.
                  </span>
                </div>

                {sheetEmpty ? (
                  <div className="flex flex-col items-center gap-3 px-6 py-12 text-center text-sm text-muted-foreground">
                    <p className="max-w-[48ch]">
                      {upload?.mode === "replace" ? (
                        <>
                          The {current.label} rules were replaced by{" "}
                          <span className="font-medium text-foreground">{upload.name}</span>. Its
                          contents aren&rsquo;t parsed in this prototype — add rules by hand, or
                          they&rsquo;ll be read on publish.
                        </>
                      ) : (
                        <>No {current.label.toLowerCase()} rules yet.</>
                      )}
                    </p>
                    <Button size="sm" onClick={addRow} data-edit>
                      <Plus /> Add row
                    </Button>
                  </div>
                ) : entries.length === 0 ? (
                  <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                    {term
                      ? `No rows match “${term}”. `
                      : anyColFilter
                        ? "No rows match your filters. "
                        : "No rows at this confidence level. "}
                    <button
                      type="button"
                      onClick={() => {
                        setTerm("");
                        setConfLevels(new Set());
                      }}
                      className="text-primary underline-offset-2 hover:underline"
                    >
                      Clear filters
                    </button>
                  </div>
                ) : (
                  <RuleSheet
                    columns={edits.columns[current.id]}
                    entries={paged}
                    pinned={current.pinned}
                    nameOf={nameOf}
                    confidenceOf={scoreOf}
                    confidenceFilter={{ active: confLevels, onChange: setConfLevels, counts: confCounts }}
                    columnFilter={{
                      facet: (i) => (isFilterable(facets[i]) ? facets[i] : null),
                      active: (i) => colFilters[i] ?? EMPTY_SET,
                      onChange: setColFilter,
                    }}
                    isEditing={(r) => edits.editing.has(edits.ruleKey(current.id, r))}
                    isChanged={(r) => edits.changed.has(edits.ruleKey(current.id, r))}
                    isDuplicate={(r) => dupRows.has(r)}
                    onEdit={(r) => edits.openEdit(current.id, r)}
                    onDone={commitRule}
                    onCancel={(r) => edits.cancelEdit(current.id, r)}
                    onView={(r) => setViewIdx(r)}
                    onDuplicate={duplicateRow}
                    onDelete={(r) => {
                      setDeleteReason("");
                      setDeleting(r);
                    }}
                    addedColumn={(name) => {
                      const added = edits.addedColumn(current.id, name);
                      return added && {
                        typeLabel: added.type ? TYPE_LABELS[added.type] : undefined,
                      };
                    }}
                    onDeleteColumn={deleteColumn}
                    onCellChange={changeCell}
                    optionsFor={optionsFor}
                  />
                )}

                {current.id === "rates" && RATE_NOTES.length > 0 && (
                  <div className="px-6 py-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Notes from the sheet
                    </p>
                    <ul className="mt-1.5 space-y-0.5 text-[13px] text-muted-foreground">
                      {RATE_NOTES.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {entries.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border px-6 py-3 text-[13px] text-muted-foreground">
                    <div className="flex items-center gap-4">
                      <span data-numeric>
                        {(pageSafe - 1) * pageSize + 1}–
                        {Math.min(pageSafe * pageSize, entries.length)} of {entries.length}
                        {entries.length !== edits.rows[current.id].length &&
                          ` (filtered from ${edits.rows[current.id].length})`}
                      </span>
                      <label className="flex items-center gap-2">
                        <span>Rows per page</span>
                        <NativeSelect
                          size="sm"
                          value={pageSize}
                          onChange={(e) => {
                            setPageSize(Number(e.target.value));
                            setPages((p) => ({ ...p, [current.id]: 1 }));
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
                    </div>
                    <div className="flex items-center gap-3">
                      {/* Jump straight to any page — only worth showing once there's
                          more than one page. Keyed by the current page so it resets
                          when you page with the controls. */}
                      {pageCount > 1 && (
                        <label className="flex items-center gap-2">
                          <span>Go to page</span>
                          <Input
                            key={pageSafe}
                            type="number"
                            min={1}
                            max={pageCount}
                            defaultValue={pageSafe}
                            onKeyDown={(e) => {
                              if (e.key === "Enter")
                                goToPage(Number((e.target as HTMLInputElement).value));
                            }}
                            onBlur={(e) => goToPage(Number(e.target.value))}
                            className="h-8 w-16"
                            aria-label={`Go to page, 1 to ${pageCount}`}
                          />
                          <span data-numeric>of {pageCount}</span>
                        </label>
                      )}
                      {/* The pager stays on the right at all times — even a
                          single-page sheet shows Previous · 1 · Next. */}
                      <Pager page={pageSafe} pageCount={pageCount} onPageChange={goToPage} always />
                    </div>
                  </div>
                )}
              </div>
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
              <Link href={`/countries/${country.code}/rules`}>
                <ChevronLeft /> Back
              </Link>
            </Button>
            <ReadOnlyFieldset active={review} className="flex items-center gap-3">
              {unsaved > 0 && (
                <span className="hidden text-sm text-muted-foreground sm:inline" data-numeric>
                  {unsaved === 1 ? "1 row with unsaved changes" : `${unsaved} rows with unsaved changes`}
                </span>
              )}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost">
                    <Undo2 /> Discard
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                  <AlertDialogHeader>
                    <div className="flex items-center gap-3">
                      <Fin state="needs-input" size={40} decorative className="shrink-0 text-primary" />
                      <AlertDialogTitle className="text-xl">Discard changes on this step?</AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-[15px] leading-relaxed">
                      Your rate, sales and purchase edits return to the generated state. This
                      cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="-mx-6 -mb-6 p-6">
                    <AlertDialogCancel>Keep working</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() =>
                        toast("Changes discarded", {
                          description: "The sheets are back to the generated state.",
                          icon: finDone,
                        })
                      }
                    >
                      Discard changes
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button variant="outline" onClick={saveChanges} disabled={unsaved === 0}>
                Save changes
              </Button>
              {edits.openIncomplete ? (
                // A row is open with empty fields — every field is required, so
                // hold Continue until the row is filled in and saved.
                <Button onClick={() => setBlockOpen(true)}>
                  {status === "approved" ? "Continue" : "Send for approval"} <ArrowRight />
                </Button>
              ) : status === "approved" ? (
                // Signed off — approval is done, so head back to the Countries
                // dashboard, where Send to Comply starts the next stage.
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild>
                      <Link href="/countries">
                        Take me to all countries <ArrowRight />
                      </Link>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Back to the Countries dashboard</TooltipContent>
                </Tooltip>
              ) : status === "pending" ? (
                editedSincePending ? (
                  // Edited since it was sent — the approver is on stale rules, so
                  // offer to resend the latest rather than just reopen the gate.
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button>
                        Resend for approval <ArrowRight />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                      <AlertDialogHeader className="gap-3">
                        <div className="flex items-center gap-3">
                          <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
                          <AlertDialogTitle className="text-xl">
                            Resend {country.name}&rsquo;s tax rules?
                          </AlertDialogTitle>
                        </div>
                        <AlertDialogDescription className="text-[15px] leading-relaxed">
                          You&rsquo;ve changed the rules since you sent them. Resend so
                          {" "}{APPROVER.name} reviews the latest version.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="-mx-6 -mb-6 p-6">
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={submitForReview}>Resend</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                ) : (
                  // Submitted and waiting — the button reopens the "who we're waiting
                  // on" gate instead of advancing.
                  <Button onClick={() => setGateOpen(true)}>
                    Send for approval <ArrowRight />
                  </Button>
                )
              ) : (
                // Not yet submitted, or sent back for changes — ask to (re)send the
                // step for approval.
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button>
                      Send for approval <ArrowRight />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                    <AlertDialogHeader className="gap-3">
                      <div className="flex items-center gap-3">
                        <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
                        <AlertDialogTitle className="text-xl">
                          Send {country.name}&rsquo;s tax rules for approval?
                        </AlertDialogTitle>
                      </div>
                      <AlertDialogDescription className="text-[15px] leading-relaxed">
                        Sends {country.name}&rsquo;s tax rules to {APPROVER.name}. Query Builder
                        unlocks once approved.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="-mx-6 -mb-6 p-6">
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={submitForReview}>Confirm</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}

              {/* Required-field gate — a row left open with empty cells blocks
                  the step; every field has to be filled in before continuing. */}
              <AlertDialog open={blockOpen} onOpenChange={setBlockOpen}>
                <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                  <AlertDialogHeader className="gap-3">
                    <div className="flex items-center gap-3">
                      <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
                      <AlertDialogTitle className="text-xl">
                        Finish the row you&rsquo;re editing
                      </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-[15px] leading-relaxed">
                      A rule has empty fields. Every field is required — fill them in and save the
                      row before continuing.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="-mx-6 -mb-6 p-6">
                    <AlertDialogAction onClick={() => setBlockOpen(false)}>
                      Back to the row
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </ReadOnlyFieldset>
          </div>
        </footer>
      </SidebarInset>

      {/* Where these values came from — the shared evidence design (as step
          four), with the source the generated row traces back to. */}
      <Drawer direction="right" open={viewIdx !== null} onOpenChange={(o) => !o && setViewIdx(null)}>
        <DrawerContent className="data-[vaul-drawer-direction=right]:sm:max-w-2xl">
          {(() => {
            const viewRow = viewIdx !== null ? edits.rows[current.id][viewIdx] : undefined;
            return (
              <>
                <DrawerHeader className="flex flex-row items-start justify-between gap-4 border-b border-border p-6 text-left sm:px-8">
                  <div className="flex min-w-0 items-center gap-3">
                    <Fin state="done" size={48} className="shrink-0 text-primary" decorative />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <DrawerTitle className="text-xl font-semibold text-foreground">
                        Where these values came from
                      </DrawerTitle>
                      <p className="text-[13px] text-muted-foreground">
                        The {current.label.toLowerCase().replace(/s$/, "")} rule on{" "}
                        <span className="font-medium text-foreground">
                          {viewRow ? nameOf(viewRow) : "this row"}
                        </span>{" "}
                        — read straight from the source workbook.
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
                    {viewRow && (
                      <>
                        {(() => {
                          const src = ruleFormSource();
                          return (
                            <section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-6">
                              <h3 className="text-sm font-semibold text-primary">Source</h3>
                              {src?.url ? (
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex w-fit items-center gap-2 rounded-sm text-lg font-semibold text-primary underline underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-2 focus-visible:ring-ring/50"
                                >
                                  <FileText className="size-5 shrink-0" aria-hidden />
                                  {src.code} — {src.title}
                                  <ArrowUpRight className="size-5 shrink-0" aria-hidden />
                                  <span className="sr-only">(opens in a new tab)</span>
                                </a>
                              ) : (
                                <span className="inline-flex w-fit items-center gap-2 text-lg font-semibold text-foreground">
                                  <FileText className="size-5 shrink-0" aria-hidden />
                                  {SOURCE_WORKBOOK} — {SOURCE_SHEET[current.id]}
                                </span>
                              )}
                              <p className="text-[13px] text-muted-foreground">
                                {src?.authority ?? "Fintua Comply · standardized VAT tax-rules workbook"}
                              </p>
                              {/* The derivation trace — which workbook sheet and rule this row is. */}
                              <p className="inline-flex w-fit items-center gap-1.5 rounded-md bg-muted/70 px-2 py-1 text-[12px] font-medium text-muted-foreground">
                                <FileText className="size-3.5 shrink-0" aria-hidden />
                                {SOURCE_WORKBOOK} · {SOURCE_SHEET[current.id]} · {nameOf(viewRow)}
                              </p>
                            </section>
                          );
                        })()}
                        {ruleEvidence(current.id, edits.columns[current.id], viewRow).map((ev) => (
                          <EvidenceFacts key={ev.field} ev={ev} />
                        ))}
                      </>
                    )}
                  </div>
                </div>
              </>
            );
          })()}
        </DrawerContent>
      </Drawer>

      {/* Deleting keeps its why — the reason is kept with the record. */}
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
            setDeleteReason("");
          }
        }}
      >
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} decorative className="shrink-0 text-primary" />
              <AlertDialogTitle className="text-xl">
                Delete {deleting === null ? "" : rowLabel(deleting)}?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              It leaves the sheet when you save. Say why — the reason is kept with the record.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder="e.g. this transaction type does not apply to the return"
            rows={3}
            aria-label="Reason for deleting"
          />
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction disabled={!deleteReason.trim()} onClick={confirmDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Adding a column to a sales or purchase sheet. */}
      <Dialog
        open={addingColumn}
        onOpenChange={(open) => {
          setAddingColumn(open);
          if (!open) {
            setColName("");
            setColValue("");
            setColType("text");
          }
        }}
      >
        <DialogContent className="gap-6 p-6 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add a column to the {current.label} sheet</DialogTitle>
            <DialogDescription>
              It lands as column {columnLetter(edits.columns[current.id].length)} with the value you
              give in every row. Adding it alerts the developer — Comply&rsquo;s database needs the
              column before rules can use it.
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
              <NativeSelect
                value={colType}
                onChange={(e) => setColType(e.target.value as ColumnType)}
              >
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
            <Button onClick={addColumn} disabled={!colName.trim()}>
              Add column
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Uploading rules against a sheet — add to its rules, or replace them with
          totally new ones. The prototype does not parse the file. */}
      <Dialog
        open={uploading}
        onOpenChange={(open) => {
          setUploading(open);
          if (!open) setUpFile(null);
        }}
      >
        <DialogContent className="gap-6 p-6 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Upload rules</DialogTitle>
            <DialogDescription>
              Choose which set the rules are for, and whether to add them to what&rsquo;s there or
              replace it. The file&rsquo;s contents aren&rsquo;t parsed in this prototype — they&rsquo;re
              read on publish.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-1">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-foreground">Rules for</span>
              <NativeSelect className="w-full" value={upSheet} onChange={(e) => setUpSheet(e.target.value as SheetId)}>
                {SHEETS.map((s) => (
                  <NativeSelectOption key={s.id} value={s.id}>
                    {s.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-medium text-foreground">How to apply</legend>
              {(
                [
                  {
                    v: "add",
                    title: "Add to the existing rules",
                    desc: `Keeps the current ${upLabel} rules and adds the uploaded ones under them.`,
                  },
                  {
                    v: "replace",
                    title: "Replace with totally new rules",
                    desc: `Removes all current ${upLabel} rules first — only the ${upLabel} set. You can undo it.`,
                  },
                ] as const
              ).map((o) => {
                const on = upMode === o.v;
                return (
                  <label
                    key={o.v}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
                      on ? "border-brand bg-brand-quiet" : "border-border"
                    }`}
                  >
                    <input
                      type="radio"
                      name="upload-mode"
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
                /* Extensions and MIME types both — some file pickers enable a
                   file only when its type matches, so .xls / .xlsx are not greyed
                   out next to .csv. */
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                className="hidden"
                onChange={(e) => {
                  setUpFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => upFileRef.current?.click()}
                >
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
                  All {upCount} current {upLabel.toLowerCase()} {upCount === 1 ? "rule" : "rules"} will
                  be removed, and the other sets left as they are. You can undo it from the
                  confirmation.
                </span>
              </div>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button onClick={confirmUpload} disabled={!upFile}>
              {upMode === "replace" ? "Replace rules" : "Add rules"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Apply the edited rule to every other filtered rule. */}
      <AlertDialog open={applyOpen} onOpenChange={setApplyOpen}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader className="gap-3">
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">
                Apply this rule to {applyTargets.length} filtered{" "}
                {applyTargets.length === 1 ? "rule" : "rules"}?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              Every other rule in the current filter takes this rule&rsquo;s values — each keeps its
              own name. Their fields are overwritten; you can undo it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={applyToFiltered}>
              Apply to {applyTargets.length} {applyTargets.length === 1 ? "rule" : "rules"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Waiting-on-approval gate — blocks the Query Builder while the tax rules
          are out for review. "Go to approvals" appears a beat later. */}
      <Dialog open={gateOpen} onOpenChange={setGateOpen}>
        <DialogContent className="gap-6 p-8 sm:max-w-2xl">
          <DialogHeader className="gap-4">
            <div className="flex items-center gap-4">
              <span className="relative flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-quiet text-primary">
                <Fin state="thinking" size={30} decorative />
                <span className="absolute -bottom-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full bg-attention-quiet text-attention-foreground ring-2 ring-background">
                  <Clock className="size-3.5" />
                </span>
              </span>
              <DialogTitle className="text-2xl">Waiting on approval to continue</DialogTitle>
            </div>
            <DialogDescription className="text-base leading-relaxed">
              {country.name}&rsquo;s tax rules are with {APPROVER.name} for review. Query Builder
              unlocks once approved.
            </DialogDescription>
          </DialogHeader>

          <PersonRow person={APPROVER}>
            <span className="ml-auto inline-flex shrink-0 items-center rounded-full bg-attention-quiet px-2 py-0.5 text-xs font-medium text-attention-foreground">
              Pending
            </span>
          </PersonRow>

          <DialogFooter className="gap-2 sm:gap-2">
            {goReady ? (
              <Button asChild>
                <Link href="/approvals">
                  Go to approvals <ArrowRight />
                </Link>
              </Button>
            ) : (
              <Button disabled className="gap-2">
                <Fin state="working" size={16} decorative /> Notifying {APPROVER.name.split(" ")[0]}…
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* The approver's verdict, shown when the expert lands back on the step. */}
      <Dialog open={decisionOpen} onOpenChange={setDecisionOpen}>
        <DialogContent className="gap-6 p-8 sm:max-w-xl">
          {status === "approved" ? (
            <>
              <DialogHeader className="gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-settled-quiet text-settled-foreground">
                    <Check className="size-5" />
                  </span>
                  <DialogTitle className="text-xl">All steps have been approved</DialogTitle>
                </div>
                <DialogDescription className="text-[15px] leading-relaxed">
                  {APPROVER.name} approved every step of {country.name}&rsquo;s onboarding. It&rsquo;s
                  now on the Countries dashboard, ready to send to Comply.
                </DialogDescription>
              </DialogHeader>

              <DecisionCard request={request} />

              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setDecisionOpen(false)}>
                  Close
                </Button>
                <Button asChild>
                  {/* Back to the main dashboard — Send to Comply picks it up there. */}
                  <Link href="/countries">
                    Take me to all countries <ArrowRight />
                  </Link>
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader className="gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-attention-quiet text-attention-foreground">
                    <ArrowLeft className="size-5" />
                  </span>
                  <DialogTitle className="text-xl">Sent back for changes</DialogTitle>
                </div>
                <DialogDescription className="text-[15px] leading-relaxed">
                  {APPROVER.name} sent {country.name}&rsquo;s tax rules back. Read the note, update the
                  step, then resubmit for approval.
                </DialogDescription>
              </DialogHeader>

              <DecisionCard request={request} />

              <DialogFooter>
                <Button onClick={() => setDecisionOpen(false)}>Make changes</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}

/* The approver's name/email line, used in the approval modals. */
function PersonRow({ person, children }: { person: Person; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-xs font-medium text-sidebar-primary-foreground">
        {person.initials}
      </span>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-foreground">{person.name}</div>
        <div className="flex items-center gap-1 truncate text-xs text-muted-foreground">
          <Mail className="size-3 shrink-0" /> {person.email}
        </div>
      </div>
      {children}
    </div>
  );
}

/* The approver + timestamp + note left on a decided screen — read off the latest
   decision message in the thread. */
function DecisionCard({ request }: { request?: ApprovalRequest }) {
  const last = request?.messages
    ?.slice()
    .reverse()
    .find((m) => m.kind === "approved" || m.kind === "rejected");
  const by = last?.by ?? request?.decidedBy ?? APPROVER;
  const at = last?.at ?? request?.decidedAt;
  const comment = last?.body?.trim();
  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-muted/40 px-3.5 py-3">
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-[11px] font-medium text-sidebar-primary-foreground">
          {by.initials}
        </span>
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-foreground">{by.name}</div>
          <div className="truncate text-xs text-muted-foreground">{at ? fmtWhen(at) : ""}</div>
        </div>
      </div>
      {comment ? (
        <p className="rounded-md bg-background px-3 py-2 text-sm text-foreground">
          &ldquo;{comment}&rdquo;
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">No note left.</p>
      )}
    </div>
  );
}

/* Marks the key values inside the plain-language reading — the same emphasis as
   the step-two evidence quote. */
function highlightReading(text: string, phrases?: string[]) {
  if (!phrases?.length) return text;
  const escaped = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "gi");
  return text.split(re).map((part, i) =>
    phrases.some((p) => p.toLowerCase() === part.toLowerCase()) ? (
      <mark key={i} className="rounded bg-brand-quiet px-1 font-semibold text-primary">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

/* One evidence card in the "Where these values came from" drawer — a field group
   as a facts grid, with a plain-language reading above it when there is one. The
   same design as the step-two / step-four evidence. */
function EvidenceFacts({ ev }: { ev: RuleEvidence }) {
  return (
    <section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-6">
      <h3 className="text-sm font-semibold text-primary">{ev.field}</h3>
      {ev.context && (
        <div className="rounded-lg bg-muted/50 p-4 ring-1 ring-inset ring-border/60">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            In plain terms
          </p>
          <p className="mt-2 text-[15px] font-medium leading-relaxed text-foreground">
            {highlightReading(ev.context, ev.highlights)}
          </p>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg bg-muted/50 p-4 ring-1 ring-inset ring-border/60">
        {ev.facts.map((f) => (
          <div key={f.label} className="flex flex-col gap-0.5">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {f.label}
            </dt>
            <dd className="text-sm font-medium text-foreground" data-numeric>
              {f.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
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
