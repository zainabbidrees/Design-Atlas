"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Undo2,
  Search,
  Check,
  CheckCheck,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  CodeBlock,
  CodeBlockContent,
} from "@/components/ui/code-block";
import {
  AlertDialog,
  AlertDialogTrigger,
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
import { useSkipIntro } from "@/components/read-only";
import { OnboardStepper } from "@/components/onboard-stepper";
import { Fin } from "@/components/brand/fin";
import { FinStatus } from "@/components/brand/fin-status";
import { AgentWorking, type WorkPhase } from "@/components/agent-working";
import {
  ConfidenceBadge,
  ConfidenceFilterHeader,
  matchesConfidence,
  tallyConfidence,
  type Confidence,
} from "@/components/confidence";
import { useWizardData, applyOverlay } from "@/lib/wizard-data";
import {
  QUERY_FORMS,
  TOTAL_QUERIES,
  queriesForReturn,
  type BoxQuery,
} from "./query-builder-data";

type Country = { code: string; name: string };

/* ───────────────────────────────────────────────────────────────────────────
   Step 6 — Query Builder   ·   /countries/[code]/approval

   Rebuilt to match the deployed reference (fintua-atlas.vercel.app) element for
   element, rendered in the ATLAS light design language. Every box the expert
   ticked as calculated at step four is listed with the calculation rule read
   from the field map; ticking a box (or Select all) and pressing Generate query
   assembles its SQL, which can then be edited inline. The footer tracks "N of M
   queries ready"; Send for approval bundles the country once at least one is
   ready. The boxes and their SQL are the mapping's own data (query-builder-data).
   ─────────────────────────────────────────────────────────────────────────── */

const finDone = <Fin state="done" size={18} decorative className="text-settled" />;

/* The agent preparing the query builder as the step opens — the shared
   AgentWorking view (Fin cycles thinking → working → done, a bar fills), with
   this step's own copy drawn from the calculated boxes confirmed at step four. */
const QUERY_PHASES: WorkPhase[] = [
  { state: "thinking", label: "Reading the box annotations…", to: 32 },
  { state: "working", label: "Matching boxes to tax rules, ready to write each box's SQL…", to: 86 },
  { state: "done", label: "Done — tick a box to generate its query.", to: 100 },
];
const QUERY_SUBTASKS = ["Box annotations", "Calculation rules"];

const PAGE_SIZE = 8;

/* Break a one-line SQL string onto its clauses so it reads as numbered lines,
   the way the reference lays each query out. Display only — the SQL is never
   changed, only wrapped before the main keywords. */
function formatSql(sql: string): string {
  return sql
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s+(FROM|WHERE|GROUP BY|ORDER BY|HAVING|LEFT JOIN|RIGHT JOIN|INNER JOIN|JOIN|UNION ALL|UNION)\b/gi, "\n$1");
}

function matches(term: string, q: BoxQuery) {
  const needle = term.trim().toLowerCase();
  if (!needle) return true;
  return (
    q.boxName.toLowerCase().includes(needle) ||
    q.displayName.toLowerCase().includes(needle) ||
    q.description.toLowerCase().includes(needle) ||
    q.query.toLowerCase().includes(needle)
  );
}

/* Humanise a box name for the row subtitle when the mapping carries no display
   name — "box_177_vat" → "Box 177 vat", "list_dispatches" → "List Dispatches". */
