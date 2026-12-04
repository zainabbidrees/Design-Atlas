"use client";

import * as React from "react";
import { ChevronLeft, Sparkles, Loader2, CheckCheck, X, CircleAlert } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/pager";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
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
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { useRole } from "@/lib/approvals";
import { calcFlaggedBoxIds } from "@/app/maintenance/maint-store";
import {
  PUBLISHED_COUNTRIES,
  QB_STATUS_LABEL,
  QB_STATUS_TONE,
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
  const country = PUBLISHED_COUNTRIES.find((c) => c.code === code);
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
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(new Set());
  const [generating, setGenerating] = React.useState<ReadonlySet<string>>(new Set());
  const [status, setStatus] = React.useState<QBStatus>(fx.status);
  const [filter, setFilter] = React.useState<string>(ALL);
  const [confirmOverwrite, setConfirmOverwrite] = React.useState<string[] | null>(null);
  const [confirmLeave, setConfirmLeave] = React.useState(false);
  const [page, setPage] = React.useState(1);

  const visible = filter === ALL ? rows : rows.filter((r) => r.returnType === filter);
  const selectedVisible = visible.filter((r) => selected.has(r.id));
  const allVisibleSelected = visible.length > 0 && selectedVisible.length === visible.length;

  // Pagination keeps the table short; selection and Generate still act on the
  // whole current filter, not just the page on screen (R3).
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageNow = Math.min(page, pageCount);
  const paged = visible.slice((pageNow - 1) * PAGE_SIZE, pageNow * PAGE_SIZE);
  React.useEffect(() => setPage(1), [filter]);

  const dirty = rows.some((r) => (sql[r.id] ?? "") !== (saved[r.id] ?? ""));
  const allHaveSql = rows.every((r) => (sql[r.id] ?? "").trim() !== "");
  const changedCount = rows.filter((r) => r.calcChanged).length;
  const readOnly = status === "waiting-approval";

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

  function setRowSql(id: string, value: string) {
    setSql((prev) => ({ ...prev, [id]: value }));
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
          if (row) next[id] = row.sql;
        }
        return next;
      });
      setGenerating(new Set());
      setSelected(new Set());
      toast.success(`Generated ${ids.length} ${ids.length === 1 ? "query" : "queries"}`, {
        description: "Not saved yet — review, then Save.",
      });
    }, 1400);
  }

  function onSave() {
    setSaved({ ...sql });
    toast.success("Draft saved", {
      description: isDeveloper
        ? "Your review counts as verified for these queries."
        : "Saved. Send for approval when you're ready.",
    });
    if (status === "not-started") setStatus("in-progress");
  }

  function onPublish() {
    setStatus("published");
    toast.success(`${country?.name ?? "Country"} published`, {
      description: `All ${rows.length} queries are live.`,
    });
  }

  function onSendForApproval() {
    setStatus("waiting-approval");
    toast.success("Sent for approval", {
      description: `${country?.name ?? "Country"} · ${rows.length} queries to a developer.`,
    });
  }

  function handleBack() {
    if (dirty) setConfirmLeave(true);
    else onBack();
  }

  // Why Publish / Send is blocked, as a short reason for the tooltip.
  const blockReason = !allHaveSql
    ? "Every row needs SQL first."
    : changedCount > 0
      ? `${changedCount} ${changedCount === 1 ? "row" : "rows"} flagged — review the changed calculation.`
      : dirty
        ? "Save your changes first."
        : null;
  const canPublish = isDeveloper && blockReason === null;
  const canSend = !isDeveloper && allHaveSql && !dirty && changedCount === 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Header — country, status, version, back. */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-3.5" /> All countries
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
            {country?.name ?? code.toUpperCase()}
          </h1>
          <StatusBadge status={status} />
          <span className="text-sm text-muted-foreground" data-numeric>
            {fx.version}
          </span>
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
          <Table className="w-full min-w-[960px] table-fixed [&_tbody_tr:nth-child(even)]:bg-muted/40">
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
                <TableHead className="w-[15%] px-6">Return type</TableHead>
                <TableHead className="w-[16%] px-6">Box name</TableHead>
                <TableHead className="w-[30%] px-6">Calculation</TableHead>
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
                      {r.calcChanged && (
                        <span className="mt-1.5 flex w-fit items-center gap-1 rounded-full bg-risk-quiet px-2 py-0.5 text-[11px] font-medium text-risk-foreground">
                          <CircleAlert className="size-3" aria-hidden /> Calculation changed
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-[14px] text-muted-foreground">
                      {r.english}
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
            </TableBody>
          </Table>
        </div>

        {pageCount > 1 && (
          <div className="flex items-center justify-end border-t border-border p-4">
            <Pager page={pageNow} pageCount={pageCount} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Footer — Save plus Publish (developer) or Send for approval (others). */}
      {!readOnly && (
        <div className="sticky bottom-0 flex items-center justify-end gap-3 rounded-xl border border-border bg-card/85 p-4 backdrop-blur">
          <Button variant="outline" onClick={onSave} disabled={!dirty}>
            Save changes
          </Button>
          {isDeveloper ? (
            <PublishButton canPublish={canPublish} reason={blockReason} onPublish={onPublish} />
          ) : (
            <SendButton canSend={canSend} reason={blockReason} onSend={onSendForApproval} />
          )}
        </div>
      )}

      {readOnly && (
        <div className="flex items-center gap-2 rounded-xl border border-brand-edge bg-brand-quiet px-4 py-3 text-sm text-primary">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          Waiting for a developer to review and approve. The table is read-only until then.
        </div>
      )}

      {/* R4 — replace-existing-SQL confirm */}
      <AlertDialog open={confirmOverwrite !== null} onOpenChange={(o) => !o && setConfirmOverwrite(null)}>
        <AlertDialogContent className="gap-6 p-6">
          <AlertDialogHeader className="gap-3">
            <AlertDialogTitle className="text-xl">Replace existing SQL?</AlertDialogTitle>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              Some of the selected rows already have SQL. Generating will replace what&rsquo;s
              there. This can&rsquo;t be undone once you Save.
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
        <AlertDialogContent className="gap-6 p-6">
          <AlertDialogHeader className="gap-3">
            <AlertDialogTitle className="text-xl">Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              You have unsaved queries. If you leave now, those changes are lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction onClick={onBack}>Leave</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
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

/* Publish / Send buttons wrap a disabled control in a tooltip that explains why
   it's blocked — a disabled button alone never says what's missing. */
function PublishButton({
  canPublish,
  reason,
  onPublish,
}: {
  canPublish: boolean;
  reason: string | null;
  onPublish: () => void;
}) {
  const btn = (
    <Button onClick={onPublish} disabled={!canPublish}>
      Publish
    </Button>
  );
  if (canPublish) return btn;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0}>{btn}</span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}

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
