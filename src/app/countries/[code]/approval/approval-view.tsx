"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ArrowRight,
  Search,
  CheckCheck,
  CircleAlert,
  Database,
  Layers,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/pager";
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
import { PAGE_FRAME } from "@/lib/page-frame";
import { PageHeader } from "@/components/page-header";
import { ROLE_PERSON } from "@/lib/approvals";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { AppSidebar } from "@/components/app-sidebar";
import { useSkipIntro, useFromApprovals, BackToApprovalsLink } from "@/components/read-only";
import { OnboardStepper } from "@/components/onboard-stepper";
import { Fin } from "@/components/brand/fin";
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

/* The Form dropdown's "show everything" value. Radix Select items can't carry an
   empty string, so the filter state uses "" but the item uses this sentinel. */
const ALL_FORMS = "__all__";

/* The Query Builder is the developer's screen (it is the developer approval
   group's step), so the welcome greets the developer by first name. */
const DEVELOPER_NAME = ROLE_PERSON.developer.name.split(" ")[0];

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

/* A plain-English reading of what a box's calculation does, derived from the
   SQL's own shape (the SQL itself shows in the next column). Pattern-matched, so
   it stays honest to the query — never an invented rule. Falls back to the box's
   own description, then a generic phrase. */
function describeCalculation(q: BoxQuery): string {
  const sql = q.query.replace(/\s+/g, " ");
  // The box number in the name points at the figure this box is computed from:
  // box_177_vat is the VAT on box 177's net amount.
  const num = q.boxName.match(/box[_\s]?(\d+)/i)?.[1];
  const ofBox = num ? `box ${num}` : "the related box";

  if (/\*\s*1\s*\/\s*11/.test(sql)) return `One eleventh (1/11) of ${ofBox} — its VAT share.`;

  const rate = sql.match(/submitted_value\s*\*\s*(0?\.\d+)/i);
  if (rate) {
    const pct = Math.round(parseFloat(rate[1]) * 100);
    return `${pct}% VAT on the net amount in ${ofBox}.`;
  }

  if (/\bSUM\s*\(/i.test(sql)) return "The total of every reported line, summed together.";
  if (/\bCOUNT\s*\(/i.test(sql)) return "The number of reported lines.";
  if (/\bYEAR\s*\(/i.test(sql)) return "The year of the filing period.";
  if (/FORMAT\s*\([^)]*start_date[^)]*'MM'|MONTH\s*\(/i.test(sql))
    return "The month of the filing period.";
  if (/CASE\s+WHEN\s+MONTH/i.test(sql))
    return "The reporting period, worked out from the return's start and end dates.";
  if (/vat_number/i.test(sql)) return "The company's VAT number.";
  if (/tax_number/i.test(sql)) return "The company's tax number.";
  if (/entities\.name/i.test(sql)) return "The company's name.";
  if (/tax_office/i.test(sql)) return "The tax office the return is filed with.";
  if (/TOP\s+1\s+submitted_value|COALESCE/i.test(sql)) return `The value reported in ${ofBox}.`;

  return q.description || "Worked out from the return's own figures.";
}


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

export function ApprovalView({
  country,
  standalone = false,
  countries,
  onPickCountry,
}: {
  country: Country;
  /* When true the Query Builder is its own screen (sidebar tool): no onboarding
     stepper or Back-to-step footer, a plain "Query Builder" header, and a
     country picker in place of the step title. */
  standalone?: boolean;
  countries?: Country[];
  onPickCountry?: (code: string) => void;
}) {
  const skipIntro = useSkipIntro();
  const fromApprovals = useFromApprovals();
  /* The screen moves through three views. Standalone opens on a gentle, country-
     wise "overview" (return type, box number, status) so the full query table
     never lands on the user all at once; Continue runs Fin's "loading" pass and
     then reveals the full "builder". The onboarding flow has no overview — it
     keeps its own loader and goes straight to the builder. */
  const [view, setView] = React.useState<"overview" | "loading" | "builder">(
    standalone ? "overview" : !skipIntro ? "loading" : "builder",
  );

  // Cross-step overlay — return types added by hand on an earlier step join the
  // form picker here (with 0 calculated boxes until some are mapped), and removed
  // ones drop.
  const { overlay } = useWizardData(country.code);
  const queryForms = React.useMemo(
    () =>
      applyOverlay(
        QUERY_FORMS.map((f) => f.returnType),
        overlay,
      ).map((returnType) => ({
        returnType,
        count: queriesForReturn(returnType, country.code).length,
      })),
    [overlay, country.code],
  );

  // "" = all forms; otherwise the table is filtered to one return type.
  const [formFilter, setFormFilter] = React.useState<string>("");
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

  // If the active filter's return type is no longer carried forward (Step 1's
  // selection changed), drop back to showing every form.
  React.useEffect(() => {
    if (formFilter && !queryForms.some((f) => f.returnType === formFilter)) {
      setFormFilter("");
      setPage(1);
      setConfLevels(new Set());
    }
  }, [queryForms, formFilter]);

  // Every calculated box across all forms, each carrying its own return type, so
  // one table lists them all and the Form dropdown just filters it.
  const allBoxes = React.useMemo(
    () => queryForms.flatMap((f) => queriesForReturn(f.returnType, country.code)),
    [queryForms, country.code],
  );
  const byForm = React.useMemo(
    () => (formFilter ? allBoxes.filter((q) => q.returnType === formFilter) : allBoxes),
    [allBoxes, formFilter],
  );
  const confCounts = React.useMemo(() => tallyConfidence(byForm.map(queryConfidence)), [byForm]);

  const isReady = React.useCallback((id: string) => generated.has(id), [generated]);

  const filtered = React.useMemo(
    () => byForm.filter((q) => matches(term, q) && matchesConfidence(queryConfidence(q), confLevels)),
    [byForm, term, confLevels],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageNow = Math.min(page, pageCount);
  const paged = filtered.slice((pageNow - 1) * PAGE_SIZE, pageNow * PAGE_SIZE);

  /* Selection scoped to what the search currently shows. */
  const selectableIds = filtered.map((q) => q.id);
  const selectedVisible = selectableIds.filter((id) => selected.has(id));
  const allSelected = selectableIds.length > 0 && selectedVisible.length === selectableIds.length;

  // Totals are the selected country's own set — every box it carries.
  const total = allBoxes.length;
  const formsCount = queryForms.filter((f) => f.count > 0).length;
  const readyGlobal = allBoxes.filter((q) => generated.has(q.id)).length;
  const allReady = total > 0 && readyGlobal === total;

  /* Changing the form or search starts the listing back at page one, so you
     never land on an out-of-range page. */
  function pickFormFilter(v: string) {
    setFormFilter(v === ALL_FORMS ? "" : v);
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
      for (const q of allBoxes) if (ids.includes(q.id) && next[q.id] === undefined) next[q.id] = q.query;
      return next;
    });
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
    const label =
      ids.length === 1
        ? `Query generated for ${allBoxes.find((q) => q.id === ids[0])?.boxName ?? "box"}`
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

  // The count line: one form's boxes when filtered, else the whole set.
  const countText = formFilter
    ? `${byForm.length} ${byForm.length === 1 ? "box" : "boxes"} in ${formFilter}`
    : `${allBoxes.length} boxes across ${formsCount} ${formsCount === 1 ? "form" : "forms"}`;

  return (
    <SidebarProvider>
      <AppSidebar active={standalone ? "query-builder" : "countries"} />
      <SidebarInset className="scroll-pt-28 scroll-pb-24 bg-background">
        <Toaster />

        {/* Header — only the onboarding flow keeps the stepper bar; the standalone
            Query Builder has no top bar (its country picker sits in the toolbar). */}
        {!standalone && (
          <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
            <div className={`${PAGE_FRAME} flex flex-col gap-4 py-4`}>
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
        )}

        {/* Body */}
        <main className={`${PAGE_FRAME} flex-1 py-6`}>
          {view === "loading" ? (
            <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
              <AgentWorking
                title={`Building ${country.name}'s queries`}
                phases={QUERY_PHASES}
                subtasks={QUERY_SUBTASKS}
                onDone={() => setView("builder")}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {fromApprovals && <BackToApprovalsLink />}

              {/* Welcome hero — Fin greets the developer on the overview only; once
                  Continue is pressed the builder drops it and leads with the work. */}
              {standalone && view === "overview" && (
                <PageHeader
                  title={`Welcome back, ${DEVELOPER_NAME}.`}
                  subtitle="Build and review the SQL that fills each calculated return box, for the published countries ready for their queries."
                />
              )}

              {view === "overview" ? (
                <OverviewStage
                  country={country}
                  countries={countries}
                  onPickCountry={onPickCountry}
                  boxes={allBoxes}
                  onContinue={() => setView("loading")}
                />
              ) : (
                <>
              {/* Summary tiles — the whole set's numbers at a glance. */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <StatTile
                  label="Calculated boxes"
                  value={total}
                  tone="neutral"
                  icon={<Database />}
                />
                <StatTile label="Forms" value={formsCount} tone="neutral" icon={<Layers />} />
                <StatTile
                  label="Generated"
                  value={readyGlobal}
                  tone="settled"
                  icon={<CheckCheck />}
                />
                <StatTile
                  label="Not generated"
                  value={total - readyGlobal}
                  tone="attention"
                  icon={<CircleAlert />}
                />
              </div>

              {/* One card holds the filter toolbar, the selection bar and the table. */}
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                {/* Filters in one place: country, form, count, search. */}
                <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
                  {standalone && countries && onPickCountry && (
                    <div className="flex items-center gap-2">
                      <label htmlFor="qb-country" className="text-sm text-muted-foreground">
                        Country
                      </label>
                      <Select value={country.code} onValueChange={onPickCountry}>
                        <SelectTrigger id="qb-country" className="h-9 w-[12rem]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {countries.map((c) => (
                            <SelectItem key={c.code} value={c.code}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <label htmlFor="query-form" className="text-sm text-muted-foreground">
                      Form
                    </label>
                    <Select value={formFilter || ALL_FORMS} onValueChange={pickFormFilter}>
                      <SelectTrigger id="query-form" className="h-9 w-[16rem]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_FORMS}>All forms · {allBoxes.length}</SelectItem>
                        {queryForms.map((f) => (
                          <SelectItem key={f.returnType} value={f.returnType}>
                            {f.returnType} · {f.count}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <span className="hidden text-[13px] text-muted-foreground md:inline">{countText}</span>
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

                {/* Selection actions — appear only once a row is ticked. */}
                {selectedVisible.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-b border-border bg-brand-quiet/40 px-4 py-2.5">
                    <span className="text-sm font-medium text-foreground" data-numeric>
                      {selectedVisible.length} selected
                    </span>
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => (allSelected ? deselectAll() : toggleAll(true))}
                      >
                        {allSelected ? (
                          <>
                            <X /> Clear all
                          </>
                        ) : (
                          <>
                            <CheckCheck /> Select all
                          </>
                        )}
                      </Button>
                      <Button size="sm" onClick={generate}>
                        <Sparkles /> Generate query
                      </Button>
                    </div>
                  </div>
                )}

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
                    <Table className="w-full min-w-[1100px] table-fixed [&_tbody_tr:nth-child(even)]:bg-muted/40">
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-12 pl-6 pr-0">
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
                          <TableHead className="w-[16%] px-6">Return type</TableHead>
                          <TableHead className="w-[15%] px-6">Box number</TableHead>
                          <TableHead className="w-[12%] px-6">
                            <ConfidenceFilterHeader
                              active={confLevels}
                              onChange={filterConfidence}
                              counts={confCounts}
                            />
                          </TableHead>
                          <TableHead className="w-[29%] px-6">Calculation rules</TableHead>
                          <TableHead className="w-[28%] px-6">SQL query</TableHead>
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
                {pageCount > 1 && (
                  <div className="flex items-center justify-end border-t border-border p-4">
                    <Pager page={pageNow} pageCount={pageCount} onPageChange={setPage} />
                  </div>
                )}
              </div>
                </>
              )}
            </div>
          )}
        </main>

        {/* Footer — the save / send-for-approval actions belong to the builder;
            the overview's only action is its own Continue button. */}
        {view !== "overview" && (
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
          <div className={`${PAGE_FRAME} flex items-center justify-between gap-4 py-5`}>
            {standalone ? (
              <span />
            ) : (
              <Button variant="ghost" asChild>
                <Link href={`/countries/${country.code}/build`}>
                  <ChevronLeft /> Back
                </Link>
              </Button>
            )}
            <div className="flex flex-wrap items-center gap-3">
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
              {/* Approval is gated on every query being generated. The button is
                  always clickable so a too-early click can explain itself: when
                  some boxes are still not generated it opens an error dialog with
                  no Send action; only when all are ready does it offer to send. */}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button>
                    Send for approval <ArrowRight />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                  {allReady ? (
                    <>
                      <AlertDialogHeader className="gap-3">
                        <div className="flex items-center gap-3">
                          <Fin state="needs-input" size={40} decorative className="shrink-0 text-primary" />
                          <AlertDialogTitle className="text-xl">
                            Send {country.name} for final approval?
                          </AlertDialogTitle>
                        </div>
                        <AlertDialogDescription className="text-[15px] leading-relaxed">
                          All {total} queries are generated. I&rsquo;ll bundle them with the return
                          types, forms, box mapping and rules, and send {country.name} to your
                          reviewer for sign-off.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="-mx-6 -mb-6 p-6">
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          asChild
                          onClick={() =>
                            toast.success("Sent for approval", {
                              description: `${country.name} · ${total} queries`,
                              icon: finDone,
                            })
                          }
                        >
                          <Link href="/countries">Send</Link>
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </>
                  ) : (
                    <>
                      <AlertDialogHeader className="gap-3">
                        <div className="flex items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-risk-quiet text-risk-foreground">
                            <CircleAlert className="size-5" aria-hidden />
                          </span>
                          <AlertDialogTitle className="text-xl">
                            Generate every query first
                          </AlertDialogTitle>
                        </div>
                        <AlertDialogDescription className="text-[15px] leading-relaxed">
                          <span data-numeric className="font-medium text-foreground">
                            {total - readyGlobal}
                          </span>{" "}
                          of {total} queries are still not generated. Every calculated box across all
                          return types needs a generated query before {country.name} can be sent for
                          approval — switch the Form filter to find the ones left, or Select all then
                          Generate query.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="-mx-6 -mb-6 p-6">
                        <AlertDialogCancel>Got it</AlertDialogCancel>
                      </AlertDialogFooter>
                    </>
                  )}
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </footer>
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}

/* ── Overview stage ─────────────────────────────────────────────────────────
   A gentle, country-wise first look shown before the full query table. It lists
   each calculated box by return type, box number and a lifecycle status, with
   the country picker on top and a Continue button that runs Fin's loading pass
   and reveals the builder. The point is to frame the step as a per-country thing
   and not drop the whole SQL table on the user at once. */

type BoxLifecycle = "New" | "In progress" | "Approved" | "Published";

/* A per-box lifecycle status. Deterministic from the box id and weighted toward
   "New" so the overview conveys a staged, mostly-just-started pipeline. This is a
   placeholder tint until real per-country status lands — it invents no counts the
   builder then contradicts, it only labels where each box sits. */
function boxLifecycle(id: string): BoxLifecycle {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const r = ((h >>> 0) % 1000) / 1000;
  if (r < 0.52) return "New";
  if (r < 0.8) return "In progress";
  if (r < 0.92) return "Approved";
  return "Published";
}

const LIFECYCLE_TONE: Record<BoxLifecycle, string> = {
  New: "bg-muted text-muted-foreground",
  "In progress": "bg-attention-quiet text-attention-foreground",
  Approved: "bg-brand-quiet text-primary",
  Published: "bg-settled-quiet text-settled-foreground",
};

function StatusBadge({ status }: { status: BoxLifecycle }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium",
        LIFECYCLE_TONE[status],
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {status}
    </span>
  );
}

const OVERVIEW_PAGE_SIZE = 10;

function OverviewStage({
  country,
  countries,
  onPickCountry,
  boxes,
  onContinue,
}: {
  country: Country;
  countries?: Country[];
  onPickCountry?: (code: string) => void;
  boxes: BoxQuery[];
  onContinue: () => void;
}) {
  const [page, setPage] = React.useState(1);
  const pageCount = Math.max(1, Math.ceil(boxes.length / OVERVIEW_PAGE_SIZE));
  const pageNow = Math.min(page, pageCount);
  const paged = boxes.slice((pageNow - 1) * OVERVIEW_PAGE_SIZE, pageNow * OVERVIEW_PAGE_SIZE);

  return (
    <div className="flex flex-col gap-5">
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {/* Toolbar — country picker and a one-line summary of what's ahead. */}
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          {countries && onPickCountry && (
            <div className="flex items-center gap-2">
              <label htmlFor="overview-country" className="text-sm text-muted-foreground">
                Country
              </label>
              <Select value={country.code} onValueChange={onPickCountry}>
                <SelectTrigger id="overview-country" className="h-9 w-[12rem]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {countries.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* A light three-column look at the work — no SQL yet. */}
        <div className="overflow-x-auto">
          <Table className="w-full table-fixed [&_tbody_tr:nth-child(even)]:bg-muted/40">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[40%] px-6">Return type</TableHead>
                <TableHead className="w-[35%] px-6">Box number</TableHead>
                <TableHead className="w-[25%] px-6">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.map((q) => (
                <TableRow key={q.id} className="hover:bg-transparent">
                  <TableCell className="px-6 py-3 text-muted-foreground">{q.returnType}</TableCell>
                  <TableCell className="px-6 py-3">
                    <span className="font-medium text-foreground">{q.boxName}</span>
                  </TableCell>
                  <TableCell className="px-6 py-3">
                    <StatusBadge status={boxLifecycle(q.id)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {pageCount > 1 && (
          <div className="flex items-center justify-end border-t border-border p-4">
            <Pager page={pageNow} pageCount={pageCount} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Continue — hands off to Fin's loading pass, then the full builder. */}
      <div className="flex items-center justify-between gap-4">
        <p className="text-[13px] text-muted-foreground">
          Continue to build and review the SQL for each box.
        </p>
        <Button onClick={onContinue}>
          Continue <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

/* ── Stat tiles for the dashboard header, matching the Approvals screen ──────── */
const TILE_TONE: Record<"attention" | "neutral" | "risk" | "settled", string> = {
  attention: "bg-attention-quiet text-attention-foreground",
  neutral: "bg-muted text-muted-foreground",
  risk: "bg-risk-quiet text-risk-foreground",
  settled: "bg-settled-quiet text-settled-foreground",
};

function StatTile({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  tone: "attention" | "neutral" | "risk" | "settled";
  icon: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full [&_svg]:size-3.5",
            TILE_TONE[tone],
          )}
        >
          {icon}
        </span>
      </div>
      <span className="text-2xl font-semibold text-foreground" data-numeric>
        {value}
      </span>
    </div>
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
      <TableCell className="pl-6 pr-0 pt-5">
        <Checkbox checked={selected} onCheckedChange={onToggle} aria-label={`Select ${q.boxName}`} />
      </TableCell>

      {/* Return type — which form this box belongs to */}
      <TableCell className="px-6 pt-5">
        <span className="text-[13px] font-medium text-foreground">{q.returnType}</span>
      </TableCell>

      {/* Box number */}
      <TableCell className="px-6 pt-5">
        <div className="flex flex-col items-start gap-0.5">
          <code className="font-mono text-[13px] font-medium text-primary">{q.boxName}</code>
          <span className="text-[13px] text-muted-foreground">{humanName(q)}</span>
        </div>
      </TableCell>

      {/* Confidence — its own column, consistent with the other steps */}
      <TableCell className="px-6 pt-5">
        <ConfidenceBadge level={conf.level} reason={conf.reason} />
      </TableCell>

      {/* Calculation rule — a plain-English reading of the box's calculation;
         the SQL itself is generated into the next column. */}
      <TableCell className="px-6 py-4">
        <p className="mb-1.5 text-[13px] text-muted-foreground">Calculated from the field map</p>
        <p className="text-sm leading-relaxed text-foreground">
          {describeCalculation(q)}
        </p>
      </TableCell>

      {/* SQL query — generated from the rule; the placeholder fills the column
         so the cell matches the generated SQL block and leaves no empty gap. */}
      <TableCell className="px-6 py-4">
        {ready ? (
          <SqlView sql={sql} />
        ) : (
          <div className="flex min-h-[3.25rem] w-full items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 px-3 py-2 text-[13px] text-muted-foreground">
            Not generated
          </div>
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