function humanName(q: BoxQuery): string {
  if (q.displayName && q.displayName !== q.boxName) return q.displayName;
  const words = q.boxName.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/* Every calculated box across every form, so the footer total and the global
   "ready" count hold as the expert moves between forms. */
const ALL_IDS: string[] = QUERY_FORMS.flatMap((f) =>
  queriesForReturn(f.returnType).map((q) => q.id),
);

/* How sure Fin is of a box's query, read from the query's own shape — never an
   invented number. A plain aggregation straight off the field map reads high; a
   box filled only under a condition, or one that returns a list of lines rather
   than a single total, wants a closer look; both together, lower still. */
function queryConfidence(q: BoxQuery): { level: "high" | "medium" | "low"; reason: string } {
  const conditional = q.condition.trim() !== "";
  if (conditional && q.isList)
    return {
      level: "low",
      reason: "this box is both conditional and a line list, so I'd check its query closely.",
    };
  if (conditional)
    return {
      level: "medium",
      reason: "this box is filled only when a condition holds — worth checking the condition SQL.",
    };
  if (q.isList)
    return {
      level: "medium",
      reason: "this box returns a list of lines, not a single total — give the query a look.",
    };
  return { level: "high", reason: "a direct aggregation read straight from the field map." };
}

export function ApprovalView({ country }: { country: Country }) {
  const [loading, setLoading] = React.useState(!useSkipIntro());

  // Cross-step overlay — return types added by hand on an earlier step join the
  // form picker here (with 0 calculated boxes until some are mapped), and removed
  // ones drop.
  const { overlay } = useWizardData(country.code);
  const queryForms = React.useMemo(
    () =>
      applyOverlay(
        QUERY_FORMS.map((f) => f.returnType),
        overlay,
      ).map((returnType) => ({ returnType, count: queriesForReturn(returnType).length })),
    [overlay],
  );

  const [returnType, setReturnType] = React.useState<string>(
    QUERY_FORMS[0]?.returnType ?? "",
  );
  const [term, setTerm] = React.useState("");
  const [page, setPage] = React.useState(1);

  /* Which queries have been generated (global, so a form keeps its state when
     you switch away and back), and the SQL held for each — the generated text,
     or the hand-edited version. */
  const [generated, setGenerated] = React.useState<ReadonlySet<string>>(new Set());
  const [sqlById, setSqlById] = React.useState<Record<string, string>>({});
  /* Which boxes are ticked, waiting for Generate query. */
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set());
  /* The confidence levels the box list is narrowed to (empty = all). */
  const [confLevels, setConfLevels] = React.useState<Set<Confidence>>(new Set());

  const boxes = React.useMemo(() => queriesForReturn(returnType), [returnType]);
  const confCounts = React.useMemo(() => tallyConfidence(boxes.map(queryConfidence)), [boxes]);

  const isReady = React.useCallback((id: string) => generated.has(id), [generated]);

  const filtered = React.useMemo(
    () => boxes.filter((q) => matches(term, q) && matchesConfidence(queryConfidence(q), confLevels)),
    [boxes, term, confLevels],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageNow = Math.min(page, pageCount);
  const paged = filtered.slice((pageNow - 1) * PAGE_SIZE, pageNow * PAGE_SIZE);

  /* Selection scoped to what the search currently shows. */
  const selectableIds = filtered.map((q) => q.id);
  const selectedVisible = selectableIds.filter((id) => selected.has(id));
  const allSelected = selectableIds.length > 0 && selectedVisible.length === selectableIds.length;

  const readyGlobal = ALL_IDS.filter((id) => generated.has(id)).length;
  const allReady = readyGlobal === TOTAL_QUERIES && TOTAL_QUERIES > 0;

  /* Changing the form or search starts the listing back at page one, so you
     never land on an out-of-range page. */
  function pickForm(v: string) {
    setReturnType(v);
    setPage(1);
    setConfLevels(new Set());
  }
  function search(v: string) {
    setTerm(v);
    setPage(1);
  }
  function filterConfidence(next: Set<Confidence>) {
    setConfLevels(next);
    setPage(1);
  }

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleAll(on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of selectableIds) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }
  function deselectAll() {
    setSelected(new Set());
  }

  function generate() {
    const ids = selectableIds.filter((id) => selected.has(id) && !generated.has(id));
    if (ids.length === 0) return;
    setGenerated((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      return next;
    });
    setSqlById((prev) => {
      const next = { ...prev };
      for (const q of boxes) if (ids.includes(q.id) && next[q.id] === undefined) next[q.id] = q.query;
      return next;
    });
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
    const label =
      ids.length === 1
        ? `Query generated for ${boxes.find((q) => q.id === ids[0])?.boxName ?? "box"}`
        : `Generated ${ids.length} queries`;
    toast.success(label, {
      icon: finDone,
      action: {
        label: "Undo",
        onClick: () =>
          setGenerated((prev) => {
            const next = new Set(prev);
            for (const id of ids) next.delete(id);
            return next;
          }),
      },
    });
  }

  const activeForm = queryForms.find((f) => f.returnType === returnType);

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset className="scroll-pt-28 scroll-pb-24 bg-background">
        <Toaster />

        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-4 px-4 py-4 sm:px-8">
            <Link
              href="/countries"
              className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ChevronLeft className="size-3.5" /> Countries
            </Link>
            <h1 className="text-2xl">Onboard {country.name}</h1>
            <OnboardStepper current={5} code={country.code} review />
          </div>
        </header>

        {/* Body */}
        <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 py-8 sm:px-8">
          {loading ? (
            <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
              <AgentWorking
                title="Preparing the query builder"
                phases={QUERY_PHASES}
                subtasks={QUERY_SUBTASKS}
                onDone={() => setLoading(false)}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Fin's result for this step */}
              <div className="flex flex-col gap-2">
                  <h2 className="text-2xl font-semibold text-primary">
                    Query for {TOTAL_QUERIES} {TOTAL_QUERIES === 1 ? "box" : "boxes"}
                  </h2>
                  <FinStatus
                    variant="result"
                    state="done"
                    title={
                      <>
                        I found <span data-numeric>{TOTAL_QUERIES}</span> calculated boxes across{" "}
                        <span data-numeric>{QUERY_FORMS.length}</span> forms. Confirm all, or tick the
                        ones you want, then generate their SQL query.
                      </>
                    }
                  />
              </div>

              {/* Form picker on the left, the actions aligned to the right: Confirm
                  all selects every box in the form; once anything is selected,
                  Deselect all and Generate query appear beside it. */}
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="query-form" className="text-sm text-muted-foreground">
                  Form
                </label>
                <Select value={returnType} onValueChange={pickForm}>
                  <SelectTrigger id="query-form" className="w-[20rem]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {queryForms.map((f) => (
                      <SelectItem key={f.returnType} value={f.returnType}>
                        {f.returnType} · {f.count}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="ml-auto flex flex-wrap items-center gap-2">
                  {selectedVisible.length > 0 && (
                    <span className="text-sm font-medium text-foreground" data-numeric>
                      {selectedVisible.length} selected
                    </span>
                  )}
                  <Button
                    onClick={() => toggleAll(true)}
                    disabled={allSelected || selectableIds.length === 0}
                    className="shrink-0"
                  >
                    <CheckCheck /> Confirm all
                  </Button>
                  {selectedVisible.length > 0 && (
                    <>
                      <Button variant="ghost" onClick={deselectAll}>
                        Deselect all
                      </Button>
                      <Button onClick={generate}>
                        <Sparkles /> Generate query
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card">
                {/* Box count and search — the actions sit up with Fin above. */}
                <div className="flex flex-wrap items-center gap-3 border-b border-border p-5">
                  <span className="text-[13px] text-muted-foreground">
                    {activeForm?.count ?? 0} {activeForm?.count === 1 ? "box" : "boxes"} in {returnType}
                  </span>
                  <div className="relative ml-auto">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <Input
                      value={term}
                      onChange={(e) => search(e.target.value)}
                      placeholder="Search boxes"
                      className="h-9 w-[16rem] pl-8"
                      aria-label="Search boxes"
                    />
                  </div>
                </div>

                {/* The boxes table */}
                {filtered.length === 0 ? (
                  <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                    No boxes match &ldquo;{term}&rdquo;.{" "}
                    <button
                      type="button"
                      onClick={() => setTerm("")}
                      className="text-primary underline-offset-2 hover:underline"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table className="w-full min-w-[920px] table-fixed">
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-14 pl-5 pr-0">
                            <Checkbox
                              checked={
                                allSelected
                                  ? true
                                  : selectedVisible.length > 0
                                    ? "indeterminate"
                                    : false
                              }
                              onCheckedChange={(v) => toggleAll(v === true)}
                              aria-label="Select all"
                            />
                          </TableHead>
                          <TableHead className="w-[14%] px-4">Box number</TableHead>
                          <TableHead className="w-[11%] px-4">
                            <ConfidenceFilterHeader
                              active={confLevels}
                              onChange={filterConfidence}
                              counts={confCounts}
                            />
                          </TableHead>
                          <TableHead className="w-[39%] pl-10 pr-4">Calculation rules</TableHead>
                          <TableHead className="w-[36%] pl-10 pr-5">SQL query</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paged.map((q) => (
                          <QueryTableRow
                            key={q.id}
                            q={q}
                            selected={selected.has(q.id)}
                            ready={isReady(q.id)}
                            sql={sqlById[q.id] ?? q.query}
                            onToggle={() => toggleRow(q.id)}
                          />
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Pagination */}
                <div className="flex items-center justify-center gap-3 border-t border-border p-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pageNow <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft /> Previous
                  </Button>
                  <span className="text-sm text-muted-foreground" data-numeric>
                    Page {pageNow} of {pageCount}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pageNow >= pageCount}
                    onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                  >
                    Next <ChevronRight />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex w-full max-w-[1500px] items-center justify-between gap-4 px-4 py-3 sm:px-8">
            <Button variant="ghost" asChild>
              <Link href={`/countries/${country.code}/build`}>
                <ChevronLeft /> Back
              </Link>
            </Button>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-sm",
                  allReady ? "text-settled-foreground" : "text-muted-foreground",
                )}
                aria-live="polite"
              >
                {allReady && <Check className="size-4" aria-hidden />}
                <span data-numeric className="font-medium text-foreground">
                  {readyGlobal} of {TOTAL_QUERIES}
                </span>{" "}
                queries ready
              </span>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost">
                    <Undo2 /> Discard
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <div className="flex items-center gap-2.5">
                      <Fin state="needs-input" size={30} decorative className="shrink-0 text-primary" />
                      <AlertDialogTitle>Discard the queries on this step?</AlertDialogTitle>
                    </div>
                    <AlertDialogDescription>
                      Every generated query and hand edit returns to the not-generated state. This
                      cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep working</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        setGenerated(new Set());
                        setSqlById({});
                        setSelected(new Set());
                        toast("Queries discarded", {
                          description: "Every box is back to not generated.",
                          icon: finDone,
                        });
                      }}
                    >
                      Discard
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button
                variant="outline"
                onClick={() =>
                  toast.success("Draft saved", {
                    description: "Your generated queries on this step are kept, and restored if you return.",
                    icon: finDone,
                  })
                }
              >
                Save changes
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button disabled={readyGlobal === 0}>
                    Send for approval <ArrowRight />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                  <AlertDialogHeader className="gap-3">
                    <div className="flex items-center gap-3">
                      <Fin state="needs-input" size={40} decorative className="shrink-0 text-primary" />
                      <AlertDialogTitle className="text-xl">
                        Send {country.name} for final approval?
                      </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-[15px] leading-relaxed">
                      {allReady ? (
                        <>
                          All {TOTAL_QUERIES} queries are generated. I&rsquo;ll bundle them with the
                          return types, forms, box mapping and rules, and send {country.name} to your
                          reviewer for sign-off.
                        </>
                      ) : (
                        <>
                          {readyGlobal} of {TOTAL_QUERIES} queries are generated. I&rsquo;ll send what&rsquo;s
                          ready now; the {TOTAL_QUERIES - readyGlobal} still not generated stay with you.
                          Send anyway?
                        </>
                      )}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="-mx-6 -mb-6 p-6">
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      asChild
                      onClick={() =>
                        toast.success("Sent for approval", {
                          description: `${country.name} · ${readyGlobal} of ${TOTAL_QUERIES} queries`,
                          icon: finDone,
                        })
                      }
                    >
                      <Link href="/countries">Send</Link>
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </footer>
      </SidebarInset>
    </SidebarProvider>
  );
}

/* ── One box row: name, calculation rule, and the generated SQL query ────────── */
function QueryTableRow({
  q,
  selected,
  ready,
  sql,
  onToggle,
}: {
  q: BoxQuery;
  selected: boolean;
  ready: boolean;
  sql: string;
  onToggle: () => void;
}) {
  const conf = queryConfidence(q);
  return (
    <TableRow className="align-top">
      <TableCell className="pl-5 pr-0 pt-5">
        <Checkbox checked={selected} onCheckedChange={onToggle} aria-label={`Select ${q.boxName}`} />
      </TableCell>

      {/* Box number */}
      <TableCell className="px-4 pt-5">
        <div className="flex flex-col items-start gap-0.5">
          <code className="font-mono text-[13px] font-medium text-primary">{q.boxName}</code>
          <span className="text-[13px] text-muted-foreground">{humanName(q)}</span>
        </div>
      </TableCell>

      {/* Confidence — its own column, consistent with the other steps */}
      <TableCell className="px-4 pt-5">
        <ConfidenceBadge level={conf.level} reason={conf.reason} />
      </TableCell>

      {/* Calculation rule — the source SQL from the field map */}
      <TableCell className="py-4 pl-10 pr-4">
        <p className="mb-1.5 text-[13px] text-muted-foreground">Calculated from the field map</p>
        <SqlView sql={q.query} muted />
      </TableCell>

      {/* SQL query — generated from the rule, nudged in from the column edge */}
      <TableCell className="py-4 pl-10 pr-5">
        {ready ? (
          <SqlView sql={sql} />
        ) : (
          <span className="inline-flex items-center rounded-md border border-dashed border-border px-2 py-1 text-[13px] text-muted-foreground">
            Not generated
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}

/* A compact, line-numbered, read-only SQL block. */
function SqlView({ sql, muted = false }: { sql: string; muted?: boolean }) {
  return (
    <CodeBlock className={cn("border-border", muted && "bg-muted/40")}>
      <CodeBlockContent lineNumbers wrap className="max-h-56 py-2 text-[12px]">
        {formatSql(sql)}
      </CodeBlockContent>
    </CodeBlock>
  );
}
