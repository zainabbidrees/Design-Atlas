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
  Search,
  Clock,
  Mail,
  Check,
  FileText,
  ArrowUpRight,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/pager";
import { StableHeight } from "@/components/stable-height";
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
import { RuleSheet, columnLetter } from "./rule-sheet";
import { useRuleEdits, type SheetId, type ColumnType } from "./use-rule-edits";
import { RATE_NOTES, RATES } from "./tax-rules-data";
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
  const pick = (pairs: [string, string][]) =>
    pairs.filter(([, v]) => v && v.trim() !== "").map(([label, value]) => ({ label, value }));

  if (sheet === "rates") {
    const name = val("Rate");
    const code = val("Code");
    const value = val("Hungary");
    return [
      {
        field: "What this rate is",
        facts: pick([
          ["Rate", name],
          ["Code", code],
          ["Value", value],
          ["Start date", val("Start date")],
          ["End date", val("End date")],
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
    return val("Hungary").trim()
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

function paginate<T>(items: T[], page: number, size = 10) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(Math.max(1, page), pages);
  const start = (p - 1) * size;
  return { items: items.slice(start, start + size), page: p, pages };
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
    if (status === "rejected") setDecisionOpen(true);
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
  }

  const [loading, setLoading] = React.useState(!useSkipIntro());
  const [tab, setTab] = React.useState<SheetId>("rates");
  const current = SHEETS.find((s) => s.id === tab) ?? SHEETS[0];

  const edits = useRuleEdits();

  /* The row whose evidence drawer is open, by its index in the current sheet;
     it closes when the tab changes, since an index means a different row there. */
  const [viewIdx, setViewIdx] = React.useState<number | null>(null);

  /* Each sheet keeps its own filter and page, so switching tabs keeps your
     place. Ten rows a page, so the page never runs long. */
  const [terms, setTerms] = React.useState<Record<SheetId, string>>({
    rates: "",
    sales: "",
    purchases: "",
  });
  const [pages, setPages] = React.useState<Record<SheetId, number>>({
    rates: 1,
    sales: 1,
    purchases: 1,
  });
  /* Each sheet also keeps its own confidence-column filter (empty = all). */
  const [confBySheet, setConfBySheet] = React.useState<Record<SheetId, Set<Confidence>>>({
    rates: new Set(),
    sales: new Set(),
    purchases: new Set(),
  });
  const confLevels = confBySheet[current.id];
  const term = terms[current.id];
  const scoreOf = (row: string[]) => ruleConfidence(current.id, edits.columns[current.id], row);
  const confCounts = tallyConfidence(edits.rows[current.id].map(scoreOf));
  const entries = edits.rows[current.id]
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => matches(term, row))
    .filter(({ row }) => matchesConfidence(scoreOf(row), confLevels));
  const paged = paginate(entries, pages[current.id]);
  const unsaved = edits.changed.size;

  const setTerm = (value: string) => {
    setTerms((t) => ({ ...t, [current.id]: value }));
    setPages((p) => ({ ...p, [current.id]: 1 }));
  };

  const setConfLevels = (next: Set<Confidence>) => {
    setConfBySheet((c) => ({ ...c, [current.id]: next }));
    setPages((p) => ({ ...p, [current.id]: 1 }));
  };

  /* What names a row in a toast or a dialog: its rate or transaction type. */
  const nameOf = (row: string[]) =>
    ruleName(current.rowName, edits.columns[current.id], row) || "New rule";
  const rowLabel = (r: number) => nameOf(edits.rows[current.id][r] ?? []);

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

  function saveChanges() {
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
              <ReadOnlyFieldset active={readOnly} className="flex flex-col gap-6">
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
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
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
                      {current.canAddColumn && (
                        <Button variant="outline" size="sm" onClick={() => setAddingColumn(true)}>
                          <Columns3 /> Add column
                        </Button>
                      )}
                    <Button size="sm" onClick={addRow}>
                      <Plus /> Add row
                    </Button>
                  </div>
                </div>

                <StableHeight>
                {entries.length === 0 ? (
                  <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                    {term
                      ? `No rows match “${term}”. `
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
                    entries={paged.items}
                    pinned={current.pinned}
                    nameOf={nameOf}
                    confidenceOf={scoreOf}
                    confidenceFilter={{ active: confLevels, onChange: setConfLevels, counts: confCounts }}
                    isEditing={(r) => edits.editing.has(edits.ruleKey(current.id, r))}
                    isChanged={(r) => edits.changed.has(edits.ruleKey(current.id, r))}
                    onEdit={(r) => edits.openEdit(current.id, r)}
                    onDone={(r) => edits.commitEdit(current.id, r)}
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
                    onCellChange={(r, c, v) => edits.setCell(current.id, r, c, v)}
                  />
                )}
                </StableHeight>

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

                {paged.pages > 1 && (
                  <div className="flex items-center justify-end border-t border-border p-4">
                    <Pager
                      page={paged.page}
                      pageCount={paged.pages}
                      onPageChange={(n) => setPages((p) => ({ ...p, [current.id]: n }))}
                    />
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
                // Signed off — Continue goes straight through to the Query Builder.
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild>
                      <Link href={`/query-builder?country=${country.code}`}>
                        Continue <ArrowRight />
                      </Link>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>On to the Query Builder</TooltipContent>
                </Tooltip>
              ) : status === "pending" ? (
                // Submitted and waiting — the button reopens the "who we're waiting
                // on" gate instead of advancing.
                <Button onClick={() => setGateOpen(true)}>
                  Send for approval <ArrowRight />
                </Button>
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
                  <DialogTitle className="text-xl">Approved — you&rsquo;re clear to continue</DialogTitle>
                </div>
                <DialogDescription className="text-[15px] leading-relaxed">
                  {APPROVER.name} approved {country.name}&rsquo;s tax rules. You can move on to the
                  Query Builder.
                </DialogDescription>
              </DialogHeader>

              <DecisionCard request={request} />

              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setDecisionOpen(false)}>
                  Close
                </Button>
                <Button asChild>
                  <Link href={`/query-builder?country=${country.code}`}>
                    Continue to Query Builder <ArrowRight />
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
