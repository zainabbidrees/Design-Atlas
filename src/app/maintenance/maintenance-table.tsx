"use client";

import * as React from "react";
import { Settings2, Wrench, Globe } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { PageHeader } from "@/components/page-header";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import { useRole } from "@/lib/approvals";
import { useComply } from "../query-builder/comply-store";
import { useMaintenance, startRun, finishRun, ensureMaintCountry } from "./maint-store";
import { AlertSection } from "./alert-section";
import { ScheduleDialog } from "./schedule-dialog";
import {
  SCHEDULE_LABEL,
  TABLE_STATUS_LABEL,
  TABLE_STATUS_TONE,
  tableStatus,
  latestRun,
  nextScheduledLabel,
  fmtRunWhen,
  type MaintCountry,
  type TableStatus,
} from "./maint-data";

/* R2/R4 — the Maintenance screen: the alert section on top, the maintenance
   table below. One row per published country with its schedule, next run, last
   run, status, a settings gear and a Run maintenance button. */

/* A run is blocked while there's open work on the latest run: it's running, or
   its changes are still waiting for a decision, approval or publish. */
const BUSY_STATUSES: TableStatus[] = [
  "in-progress",
  "updates-found",
  "waiting-approval",
  "ready-to-publish",
];

function runBlockReason(c: MaintCountry): string | null {
  const st = tableStatus(c);
  if (st === "in-progress") return "A run is already in progress.";
  if (BUSY_STATUSES.includes(st)) return "Last run's changes are still waiting for a decision or approval.";
  return null;
}

function StatusBadge({ status }: { status: TableStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium",
        TABLE_STATUS_TONE[status],
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {TABLE_STATUS_LABEL[status]}
    </span>
  );
}

export function MaintenanceTable({
  onReview,
}: {
  onReview: (code: string, runId: string) => void;
}) {
  const store = useMaintenance();
  const comply = useComply();
  const [role] = useRole();
  const countries = store.countries;
  const [scheduleCode, setScheduleCode] = React.useState<string | null>(null);
  const [confirmCode, setConfirmCode] = React.useState<string | null>(null);

  // Publish-through: any country that finished onboarding and was published via
  // the Comply pipeline gets a Maintenance row, so a freshly-onboarded country
  // (e.g. Belgium) flows straight into this tool without being hardcoded here.
  React.useEffect(() => {
    for (const [code, stage] of Object.entries(comply.stages)) {
      if (stage === "published") ensureMaintCountry(code);
    }
  }, [comply.stages]);

  // Start a run and, after a short simulated search, finish it with updates. A
  // manual run never touches the next scheduled date (R4).
  const runMaintenance = React.useCallback(
    (code: string) => {
      const runId = startRun(code, role);
      if (!runId) return;
      const name = countries.find((c) => c.code === code)?.name ?? code.toUpperCase();
      toast.info(`Maintenance started for ${name} — checking for updates…`);
      window.setTimeout(() => finishRun(code, runId, "updates"), 2400);
    },
    [role, countries],
  );

  const scheduleCountry = scheduleCode ? countries.find((c) => c.code === scheduleCode) : null;
  const confirmCountry = confirmCode ? countries.find((c) => c.code === confirmCode) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Maintenance"
        subtitle="Keep each published country in step with the real world. Maintenance re-checks a country against the internet on a schedule or on demand, and surfaces the changes to review and apply."
      />

      <AlertSection
        countries={countries}
        role={role}
        onReview={onReview}
        onRunMaintenance={runMaintenance}
      />

      {countries.length === 0 && store.hydrated ? (
        <EmptyState />
      ) : countries.length === 0 ? (
        <div className="h-48 animate-pulse rounded-xl border border-border bg-muted/30" />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[920px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-6">Country</TableHead>
                  <TableHead className="px-6">Schedule type</TableHead>
                  <TableHead className="px-6">Next scheduled date</TableHead>
                  <TableHead className="px-6">Last run</TableHead>
                  <TableHead className="px-6">Status</TableHead>
                  <TableHead className="px-6 text-center">Settings</TableHead>
                  <TableHead className="px-6 text-right">Run maintenance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {countries.map((c) => {
                  const run = latestRun(c);
                  const status = tableStatus(c);
                  const blocked = runBlockReason(c);
                  return (
                    <TableRow key={c.code} className="hover:bg-muted/40">
                      <TableCell className="px-6 py-3.5 font-medium text-foreground">
                        {c.name}
                        <span className="ml-2 text-xs font-normal text-muted-foreground">{c.version}</span>
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-muted-foreground">
                        {SCHEDULE_LABEL[c.schedule.type]}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-muted-foreground">
                        {c.schedule.type === "none" ? "—" : nextScheduledLabel(c.schedule)}
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-muted-foreground">
                        {fmtRunWhen(run?.runAt)}
                      </TableCell>
                      <TableCell className="px-6 py-3.5">
                        <StatusBadge status={status} />
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-center">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Schedule settings for ${c.name}`}
                          onClick={() => setScheduleCode(c.code)}
                        >
                          <Settings2 className="size-4" />
                        </Button>
                      </TableCell>
                      <TableCell className="px-6 py-3.5 text-right">
                        <RunButton
                          blocked={blocked}
                          onRun={() => setConfirmCode(c.code)}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Schedule settings (R5) */}
      {scheduleCountry ? (
        <ScheduleDialog
          key={scheduleCountry.code}
          country={scheduleCountry}
          role={role}
          open={scheduleCode !== null}
          onOpenChange={(open) => !open && setScheduleCode(null)}
        />
      ) : null}

      {/* Run confirmation (R4) */}
      <AlertDialog open={confirmCode !== null} onOpenChange={(open) => !open && setConfirmCode(null)}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">Run maintenance for {confirmCountry?.name}?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              Re-checks {confirmCountry?.name}&rsquo;s return types, forms, return boxes and rules.
              You review anything found before it&apos;s applied.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmCode) runMaintenance(confirmCode);
                setConfirmCode(null);
              }}
            >
              Run maintenance
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function RunButton({ blocked, onRun }: { blocked: string | null; onRun: () => void }) {
  const btn = (
    <Button size="sm" variant="outline" className="gap-1.5" disabled={!!blocked} onClick={onRun}>
      <Wrench className="size-4" /> Run maintenance
    </Button>
  );
  if (!blocked) return btn;
  // A disabled button doesn't fire pointer events, so wrap it for the tooltip.
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-block">{btn}</span>
      </TooltipTrigger>
      <TooltipContent>{blocked}</TooltipContent>
    </Tooltip>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
        <Globe className="size-5" aria-hidden />
      </span>
      <p className="text-[15px] font-medium text-foreground">No published countries yet</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Maintenance covers published countries. Once a country&apos;s onboarding is published, it
        appears here to be scheduled and re-checked.
      </p>
    </div>
  );
}
