/**
 * Maintenance data — the seed universe and the pure logic for the Maintenance
 * tool (sidebar item between Query Builder and Approvals).
 *
 * Maintenance re-checks each PUBLISHED country against the internet, on a
 * schedule or on demand, and surfaces the changes an AI found across the four
 * onboarding areas (Frequencies & Deadlines, Tax Forms, Form Annotations & Return Boxes, Tax
 * Rules). Each change needs a decision — Accept or Keep original — and accepted,
 * approved, published changes are written back into the country's onboarded data.
 *
 * What's real vs demo: the country set is derived from the real published
 * countries (`COUNTRIES.filter(status === "published")`). Everything else here —
 * schedules, runs, the changes themselves, their AI context and source links,
 * versions — is deterministic demo scaffolding so the screens can show every
 * state. Zainab approves/adjusts these values; nothing here is real per-country
 * maintenance data. The live mutations (decisions, runs started this session,
 * schedule edits, approvals, publishes) live in `maint-store.ts`.
 *
 * The next-scheduled-date math (R5) is the one piece here that is real logic, not
 * scaffolding: it is pure and reused by both the schedule dialog's live preview
 * and the table's "Next scheduled date" column.
 */

import { COUNTRIES } from "../countries/page";
import type { Role, Message } from "@/lib/approvals";

/* ── The published-country universe ───────────────────────────────────────────
   Only published countries are maintained. Derived from the canonical list so a
   newly-published country appears here automatically. Computed lazily (a function,
   not a top-level const) so the module can take part in an import cycle with the
   Countries page without reading COUNTRIES before it's defined. */
export type MaintainedCountry = { code: string; name: string };

export function maintainedCountries(): MaintainedCountry[] {
  return COUNTRIES.filter((c) => c.status === "published").map((c) => ({
    code: c.code.toLowerCase(),
    name: c.name,
  }));
}

/* ── Schedules (R5) ───────────────────────────────────────────────────────── */

export type ScheduleType = "none" | "daily" | "weekly" | "monthly" | "quarterly" | "yearly";

