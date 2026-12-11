"use client";

import { ChevronRight, Database } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Fin } from "@/components/brand/fin";
import { ROLE_PERSON, useRole } from "@/lib/approvals";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  QB_STATUS_LABEL,
  QB_STATUS_TONE,
  qbCountryName,
  qbFixture,
  queriesDone,
  returnTypesForCountry,
  type QBStatus,
} from "./qb-data";
import { useComply } from "./comply-store";

/* R2 — the Query Builder country list. One row per published country, with how
   far its queries have got (done / total), its status and when it last moved.
   Clicking a row opens that country's query table. */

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

export function CountryList({
  onOpen,
  onOpenComply,
}: {
  onOpen: (code: string) => void;
  // Opens the Comply data-status view — kept reachable from the dashboard rather
  // than gating it (the dashboard is the Query Builder's landing).
  onOpenComply?: () => void;
}) {
  // Only countries sent to Comply from the dashboard reach the Query Builder; their
  // stage is read live from the shared pipeline store.
  const comply = useComply();
  const countries = Object.keys(comply.stages)
    .map((code) => ({ code, name: qbCountryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const [role] = useRole();

  return (
    <div className="flex flex-col gap-5">
      {/* Welcome header — same hero as Approvals: greets the current seat, Fin on
          top. The Comply data-status view sits one click away, top-right. */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-3">
          <Fin state="idle" size={52} title="Fin" className="text-primary" />
          <div className="flex flex-col gap-1">
            <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
              Welcome back, {ROLE_PERSON[role].name.split(" ")[0]}.
            </h1>
            <p className="text-[15px] text-muted-foreground">
              Generate, check and publish the SQL for each calculated return box, one approved
              country at a time.
            </p>
          </div>
        </div>
        {onOpenComply ? (
          <Button variant="outline" size="sm" className="shrink-0" onClick={onOpenComply}>
            <Database /> Comply data status
          </Button>
        ) : null}
      </div>

      {countries.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center">
          <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
            <Database className="size-5" aria-hidden />
          </span>
          <p className="text-[15px] font-medium text-foreground">Nothing sent to Comply yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            A country appears here once it&rsquo;s sent to Comply from the Countries dashboard —
            press Send to Comply on an approved country to start building its queries.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[720px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-6">Country</TableHead>
                  <TableHead className="px-6">Return types</TableHead>
                  <TableHead className="px-6">Unfinished queries</TableHead>
                  <TableHead className="px-6">Status</TableHead>
                  <TableHead className="px-6">Last updated</TableHead>
                  <TableHead className="w-12 px-6" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {countries.map((c) => {
                  const fx = qbFixture(c.code);
                  const { done, total } = queriesDone(c.code);
                  const unfinished = total - done;
                  const types = returnTypesForCountry(c.code).length;
                  return (
                    <TableRow
                      key={c.code}
                      className="cursor-pointer"
                      onClick={() => onOpen(c.code)}
                      tabIndex={0}
                      role="button"
                      aria-label={`Open ${c.name} query table`}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onOpen(c.code);
                        }
                      }}
                    >
                      <TableCell className="px-6 py-3.5 font-medium text-foreground">
                        {c.name}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-muted-foreground" data-numeric>
                        {types}
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        <span
                          data-numeric
                          className={unfinished === 0 ? "text-muted-foreground" : "text-foreground"}
                        >
                          {unfinished}
                        </span>
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        <StatusBadge status={comply.stages[c.code]} />
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-muted-foreground">
                        {fx.lastUpdated}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-muted-foreground">
                        <ChevronRight className="size-4" aria-hidden />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
