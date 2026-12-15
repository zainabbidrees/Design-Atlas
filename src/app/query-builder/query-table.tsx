"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Sparkles, Loader2, CheckCheck, X, CircleAlert, RotateCcw, Pencil, CalendarDays } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/pager";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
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
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Fin } from "@/components/brand/fin";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { PAGE_FRAME } from "@/lib/page-frame";
import { toast } from "sonner";
import { useRole, submitForApproval, ROLE_PERSON } from "@/lib/approvals";
import { calcFlaggedBoxIds } from "@/app/maintenance/maint-store";
import {
  loadComply,
  setComplyStage,
  approveQueries,
  sendQueriesBack,
} from "./comply-store";
import {
  QB_STATUS_LABEL,
  QB_STATUS_TONE,
  qbCountryName,
  qbFixture,
  returnTypesForCountry,
  rowsForCountry,
  type QBRow,
  type QBStatus,
} from "./qb-data";

const ALL = "__all__";
const PAGE_SIZE = 8;

/* R3–R7 — one country's query table. Each row is a calculated box; the developer
   (or an editor with access) fills its SQL by hand or with Generate, saves a
   draft, and then publishes (developer) or sends for approval (anyone else). */

export function QueryTable({ code, onBack }: { code: string; onBack: () => void }) {
  const countryName = qbCountryName(code);
  const fx = qbFixture(code);
  // A published maintenance run can flag a box's calculation as changed (R8).
  // Folded in from the maintenance store (which hydrates after mount), so the
  // first server and client render match and only then does the flag appear.
  const baseRows = React.useMemo<QBRow[]>(() => rowsForCountry(code), [code]);
  // A published maintenance run can flag a box's calculation as changed (R8).
  // Read from the (client-only) maintenance store after mount, so the first
  // render matches the server and the flags fold in once hydrated.
  const [maintFlags, setMaintFlags] = React.useState<ReadonlySet<string>>(() => new Set());
  React.useEffect(() => {
    setMaintFlags(calcFlaggedBoxIds(code));
  }, [code]);
  const rows: QBRow[] = maintFlags.size
    ? baseRows.map((r) => (maintFlags.has(r.boxName) ? { ...r, calcChanged: true } : r))
    : baseRows;
  const returnTypes = React.useMemo(() => returnTypesForCountry(code), [code]);

  const [role] = useRole();
  const isDeveloper = role === "developer";

  /* Working state. `sql` is what's in each box now; `saved` is the last saved
     draft, so we can tell when there are unsaved changes. */
  const initial = React.useMemo(
    () => Object.fromEntries(rows.map((r) => [r.id, r.seededSql])),
    [rows],
  );
  const [sql, setSql] = React.useState<Record<string, string>>(initial);
  const [saved, setSaved] = React.useState<Record<string, string>>(initial);
  // The plain-English calculation each row carries is the AI's reading of the
  // box. It's editable here: an editor who disagrees adjusts it, and Generate
  // writes the SQL from the adjusted calculation (R: "if the user does not agree
  // with what is in Calculation, have that value adjusted before generating").
  const initialCalc = React.useMemo(
    () => Object.fromEntries(rows.map((r) => [r.id, r.english])),
    [rows],
  );
  const [calc, setCalc] = React.useState<Record<string, string>>(initialCalc);
  const [savedCalc, setSavedCalc] = React.useState<Record<string, string>>(initialCalc);
  // The period each query reports over — a start and end date the editor picks per
  // box (ISO yyyy-mm-dd strings, empty until set). Saved alongside the draft so a
  // picked date counts as unsaved work like the SQL and calculation do.
  const [startDate, setStartDate] = React.useState<Record<string, string>>({});
  const [endDate, setEndDate] = React.useState<Record<string, string>>({});
  const [savedStart, setSavedStart] = React.useState<Record<string, string>>({});
  const [savedEnd, setSavedEnd] = React.useState<Record<string, string>>({});
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set());
  const [generating, setGenerating] = React.useState<ReadonlySet<string>>(new Set());
  const [status, setStatus] = React.useState<QBStatus>(fx.status);
  // The country's live stage is owned by the shared comply pipeline store (set when
  // it was sent to Comply from the dashboard, and updated as it moves here). Seed
  // from the store before the browser paints, so an already-advanced country (e.g.
  // one waiting for approval) never flashes its editable state first. SSR renders
  // fx.status; the client corrects to the stored stage ahead of paint.
  React.useLayoutEffect(() => {
    const stage = loadComply().stages[code.toLowerCase()];
    if (stage) setStatus(stage);
  }, [code]);
  const [filter, setFilter] = React.useState<string>(ALL);
  // Second filter — surface the boxes whose SQL is still empty, so they can be
  // selected and generated on their own without touching the ones already written.
  const [sqlFilter, setSqlFilter] = React.useState<"all" | "empty" | "written">("all");
  const [confirmOverwrite, setConfirmOverwrite] = React.useState<string[] | null>(null);
  const [confirmLeave, setConfirmLeave] = React.useState(false);
  // Where an intercepted in-app navigation was headed, held while the leave dialog
  // is open so "Leave" can follow through to it.
  const pendingHref = React.useRef<string | null>(null);
  const router = useRouter();
  const [page, setPage] = React.useState(1);
  // Rows whose "Calculation changed" flag the user has reviewed and cleared, so
  // they no longer block sending or publishing (R8).
  const [reviewed, setReviewed] = React.useState<ReadonlySet<string>>(new Set());

  // Return-type filter first, then the SQL (empty / written) filter on top. Counts
  // are over the return-type scope, so the "Show" options can say how many of each.
  const scope = filter === ALL ? rows : rows.filter((r) => r.returnType === filter);
  const isEmpty = (r: QBRow) => (sql[r.id] ?? "").trim() === "";
  const emptyCount = scope.filter(isEmpty).length;
  const writtenCount = scope.length - emptyCount;
  const visible =
    sqlFilter === "empty"
      ? scope.filter(isEmpty)
      : sqlFilter === "written"
        ? scope.filter((r) => !isEmpty(r))
        : scope;
  const selectedVisible = visible.filter((r) => selected.has(r.id));
  const allVisibleSelected = visible.length > 0 && selectedVisible.length === visible.length;

  // Pagination keeps the table short; selection and Generate still act on the
  // whole current filter, not just the page on screen (R3).
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageNow = Math.min(page, pageCount);
  const paged = visible.slice((pageNow - 1) * PAGE_SIZE, pageNow * PAGE_SIZE);
  React.useEffect(() => setPage(1), [filter, sqlFilter]);

  const dirty = rows.some(
    (r) =>
      (sql[r.id] ?? "") !== (saved[r.id] ?? "") ||
      (calc[r.id] ?? "") !== (savedCalc[r.id] ?? "") ||
      (startDate[r.id] ?? "") !== (savedStart[r.id] ?? "") ||
      (endDate[r.id] ?? "") !== (savedEnd[r.id] ?? ""),
  );
  // A calculation an editor has changed from the AI's original reading.
  const calcEdited = (id: string) => {
    const orig = initialCalc[id] ?? "";
    return (calc[id] ?? "") !== orig;
  };
  const allHaveSql = rows.every((r) => (sql[r.id] ?? "").trim() !== "");
  // A flagged row stops blocking once its changed calculation has been reviewed.
  const changedCount = rows.filter((r) => r.calcChanged && !reviewed.has(r.id)).length;
  // Table cells are read-only once the queries leave the editor's hands: with a
  // developer for approval (reviewing), approved and awaiting the dashboard Publish,
  // or already published (locked).
  const reviewing = status === "waiting-approval";
  const locked = status === "ready-to-publish" || status === "published";
  const readOnly = reviewing || locked;
  // Start / end dates stay pickable for whoever currently holds the table: the
  // editor while drafting, and the developer while reviewing for approval. The SQL
  // and calculation stay read-only during review — only the dates open up for the
  // developer. Once approved or published (locked), the dates are read-only too.
  const canEditDates = !locked && (!reviewing || isDeveloper);

  /* Warn before leaving with unsaved work (R5). */
  React.useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  /* Browser close/refresh is covered above; in-app navigation (the sidebar links,
     breadcrumbs) is a plain <Link> Next.js would follow silently. While there's
     unsaved work, intercept a click that would leave this page and show the same
     confirm first, remembering where it was headed (R5 / qb-leave). */
  React.useEffect(() => {
    if (!dirty) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return;
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href]") as
        | HTMLAnchorElement
        | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      if (!href.startsWith("/") || anchor.target === "_blank") return;
      // Same-page links (hash, or back to here) don't count as leaving.
      if (href === window.location.pathname || href.startsWith("#")) return;
      e.preventDefault();
      pendingHref.current = href;
      setConfirmLeave(true);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  function setRowSql(id: string, value: string) {
    setSql((prev) => ({ ...prev, [id]: value }));
  }

  function setRowCalc(id: string, value: string) {
    setCalc((prev) => ({ ...prev, [id]: value }));
  }

  function setRowStart(id: string, value: string | undefined) {
    setStartDate((prev) => ({ ...prev, [id]: value ?? "" }));
  }
  function setRowEnd(id: string, value: string | undefined) {
    setEndDate((prev) => ({ ...prev, [id]: value ?? "" }));
  }

  /* Put a row's calculation back to the AI's original reading. */
  function resetCalc(id: string) {
    setCalc((prev) => ({ ...prev, [id]: initialCalc[id] ?? "" }));
  }

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(visible.map((r) => r.id)));
  }
  function clearAll() {
    setSelected(new Set());
  }

  /* R8 — clear a row's "Calculation changed" flag once the user has looked at the
     new calculation and the SQL. With no flags left, Send / Publish unblocks. */
  function markReviewed(id: string) {
    setReviewed((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    toast.success("Marked reviewed", { description: "The changed-calculation flag is cleared." });
  }

  /* R4 — Generate. Fills the SQL for each selected row from its calculation. If a
     selected row already has SQL, confirm before replacing it. */
  function onGenerate() {
    const ids = selectedVisible.map((r) => r.id);
    if (ids.length === 0) return;
    const overwrite = ids.filter((id) => (sql[id] ?? "").trim() !== "");
    if (overwrite.length > 0) setConfirmOverwrite(ids);
    else runGenerate(ids);
  }

  function runGenerate(ids: string[]) {
    setConfirmOverwrite(null);
    setGenerating(new Set(ids));
    window.setTimeout(() => {
      setSql((prev) => {
        const next = { ...prev };
        for (const id of ids) {
          const row = rows.find((r) => r.id === id);
          if (!row) continue;
          // Generate from the row's calculation. When an editor has adjusted it,
          // the SQL is written from that adjusted reading — carried as a leading
          // comment so it's clear the human-corrected calculation drove it.
          next[id] = calcEdited(id)
            ? `-- Calculation (adjusted): ${(calc[id] ?? "").trim()}\n${row.sql}`
            : row.sql;
        }
        return next;
      });
      setGenerating(new Set());
      setSelected(new Set());
      const adjusted = ids.filter(calcEdited).length;
      toast.success(`Generated ${ids.length} ${ids.length === 1 ? "query" : "queries"}`, {
        description: adjusted
          ? `${adjusted} written from an adjusted calculation. Not saved yet — review, then Save.`
          : "Not saved yet — review, then Save.",
      });
    }, 1400);
  }

  function onSave() {
    setSaved({ ...sql });
    setSavedCalc({ ...calc });
    setSavedStart({ ...startDate });
    setSavedEnd({ ...endDate });
    toast.success("Draft saved", {
      description: isDeveloper
        ? "Your review counts as verified."
        : "Send for approval when you're ready.",
    });
    if (status === "not-started") {
      setStatus("in-progress");
      setComplyStage(code, "in-progress");
    }
  }

  function onSendForApproval() {
    setStatus("waiting-approval");
    setComplyStage(code, "waiting-approval");
    // Record the submission so it reaches the Developer approval queue with a link
    // back to this table (step 6 / Query Builder → /query-builder?country=code).
    submitForApproval({
      id: `${code}:step6`,
      code,
      country: countryName,
      step: 6,
      stepLabel: "Query Builder",
      submittedBy: ROLE_PERSON[role],
      returnTypesCount: returnTypes.length,
      summary: `Query Builder SQL for ${countryName}'s ${returnTypes.length} return types`,
    });
    toast.success("Sent for approval", {
      description: `${countryName} · ${rows.length} queries to a developer.`,
    });
  }

  // A developer approves the queries: the country becomes ready to publish, and the
  // dashboard's Send to Comply turns into Publish (the consultant is notified).
  function onApprove() {
    setStatus("ready-to-publish");
    approveQueries(code);
    toast.success(`${countryName} queries approved`, {
      description: "Ready to publish from the Countries dashboard.",
    });
  }

  // A developer sends the queries back to the editor to rework.
  function onSendBack() {
    setStatus("in-progress");
    sendQueriesBack(code);
    toast("Queries sent back", {
      description: `${countryName} returned to the editor to rework.`,
    });
  }

  function handleBack() {
    if (dirty) setConfirmLeave(true);
    else onBack();
  }

  // Why Send is blocked, as a short reason for the tooltip.
  const blockReason = !allHaveSql
    ? "Every row needs SQL first."
    : changedCount > 0
      ? `${changedCount} ${changedCount === 1 ? "row" : "rows"} flagged — review the changed calculation.`
      : dirty
        ? "Save your changes first."
        : null;
  const canSend = allHaveSql && !dirty && changedCount === 0;

  return (
    <>
      <main className={`${PAGE_FRAME} flex flex-1 flex-col gap-5 py-6`}>
      {/* Header — country, status, back. */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-3.5" /> Back
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
            {countryName}
          </h1>
          <StatusBadge status={status} />
        </div>
      </div>

      {/* One card: toolbar + table + footer actions. */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {/* Toolbar — return-type filter (left), select + generate (right). */}
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="flex items-center gap-2">
            <label htmlFor="qb-return" className="text-sm text-muted-foreground">
              Return type
            </label>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger id="qb-return" className="h-9 w-[16rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All return types</SelectItem>
                {returnTypes.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="qb-show" className="text-sm text-muted-foreground">
              Show
            </label>
            <Select
              value={sqlFilter}
              onValueChange={(v) => setSqlFilter(v as "all" | "empty" | "written")}
            >
              <SelectTrigger id="qb-show" className="h-9 w-[15rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All rows ({scope.length})</SelectItem>
                <SelectItem value="empty">Needs SQL ({emptyCount})</SelectItem>
                <SelectItem value="written">Already written ({writtenCount})</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {!readOnly && (
            <div className="ml-auto flex items-center gap-2">
              {selectedVisible.length > 0 && (
                <span className="text-sm text-muted-foreground" data-numeric>
                  {selectedVisible.length} selected
                </span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => (allVisibleSelected ? clearAll() : selectAll())}
                disabled={visible.length === 0}
              >
                {allVisibleSelected ? (
                  <>
                    <X /> Clear all
                  </>
                ) : (
                  <>
                    <CheckCheck /> Select all
                  </>
                )}
              </Button>
              <Button
                size="sm"
                onClick={onGenerate}
                disabled={selectedVisible.length === 0 || generating.size > 0}
              >
                <Sparkles /> Generate
              </Button>
            </div>
          )}
        </div>

        {/* The boxes table */}
        <div className="overflow-x-auto">
          <Table className="w-full min-w-[1240px] table-fixed [&_tbody_tr:nth-child(even)]:bg-muted/40">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {!readOnly && (
                  <TableHead className="w-12 pl-6 pr-0">
                    <Checkbox
                      checked={
                        allVisibleSelected
                          ? true
                          : selectedVisible.length > 0
                            ? "indeterminate"
                            : false
                      }
                      onCheckedChange={(v) => (v ? selectAll() : clearAll())}
                      aria-label="Select all"
                      disabled={visible.length === 0}
                    />
                  </TableHead>
                )}
                <TableHead className="w-[11%] px-6">Return type</TableHead>
                <TableHead className="w-[12%] px-6">Box name</TableHead>
                {/* Box ID — the box's database id(s), from its SQL. Shown in the
                    Query Builder table to the editor and the developer. */}
                <TableHead className="w-[9%] px-6">Box ID</TableHead>
                <TableHead className="w-[11%] px-6">Start date</TableHead>
                <TableHead className="w-[11%] px-6">End date</TableHead>
                <TableHead className="w-[21%] px-6">Calculation</TableHead>
                <TableHead className="px-6">SQL Query</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.map((r) => {
                const isGen = generating.has(r.id);
                const value = sql[r.id] ?? "";
                return (
                  <TableRow key={r.id} className="hover:bg-transparent align-top">
                    {!readOnly && (
                      <TableCell className="pl-6 pr-0 pt-4">
                        <Checkbox
                          checked={selected.has(r.id)}
                          onCheckedChange={() => toggleRow(r.id)}
                          aria-label={`Select ${r.boxName}`}
                        />
                      </TableCell>
                    )}
                    <TableCell className="px-6 py-4 text-muted-foreground">{r.returnType}</TableCell>
                    <TableCell className="px-6 py-4">
                      <span className="font-mono text-[13px] text-foreground">{r.boxName}</span>
                      {r.calcChanged && !reviewed.has(r.id) && (
                        <div className="mt-1.5 flex w-fit flex-col items-start gap-1">
                          <span className="flex items-center gap-1 rounded-full bg-risk-quiet px-2 py-0.5 text-[11px] font-medium text-risk-foreground">
                            <CircleAlert className="size-3" aria-hidden /> Calculation changed
                          </span>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => markReviewed(r.id)}
                              className="inline-flex items-center gap-1 rounded-sm text-[11px] font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                              <CheckCheck className="size-3" aria-hidden /> Mark reviewed
                            </button>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="px-6 py-4 align-top">
                      {r.boxIds.length ? (
                        <span className="block whitespace-normal font-mono text-[12.5px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                          {r.boxIds.join(", ")}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="px-6 py-4 align-top">
                      {!canEditDates ? (
                        <span className="text-[13.5px] text-muted-foreground">
                          {fmtDate(startDate[r.id]) || "—"}
                        </span>
                      ) : (
                        <RowDatePicker
                          value={startDate[r.id]}
                          onChange={(iso) => setRowStart(r.id, iso)}
                          label={`Start date for ${r.boxName}`}
                          maxDate={parseISODate(endDate[r.id])}
                        />
                      )}
                    </TableCell>
                    <TableCell className="px-6 py-4 align-top">
                      {!canEditDates ? (
                        <span className="text-[13.5px] text-muted-foreground">
                          {fmtDate(endDate[r.id]) || "—"}
                        </span>
                      ) : (
                        <RowDatePicker
                          value={endDate[r.id]}
                          onChange={(iso) => setRowEnd(r.id, iso)}
                          label={`End date for ${r.boxName}`}
                          minDate={parseISODate(startDate[r.id])}
                        />
                      )}
                    </TableCell>
                    <TableCell className="px-6 py-4 align-top">
                      {readOnly ? (
                        <span className="text-[14px] text-muted-foreground">{calc[r.id] ?? r.english}</span>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          <Textarea
                            value={calc[r.id] ?? ""}
                            onChange={(e) => setRowCalc(r.id, e.target.value)}
                            aria-label={`Calculation for ${r.boxName}`}
                            spellCheck={false}
                            className="min-h-[3.5rem] resize-y text-[13.5px] leading-relaxed"
                          />
                          {calcEdited(r.id) ? (
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-attention-quiet px-2 py-0.5 text-[11px] font-medium text-attention-foreground">
                                <Pencil className="size-3" aria-hidden /> Adjusted
                              </span>
                              <button
                                type="button"
                                onClick={() => resetCalc(r.id)}
                                className="inline-flex items-center gap-1 rounded-sm text-[11px] font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                              >
                                <RotateCcw className="size-3" aria-hidden /> Reset
                              </button>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="px-6 py-3">
                      {isGen ? (
                        <div className="flex min-h-[3.5rem] items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-3 text-sm text-muted-foreground">
                          <Loader2 className="size-4 animate-spin" aria-hidden /> Generating…
                        </div>
                      ) : readOnly ? (
                        <pre className="min-h-[3.5rem] overflow-x-auto rounded-lg border border-border bg-muted/30 px-3 py-2 font-mono text-[12.5px] text-foreground">
                          {value || "—"}
                        </pre>
                      ) : (
                        <Textarea
                          value={value}
                          onChange={(e) => setRowSql(r.id, e.target.value)}
                          placeholder="Write SQL, or select the row and Generate"
                          spellCheck={false}
                          className="min-h-[3.5rem] resize-y font-mono text-[12.5px] leading-relaxed"
                        />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {paged.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={readOnly ? 7 : 8}
                    className="px-6 py-14 text-center text-sm text-muted-foreground"
                  >
                    {sqlFilter === "empty"
                      ? "Every box here already has SQL — nothing left to write."
                      : "No boxes match this filter."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {pageCount > 1 && (
          <div className="flex items-center justify-end border-t border-border p-4">
            <Pager page={pageNow} pageCount={pageCount} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* With a developer for approval: the editor just waits; the developer gets
          the approve/send-back bar below. */}
      {reviewing && !isDeveloper && (
        <div className="flex items-center gap-2 rounded-xl border border-brand-edge bg-brand-quiet px-4 py-3 text-sm text-primary">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          Waiting for a developer to review and approve. The table is read-only until then.
        </div>
      )}
      {/* Queries approved / published: done here — the rest happens on the dashboard. */}
      {locked && (
        <div className="flex items-center gap-2 rounded-xl border border-settled-edge bg-settled-quiet px-4 py-3 text-sm text-settled-foreground">
          <CheckCheck className="size-4 shrink-0" aria-hidden />
          {status === "published"
            ? `Published — all ${rows.length} queries are live.`
            : `Queries approved — publish ${countryName} from the Countries dashboard.`}
        </div>
      )}
      </main>

      {/* Footer — a full-bleed sticky bar (same as the onboarding steps). The editor
          gets Save + Send for approval; a reviewing developer gets Send back +
          Approve. Publishing itself has moved to the Countries dashboard. */}
      {!readOnly && (
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
          <div className={`${PAGE_FRAME} flex items-center justify-end gap-3 py-4`}>
            {blockReason && (
              <span className="mr-auto flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <CircleAlert className="size-3.5 shrink-0 text-risk-foreground" aria-hidden />
                {blockReason}
              </span>
            )}
            <Button variant="outline" onClick={onSave} disabled={!dirty}>
              Save changes
            </Button>
            <SendButton canSend={canSend} reason={blockReason} onSend={onSendForApproval} />
          </div>
        </footer>
      )}
      {reviewing && isDeveloper && (
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
          <div className={`${PAGE_FRAME} flex items-center justify-end gap-3 py-4`}>
            <span className="mr-auto text-[13px] text-muted-foreground">
              Review the {rows.length} queries, then approve or send back.
            </span>
            <Button variant="outline" onClick={onSendBack}>
              Send back
            </Button>
            <Button onClick={onApprove}>Approve queries</Button>
          </div>
        </footer>
      )}

      {/* R4 — replace-existing-SQL confirm */}
      <AlertDialog open={confirmOverwrite !== null} onOpenChange={(o) => !o && setConfirmOverwrite(null)}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader className="gap-3">
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">Replace existing SQL?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              Some selected rows already have SQL. Generating replaces it, and that
              can&rsquo;t be undone once you Save.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmOverwrite && runGenerate(confirmOverwrite)}>
              Replace
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* R5 — unsaved-changes on leave */}
      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader className="gap-3">
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">Leave without saving?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              Leave now and your unsaved queries are lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel onClick={() => (pendingHref.current = null)}>Stay</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                // Follow through to an intercepted in-app link, else the Back button.
                const href = pendingHref.current;
                pendingHref.current = null;
                if (href) router.push(href);
                else onBack();
              }}
            >
              Leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function StatusBadge({ status }: { status: QBStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium",
        QB_STATUS_TONE[status],
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {QB_STATUS_LABEL[status]}
    </span>
  );
}

/* The Send button wraps a disabled control in a tooltip that explains why it's
   blocked — a disabled button alone never says what's missing. */
function SendButton({
  canSend,
  reason,
  onSend,
}: {
  canSend: boolean;
  reason: string | null;
  onSend: () => void;
}) {
  const btn = (
    <Button onClick={onSend} disabled={!canSend}>
      Send for approval
    </Button>
  );
  if (canSend) return btn;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0}>{btn}</span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}

/* ISO yyyy-mm-dd ⇄ Date helpers, matching the returns-view date cells so a picked
   day round-trips the same way across the app. Parsed as a local date (no TZ shift). */
function parseISODate(iso?: string): Date | undefined {
  if (!iso) return undefined;
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  return new Date(y, m - 1, d);
}
function toISODate(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}
function fmtDate(iso?: string): string {
  const d = parseISODate(iso);
  return d
    ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";
}

/* A per-row date cell: shows the picked date (or a placeholder) and opens a calendar
   popover to set or change it. Empty by default. The start/end bounds keep the period
   the right way round — end can't fall before start, and start can't fall after end. */
function RowDatePicker({
  value,
  onChange,
  label,
  minDate,
  maxDate,
}: {
  value?: string;
  onChange: (iso: string | undefined) => void;
  label: string;
  minDate?: Date;
  maxDate?: Date;
}) {
  const [open, setOpen] = React.useState(false);
  const disabled = [
    ...(minDate ? [{ before: minDate }] : []),
    ...(maxDate ? [{ after: maxDate }] : []),
  ];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={label}
          className={`h-8 w-full justify-start gap-1.5 px-2 font-normal ${
            value ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          <CalendarDays className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{value ? fmtDate(value) : "Set date"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={parseISODate(value)}
          onSelect={(d) => {
            onChange(d ? toISODate(d) : undefined);
            setOpen(false);
          }}
          disabled={disabled.length ? disabled : undefined}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
