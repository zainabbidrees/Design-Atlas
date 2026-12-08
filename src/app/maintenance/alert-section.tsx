"use client";

import { useState } from "react";
import { CheckCircle2, CircleAlert, TriangleAlert, RotateCw, Clock, FileCheck2 } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import type { Role } from "@/lib/approvals";
import { acknowledgeAlert } from "./maint-store";
import {
  latestRun,
  allDecided,
  acceptedCount,
  tableStatus,
  fmtDateTime,
  type MaintCountry,
  type MaintRun,
} from "./maint-data";

/* R3 — the alert section. One alert per country whose latest run is in progress
   or finished, each showing the country and run date/time plus the state's line
   and action. "No updates found" and fully-reviewed runs (published, or every
   change kept) auto-hide a week on, or earlier via Acknowledge; runs with
   decisions or approval still pending can't be hidden. */

type AlertKind =
  | "in-progress"
  | "updates-found"
  | "waiting-approval"
  | "no-updates"
  | "failed"
  | "applied"
  | "kept-closed";

type Alert = { country: MaintCountry; run: MaintRun; kind: AlertKind; acknowledgeable: boolean };

const WEEK_MS = 7 * 86_400_000;

function computeAlert(c: MaintCountry, now: number): Alert | null {
  const run = latestRun(c);
  if (!run) return null;
  if (run.acknowledgedAt) return null;

  const applied = !!run.publishedAt;
  const keptClosed =
    run.status === "updates-found" && allDecided(run) && acceptedCount(run) === 0;
  const noUpdates = run.status === "no-updates";

  // Auto-hide the fully-reviewed / no-updates alerts a week after that point.
  if (applied && now - new Date(run.publishedAt!).getTime() > WEEK_MS) return null;
  if ((noUpdates || keptClosed) && now - new Date(run.runAt).getTime() > WEEK_MS) return null;

  let kind: AlertKind;
  let acknowledgeable = false;
  if (run.status === "in-progress") {
    kind = "in-progress";
  } else if (run.status === "failed") {
    kind = "failed";
  } else if (noUpdates) {
    kind = "no-updates";
    acknowledgeable = true;
  } else if (applied) {
    kind = "applied";
    acknowledgeable = true;
  } else if (keptClosed) {
    kind = "kept-closed";
    acknowledgeable = true;
  } else {
    kind = tableStatus(c) === "waiting-approval" ? "waiting-approval" : "updates-found";
  }

  return { country: c, run, kind, acknowledgeable };
}

export function AlertSection({
  countries,
  role,
  onReview,
  onRunMaintenance,
}: {
  countries: MaintCountry[];
  role: Role;
  onReview: (code: string, runId: string) => void;
  onRunMaintenance: (code: string) => void;
}) {
  // Stable "now" for the session's render — used for the 1-week auto-hide window.
  const [now] = useState(() => Date.now());
  const alerts = countries
    .map((c) => computeAlert(c, now))
    .filter((a): a is Alert => a !== null);

  if (alerts.length === 0) return null;

  return (
    <section
      className="overflow-hidden rounded-xl border border-border bg-card"
      aria-label="Maintenance alerts"
    >
      <div className="overflow-x-auto">
        <Table className="w-full min-w-[720px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="px-6">Country</TableHead>
              <TableHead className="px-6">Last run</TableHead>
              <TableHead className="px-6">Status</TableHead>
              <TableHead className="px-6 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {alerts.map((a) => (
              <AlertRow
                key={a.country.code}
                alert={a}
                role={role}
                onReview={onReview}
                onRunMaintenance={onRunMaintenance}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

function AlertRow({
  alert,
  role,
  onReview,
  onRunMaintenance,
}: {
  alert: Alert;
  role: Role;
  onReview: (code: string, runId: string) => void;
  onRunMaintenance: (code: string) => void;
}) {
  const { country, run, kind, acknowledgeable } = alert;
  const when = fmtDateTime(new Date(run.runAt));
  const changeCount = run.changes.length;
  const applied = acceptedCount(run);

  return (
    <TableRow className="hover:bg-muted/40">
      <TableCell className="px-6 py-3.5">
        <span className="flex items-center gap-2.5">
          <AlertIcon kind={kind} />
          <span className="font-medium text-foreground">{country.name}</span>
        </span>
      </TableCell>
      <TableCell className="px-6 py-3.5 whitespace-nowrap text-muted-foreground">{when}</TableCell>
      <TableCell className="px-6 py-3.5 text-muted-foreground">
        {line(kind, changeCount, applied, country.version)}
      </TableCell>
      <TableCell className="px-6 py-3.5 text-right">
        <div className="flex items-center justify-end gap-2">
          {(kind === "updates-found" || kind === "waiting-approval" || kind === "applied") && (
            <Button
              size="sm"
              variant={kind === "applied" ? "outline" : "default"}
              onClick={() => onReview(country.code, run.id)}
            >
              View Updates
            </Button>
          )}
          {kind === "failed" && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => onRunMaintenance(country.code)}
            >
              <RotateCw className="size-4" /> Run again
            </Button>
          )}
          {acknowledgeable && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => acknowledgeAlert(country.code, run.id, role)}
            >
              Acknowledge
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function AlertIcon({ kind }: { kind: AlertKind }) {
  if (kind === "in-progress") return <Spinner className="size-4 text-attention-foreground" />;
  const Icon =
    kind === "failed"
      ? TriangleAlert
      : kind === "applied"
        ? CheckCircle2
        : kind === "waiting-approval"
          ? Clock
          : kind === "no-updates" || kind === "kept-closed"
            ? FileCheck2
            : CircleAlert;
  const tone =
    kind === "failed"
      ? "text-risk-foreground"
      : kind === "applied"
        ? "text-settled-foreground"
        : kind === "waiting-approval"
          ? "text-primary"
          : kind === "no-updates" || kind === "kept-closed"
            ? "text-muted-foreground"
            : "text-attention-foreground";
  return <Icon className={`size-4 shrink-0 ${tone}`} aria-hidden />;
}

function line(kind: AlertKind, changeCount: number, applied: number, version: string): string {
  switch (kind) {
    case "in-progress":
      return "Checking the internet for updates…";
    case "updates-found":
      return `${changeCount} change${changeCount === 1 ? "" : "s"} found — ready to review.`;
    case "waiting-approval":
      return "Waiting for Tax Expert approval.";
    case "no-updates":
      return "No updates found.";
    case "failed":
      return "Maintenance failed.";
    case "applied":
      return `${applied} change${applied === 1 ? "" : "s"} applied — now ${version}.`;
    case "kept-closed":
      return "Reviewed — every change kept as original.";
  }
}