export const SCHEDULE_TYPES: { value: ScheduleType; label: string }[] = [
  { value: "none", label: "None" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
];

export const SCHEDULE_LABEL: Record<ScheduleType, string> = Object.fromEntries(
  SCHEDULE_TYPES.map((s) => [s.value, s.label]),
) as Record<ScheduleType, string>;

export type Schedule = {
  type: ScheduleType;
  /** ISO date (YYYY-MM-DD), start of the schedule. Absent when type is none. */
  startDate?: string;
  /** HH:mm, 24h. Absent when type is none. */
  startTime?: string;
};

/* ── Changes, runs, countries ─────────────────────────────────────────────── */

export type Area = "return-types" | "tax-forms" | "box-mapping" | "tax-rules";

export const AREA_LABEL: Record<Area, string> = {
  "return-types": "Frequencies & Deadlines",
  "tax-forms": "Tax Forms",
  "box-mapping": "Form Annotations & Return Boxes",
  "tax-rules": "Tax Rules Generation",
};

export type ChangeType = "added" | "changed" | "removed";

export const CHANGE_TYPE_LABEL: Record<ChangeType, string> = {
  added: "Added",
  changed: "Changed",
  removed: "Removed",
};

export type Decision = "pending" | "accepted" | "kept";

export type MaintChange = {
  id: string;
  area: Area;
  changeType: ChangeType;
  /** The raw information the AI found. */
  aiContext: string;
  sourceUrl: string;
  sourceLabel: string;
  /** ISO date the AI found it. */
  foundAt: string;
  /** Value currently in the onboarded data. null → "—" (Added). */
  original: string | null;
  /** Value the AI found. null → "—" (Removed). */
  updated: string | null;
  decision: Decision;
  /** For View in depth (R7): the field the change touches. `returnType` lets the
     focused preview pull that return's real rows for context; `label` names the
     affected field. */
  target: { returnType?: string; label: string };
  /** R8 — an accepted change to a box's English calculation flags that Query
     Builder row as "Calculation changed". Carries the box id to flag. */
  flagsCalcBoxId?: string;
  /** The period a newly-required box or form takes effect from (ISO date). Forms
     and mapping rules are valid for a period, so a new box/form isn't edited into
     the current rules — accepting it creates a new rule-set version effective
     from this date, leaving the historical set intact for earlier periods. Set
     on "added" changes; absent on edits to an existing rule. */
  validFrom?: string;
};

export type RunStatus =
  | "in-progress"
  | "updates-found"
  | "no-updates"
  | "failed"
  | "waiting-approval";

export type RunApproval = "pending" | "approved" | "sent-back";

export type MaintRun = {
  id: string;
  code: string;
  /** ISO — when the run started. */
  runAt: string;
  status: RunStatus;
  changes: MaintChange[];
  /** The seat that made the decisions, once every change is decided. */
  decidedByRole?: Role;
  /** Set when a consultant sends the run for a Tax Expert's approval. */
  sentForApproval?: boolean;
  approval?: RunApproval;
  approvalThread?: Message[];
  /** ISO — when published; version is the country's post-publish version. */
  publishedAt?: string;
  publishedVersion?: string;
  /** ISO — when the alert was acknowledged (hidden early). */
  acknowledgedAt?: string;
};

export type MaintCountry = {
  code: string;
  name: string;
  schedule: Schedule;
  /** ISO — the current version was published at. */
  version: string;
  /** Runs, newest last; the last one is the "latest run" the table/alerts read. */
  runs: MaintRun[];
};

/* ── Derived table status (R4) ────────────────────────────────────────────── */

export type TableStatus =
  | "scheduled"
  | "not-scheduled"
  | "in-progress"
  | "updates-found"
  | "no-updates"
  | "failed"
  | "waiting-approval"
  | "ready-to-publish"
  | "applied";

export const TABLE_STATUS_LABEL: Record<TableStatus, string> = {
  scheduled: "Scheduled",
  "not-scheduled": "Not scheduled",
  "in-progress": "In progress",
  "updates-found": "Updates found",
  "no-updates": "No updates found",
  failed: "Failed",
  "waiting-approval": "Waiting for approval",
  "ready-to-publish": "Ready to publish",
  applied: "Maintenance changes applied",
};

/* Badge tint per status — muted/neutral when inert, amber while it needs a look
   or decision, red on failure, green once ready or applied. Same semantic
   palette as the rest of ATLAS. */
export const TABLE_STATUS_TONE: Record<TableStatus, string> = {
  scheduled: "bg-muted text-muted-foreground",
  "not-scheduled": "bg-muted text-muted-foreground",
  "in-progress": "bg-attention-quiet text-attention-foreground",
  "updates-found": "bg-attention-quiet text-attention-foreground",
  "no-updates": "bg-muted text-muted-foreground",
  failed: "bg-risk-quiet text-risk-foreground",
  "waiting-approval": "bg-brand-quiet text-primary",
  "ready-to-publish": "bg-settled-quiet text-settled-foreground",
  applied: "bg-settled-quiet text-settled-foreground",
};

/* ── Period-aware rule sets ───────────────────────────────────────────────────
   Forms and mapping rules are valid for a period. A newly-required box or form
   therefore can't just be added to the current rules — the current rules must
   keep working for historical periods, filed on the form version that was valid
   then. So an "added" change recommends creating a NEW rule-set version effective
   from its period, rather than editing the existing set. Edits to an existing
   rule (a changed deadline, rate or calculation) stay in place; only additions
   spawn a new set. */
export function needsNewRuleSet(ch: MaintChange): boolean {
  return ch.changeType === "added";
}

/** The effective-from label for a change that spawns a new rule set, or "—". */
export function validFromLabel(ch: MaintChange): string {
  return ch.validFrom ? fmtDate(ch.validFrom) : "—";
}

/** The latest run for a country, or null if it has never run. */
export function latestRun(c: MaintCountry): MaintRun | null {
  return c.runs.length ? c.runs[c.runs.length - 1] : null;
}

/** Decisions decided / total for a run (R6 progress "4 of 9 decided"). */
export function runProgress(run: MaintRun): { decided: number; total: number } {
  return {
    decided: run.changes.filter((ch) => ch.decision !== "pending").length,
    total: run.changes.length,
  };
}

export function allDecided(run: MaintRun): boolean {
  return run.changes.length > 0 && run.changes.every((ch) => ch.decision !== "pending");
}

export function acceptedCount(run: MaintRun): number {
  return run.changes.filter((ch) => ch.decision === "accepted").length;
}

/** Every change kept as original — the run closes without publishing (R8). */
export function allKept(run: MaintRun): boolean {
  return allDecided(run) && acceptedCount(run) === 0;
}

/** The status the table row shows for a country, derived from its latest run and
    schedule. Published/applied is carried on the run once published. */
export function tableStatus(c: MaintCountry): TableStatus {
  const run = latestRun(c);
  if (run) {
    if (run.publishedAt) return "applied";
    if (run.status === "in-progress") return "in-progress";
    if (run.status === "failed") return "failed";
    if (run.status === "waiting-approval") return "waiting-approval";
    if (run.status === "updates-found") {
      if (allDecided(run)) {
        // Every change kept → nothing to publish, the run closes and the country
        // goes back to its scheduled baseline (R8).
        if (acceptedCount(run) === 0) {
          return c.schedule.type === "none" ? "not-scheduled" : "scheduled";
        }
        const needsApproval = run.decidedByRole === "consultant";
        // Consultant's decisions must be approved before publish.
        if (needsApproval && run.sentForApproval && run.approval !== "approved") {
          return "waiting-approval";
        }
        if (!needsApproval || run.approval === "approved") return "ready-to-publish";
        // Decided by a consultant, accepted ≥ 1, not yet sent for approval.
      }
      return "updates-found";
    }
    if (run.status === "no-updates") return "no-updates";
  }
  return c.schedule.type === "none" ? "not-scheduled" : "scheduled";
}

/* ── Next scheduled date (R5) — pure, real logic ──────────────────────────────
   The one non-scaffolding computation here. Given a schedule, returns the next
   run Date at or after `from`, or null when the type is none. Rules:
   - daily: every day at the start time
   - weekly: every 7 days from the start date
   - monthly: same day each month; clamp to the last day when the month is short
     (a 31st start runs 30 Apr, 28/29 Feb)
   - quarterly: every 3 months, same month-end clamp
   - yearly: same date each year; 29 Feb → 28 Feb in non-leap years
   - if the start date/time is in the future, the next date is the start itself. */

function parseTime(startTime?: string): { h: number; m: number } {
  const [h, m] = (startTime ?? "09:00").split(":").map((n) => parseInt(n, 10));
  return { h: Number.isFinite(h) ? h : 9, m: Number.isFinite(m) ? m : 0 };
}

function lastDayOfMonth(year: number, monthIndex: number): number {
  // monthIndex 0..11; day 0 of next month is the last day of this month.
  return new Date(year, monthIndex + 1, 0).getDate();
}

/** A date `monthsToAdd` months after the anchor, keeping the anchor day-of-month
    but clamping to the month end when the target month is shorter. */
function addMonthsClamped(anchor: Date, monthsToAdd: number, day: number, h: number, m: number): Date {
  const total = anchor.getFullYear() * 12 + anchor.getMonth() + monthsToAdd;
  const year = Math.floor(total / 12);
  const monthIndex = total % 12;
  const d = Math.min(day, lastDayOfMonth(year, monthIndex));
  return new Date(year, monthIndex, d, h, m, 0, 0);
}

export function nextScheduledDate(schedule: Schedule, from: Date = new Date()): Date | null {
  if (schedule.type === "none" || !schedule.startDate) return null;
  const { h, m } = parseTime(schedule.startTime);
  const [sy, sm, sd] = schedule.startDate.split("-").map((n) => parseInt(n, 10));
  const start = new Date(sy, sm - 1, sd, h, m, 0, 0);

  // Future start → the next date is the start itself.
  if (start.getTime() > from.getTime()) return start;

  switch (schedule.type) {
    case "daily": {
      const next = new Date(from.getFullYear(), from.getMonth(), from.getDate(), h, m, 0, 0);
      if (next.getTime() <= from.getTime()) next.setDate(next.getDate() + 1);
      return next;
    }
    case "weekly": {
      const dayMs = 86_400_000;
      const elapsed = from.getTime() - start.getTime();
      const periods = Math.ceil(elapsed / (7 * dayMs));
      let next = new Date(start.getTime() + periods * 7 * dayMs);
      if (next.getTime() <= from.getTime()) next = new Date(next.getTime() + 7 * dayMs);
      return next;
    }
    case "monthly":
    case "quarterly":
    case "yearly": {
      const step = schedule.type === "monthly" ? 1 : schedule.type === "quarterly" ? 3 : 12;
      // Walk forward in `step`-month increments from the start until past `from`.
      let k = 0;
      let next = addMonthsClamped(start, 0, sd, h, m);
      while (next.getTime() <= from.getTime()) {
        k += 1;
        next = addMonthsClamped(start, k * step, sd, h, m);
      }
      return next;
    }
  }
}

/** The next scheduled date as a viewer-local display string, or "—" when none. */
export function nextScheduledLabel(schedule: Schedule, from: Date = new Date()): string {
  const next = nextScheduledDate(schedule, from);
  if (!next) return "—";
  return fmtDateTime(next);
}

/* ── Formatting ───────────────────────────────────────────────────────────── */

export function fmtDateTime(d: Date): string {
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${date} · ${time}`;
}

export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** "Last run" style stamp from an ISO string, or "—". */
export function fmtRunWhen(iso?: string): string {
  if (!iso) return "—";
  return fmtDateTime(new Date(iso));
}

/** Today as YYYY-MM-DD in local time — the min for the schedule start date. */
export function todayISODate(from: Date = new Date()): string {
  const y = from.getFullYear();
  const mo = String(from.getMonth() + 1).padStart(2, "0");
  const d = String(from.getDate()).padStart(2, "0");
  return `${y}-${mo}-${d}`;
}

/** Bump a vX.Y version string by a minor (v1.0 → v1.1). */
export function bumpVersion(version: string): string {
  const m = version.match(/^v(\d+)\.(\d+)$/);
  if (!m) return "v1.1";
  return `v${m[1]}.${parseInt(m[2], 10) + 1}`;
}
