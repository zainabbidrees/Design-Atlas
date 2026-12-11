"use client";

import * as React from "react";
import { ArrowRight, Database } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/pager";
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
import { Fin } from "@/components/brand/fin";
import { ROLE_PERSON, useRole } from "@/lib/approvals";
import {
  QB_COUNTRIES,
  COMPLY_STATUS_LABEL,
  COMPLY_STATUS_TONE,
  allComplyRows,
  complySummary,
  type ComplyStatus,
} from "./qb-data";
import { useComply } from "./comply-store";

const ALL = "__all__";
const PAGE_SIZE = 10;

/* The Query Builder's landing screen. Once a country's five onboarding steps are
   approved, its return boxes are provisioned in Comply (the upstream data source).
   This screen reports, per return box ID, whether that data has arrived — so the
   editor can see what's ready before moving on to build each country's queries.
   Continue opens the country dashboard. */

export function ComplyStatus({ onContinue }: { onContinue: () => void }) {
  const [role] = useRole();
  // Only countries sent to Comply have their data provisioned, so the landing lists
  // exactly those — read live from the shared pipeline store.
  const comply = useComply();
  const sent = React.useMemo(() => new Set(Object.keys(comply.stages)), [comply]);
  const sentCountries = React.useMemo(() => QB_COUNTRIES.filter((c) => sent.has(c.code)), [sent]);
  const rows = React.useMemo(() => allComplyRows().filter((r) => sent.has(r.code)), [sent]);
  const [country, setCountry] = React.useState<string>(ALL);
  const [status, setStatus] = React.useState<string>(ALL);
  const [page, setPage] = React.useState(1);

  const summary = React.useMemo(() => complySummary(rows), [rows]);

  const visible = rows.filter(
    (r) => (country === ALL || r.code === country) && (status === ALL || r.status === status),
  );
  React.useEffect(() => setPage(1), [country, status]);

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageNow = Math.min(page, pageCount);
  const paged = visible.slice((pageNow - 1) * PAGE_SIZE, pageNow * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-5">
      {/* Welcome header — same hero as the dashboard, greeting the current seat. */}
      <div className="flex flex-col gap-3">
        <Fin state="idle" size={52} title="Fin" className="text-primary" />
        <div className="flex flex-col gap-1">
          <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
            Welcome back, {ROLE_PERSON[role].name.split(" ")[0]}.
          </h1>
          <p className="text-[15px] text-muted-foreground">
            Onboarding is approved for the countries below. Before you build their queries, here&rsquo;s
            whether each return box&rsquo;s data has come through from Comply.
          </p>
        </div>
      </div>

      {/* Summary — how many IDs have arrived, are pending, or errored. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label="Received" count={summary.received} status="received" />
        <StatTile label="Pending" count={summary.pending} status="pending" />
        <StatTile label="Error" count={summary.error} status="error" />
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {/* Toolbar — country + status filters (left), Continue (right). */}
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="flex items-center gap-2">
            <label htmlFor="comply-country" className="text-sm text-muted-foreground">
              Country
            </label>
            <Select value={country} onValueChange={setCountry}>
              <SelectTrigger id="comply-country" className="h-9 w-[14rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All countries ({summary.total})</SelectItem>
                {sentCountries.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="comply-status" className="text-sm text-muted-foreground">
              Status
            </label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="comply-status" className="h-9 w-[13rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All statuses</SelectItem>
                <SelectItem value="received">Received ({summary.received})</SelectItem>
                <SelectItem value="pending">Pending ({summary.pending})</SelectItem>
                <SelectItem value="error">Error ({summary.error})</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button className="ml-auto" onClick={onContinue}>
            Continue to countries <ArrowRight />
          </Button>
        </div>

        <div className="overflow-x-auto">
          <Table className="w-full min-w-[820px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="px-6">Country</TableHead>
                <TableHead className="px-6">Return type</TableHead>
                <TableHead className="px-6">Box name</TableHead>
                <TableHead className="px-6">Comply ID</TableHead>
                <TableHead className="px-6">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.map((r) => (
                <TableRow key={`${r.code}:${r.id}`} className="hover:bg-transparent">
                  <TableCell className="px-6 py-3.5 font-medium text-foreground">{r.country}</TableCell>
                  <TableCell className="px-6 py-3.5 text-muted-foreground">{r.returnType}</TableCell>
                  <TableCell className="px-6 py-3.5">
                    <span className="font-mono text-[13px] text-foreground">{r.boxName}</span>
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    <span className="font-mono text-[13px] text-muted-foreground" data-numeric>
                      {r.complyId}
                    </span>
                  </TableCell>
                  <TableCell className="px-6 py-3.5">
                    <StatusBadge status={r.status} />
                  </TableCell>
                </TableRow>
              ))}
              {paged.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="px-6 py-14 text-center text-sm text-muted-foreground">
                    No return box IDs match this filter.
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
    </div>
  );
}

function StatTile({
  label,
  count,
  status,
}: {
  label: string;
  count: number;
  status: ComplyStatus;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-card px-5 py-4">
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "grid size-8 place-items-center rounded-full",
            COMPLY_STATUS_TONE[status],
          )}
        >
          <Database className="size-4" aria-hidden />
        </span>
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <span className="text-2xl font-semibold tracking-tight text-foreground" data-numeric>
        {count}
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: ComplyStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium",
        COMPLY_STATUS_TONE[status],
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {COMPLY_STATUS_LABEL[status]}
    </span>
  );
}
