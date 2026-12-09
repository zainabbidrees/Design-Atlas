"use client";

import * as React from "react";
import Link from "next/link";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { type DateRange } from "react-day-picker";
import { Pager } from "@/components/pager";
import {
  ScrollText,
  ArrowRight,
  CalendarDays,
  X,
  Inbox,
  ShieldAlert,
  TriangleAlert,
  RotateCw,
  Lock,
  Eye,
  Building2,
} from "lucide-react";
import { countryName } from "@/lib/countries";
import { PAGE_FRAME } from "@/lib/page-frame";
import { FlagChip } from "@/components/flag-chip";
import { PageHeader } from "@/components/page-header";
import { useRole, ROLE_LABEL, type Role } from "@/lib/approvals";
import { useMaintenance, maintenanceAuditEntries } from "../maintenance/maint-store";
import { USERS } from "@/lib/team";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { avatarUrl } from "@/lib/configuration";
import {
  AUDIT_ENTRIES,
  type AuditEntry,
  STAGE_LABEL,
  actionTone,
  initialsOf,
  auditCountryCodes,
  auditUserNames,
  hasWorkspaceEntries,
  byNewest,
  formatWhen,
  dayKey,
} from "./audit-data";

/* ───────────────────────────────────────────────────────────────────────────
   Audit log — the read-only record of every MANUAL action across country
   onboarding and approval. Who did what, where, and when.

   Seven columns, fixed order (R3): Country · User · Stage · Action · Date & time
   · Before · After. Newest first, 25 to a page. Before/After carry a status
   (Pending → Approved) or a value (Box 12 → Box 14); a missing side shows an em
   dash, long values are cut off here and shown in full when you open the row.

   Three filters (R4), freely combined: Country, User (inactive people included,
   so their history stays findable), and Date. Changing any one returns to page 1.

   Access (R1): Tax Experts and Administrators have it by default; anyone else is
   turned away. The log is read-only — there is no edit or delete control on the
   screen, by design.
   ─────────────────────────────────────────────────────────────────────────── */

const ALL = "all";
/* The Country filter's special value for workspace-level entries (no country). */
const WORKSPACE = "__workspace__";

/* A workspace-level entry has no country — it's a Configuration action. */
function isWorkspace(e: AuditEntry): boolean {
  return !e.countryCode;
}

/* Which seats carry Audit log View by default (R1). Tax Consultants and
   Developers can be granted it in Configuration; that wiring lives with the
   per-user permission model, so here the two default-granted seats stand in. */
function canViewAudit(role: Role): boolean {
  return role === "tax_expert" || role === "admin";
}

/* The names of people whose seat is now inactive — the User filter still lists
   them (R4), and their rows still show their name (R3). */
const INACTIVE_NAMES = new Set(USERS.filter((u) => !u.active).map((u) => u.name));

/* Name → email, so the actor avatar can resolve the same profile picture the rest
   of the product uses (Configuration, Approvals). */
const USER_EMAIL = new Map(USERS.map((u) => [u.name, u.email]));

/* Local calendar-day key for a picked Date, to match an entry's dayKey. */
function dayKeyOfDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/* The compact label for the date-range trigger. Drops the year on the "from"
   side when both ends share it, so a range reads "3 Dec – 5 Dec 2026". */
function fmtDay(d: Date, withYear: boolean): string {
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });
}
function dateRangeLabel(range?: DateRange): string {
  if (!range?.from) return "Any date";
  const { from, to } = range;
  if (!to || dayKeyOfDate(to) === dayKeyOfDate(from)) return fmtDay(from, true);
  const sameYear = from.getFullYear() === to.getFullYear();
  return `${fmtDay(from, !sameYear)} – ${fmtDay(to, true)}`;
}

/* ── Cell primitives ────────────────────────────────────────────────────────── */

/* Actor avatar — the person's profile picture (same source as the rest of the
   product), falling back to their initials while it loads or when unknown. Dimmed
   for people whose seat is now inactive. */
function UserAvatar({ name, active = true }: { name: string; active?: boolean }) {
  const email = USER_EMAIL.get(name);
  return (
    <Avatar className={`size-7 shrink-0 ${active ? "" : "opacity-60"}`}>
      {email ? <AvatarImage src={avatarUrl(email)} alt="" /> : null}
      <AvatarFallback className="bg-muted text-[11px] font-medium text-foreground">
        {initialsOf(name)}
      </AvatarFallback>
    </Avatar>
  );
}

/* The Country column's content for a row: a flag + name for country work, or a
   neutral "Workspace" marker for a configuration action that belongs to no
   country. Shared by the table row and the details panel. */
function ScopeCell({ entry, size = 22 }: { entry: AuditEntry; size?: number }) {
  if (isWorkspace(entry)) {
    return (
      <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
        <span
          style={{ width: size, height: size }}
          className="flex shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
        >
          <Building2 className="size-3.5" aria-hidden />
        </span>
        <span className="truncate">Workspace</span>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
      <FlagChip code={entry.countryCode!} size={size} />
      <span className="truncate">{countryName(entry.countryCode!)}</span>
    </span>
  );
}

/* The clean short label for a value: the part before the first delimiter
   (": 15th of…", " (yearly…)", " − note_credito"), so a long value reads
   "Deadline" / "Annual client listing" rather than a cut-off "…". */
function shortLabel(v: string): string {
  const t = v.trim();
  // A natural label prefix before a delimiter (":", "(", a dash, …) — kept whole
  // (e.g. "Annual client listing", "Deadline", "VAT return").
  const cut = t.search(/[:([{/,–—−]/);
  if (cut > 0) return t.slice(0, cut).trim() || t;
  // No delimiter: if it's long (a filename, identifier or phrase) keep just the
  // first token so the cell never shows a cut-off "…"; the full value is one click
  // away in the drawer.
  if (t.length > 16) {
    const c2 = t.search(/[\s_.]/);
    if (c2 > 0) return t.slice(0, c2).trim();
  }
  return t;
}

/* True when a value was shortened (or is long) — i.e. the table shows less than
   the full text, so the row needs its "view details" affordance. */
function valueNeedsDetail(v?: string): boolean {
  if (!v) return false;
  return shortLabel(v) !== v.trim() || v.length > 16;
}

/* A Before/After value in the table: muted em dash when absent, otherwise a
   short, clean label (never a cut-off "…"). The full text is reached from the
   row's own "view details" column (not inline), so this cell is just the value. */
function ValueCell({ value, tone }: { value?: string; tone: "before" | "after" }) {
  if (!value) {
    return (
      <span className="text-muted-foreground/60" aria-label="none">
        —
      </span>
    );
  }
  return (
    <span
      title={value}
      className={`block truncate ${
        tone === "after" ? "text-foreground" : "text-muted-foreground"
      }`}
      data-numeric
    >
      {shortLabel(value)}
    </span>
  );
}

/* A compact select filter — label above the control (ATLAS form pattern). */
function SelectFilter({
  label,
  value,
  placeholder,
  onChange,
  children,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="px-0.5 text-xs font-medium text-muted-foreground">{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 w-[190px] bg-card">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}

/* ── Row details (R5) ───────────────────────────────────────────────────────── */

/* A small section label — uppercase, muted, consistent across the panel. */
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
      {children}
    </span>
  );
}

/* One labelled field in the meta grid — label above value. */
function Meta({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <SectionLabel>{label}</SectionLabel>
      <div className="text-sm text-foreground">{children}</div>
    </div>
  );
}

/* One side of the before/after comparison — a bordered panel with its own label.
   The new value reads as the current state (card surface, medium weight); the
   previous one recedes (sunken, muted). An absent side shows an em dash. */
function ValuePanel({
  label,
  value,
  emphasis,
}: {
  label: string;
  value?: string;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border border-border p-3.5 ${
        emphasis ? "bg-card" : "bg-muted/40"
      }`}
    >
      <SectionLabel>{label}</SectionLabel>
      {value ? (
        <span
          className={`break-words text-sm ${
            emphasis ? "font-medium text-foreground" : "text-muted-foreground"
          }`}
          data-numeric
        >
          {value}
        </span>
      ) : (
        <span className="text-sm text-muted-foreground/50">—</span>
      )}
    </div>
  );
}

function EntryDetails({ entry }: { entry: AuditEntry }) {
  const when = formatWhen(entry.at);
  const inactive = INACTIVE_NAMES.has(entry.user);
  return (
    <div className="flex flex-col">
      {/* Summary — which country, which stage, and the action taken */}
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          {isWorkspace(entry) ? (
            <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Building2 className="size-5" aria-hidden />
            </span>
          ) : (
            <FlagChip code={entry.countryCode!} size={38} />
          )}
          <div className="min-w-0 leading-tight">
            <div className="truncate text-base font-medium text-foreground">
              {isWorkspace(entry) ? "Workspace" : countryName(entry.countryCode!)}
            </div>
            <div className="truncate text-sm text-muted-foreground">{STAGE_LABEL[entry.stage]}</div>
          </div>
        </div>
        <Badge variant={actionTone(entry.action)} className="shrink-0">
          {entry.action}
        </Badge>
      </div>

      {/* Who, when, and the field touched */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 px-5 py-5">
        <Meta label="User">
          <span className="flex flex-wrap items-center gap-2">
            <UserAvatar name={entry.user} active={!inactive} />
            <span>{entry.user}</span>
            {inactive ? <Badge variant="neutral">Inactive</Badge> : null}
          </span>
        </Meta>
        <Meta label="Date & time">
          <span data-numeric>
            {when.date} <span className="mx-0.5 text-border">·</span> {when.time}
          </span>
        </Meta>
        {entry.field ? (
          <Meta label="Field" className="col-span-2">
            {entry.field}
          </Meta>
        ) : null}
      </div>

      {/* The change — previous → new, side by side */}
      <div className="border-t border-border px-5 py-5">
        <div className="mb-3">
          <SectionLabel>The change</SectionLabel>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-3">
          <ValuePanel label="Previous value" value={entry.before} />
          <div className="flex items-center justify-center">
            <ArrowRight className="size-4 text-muted-foreground/50" aria-hidden />
          </div>
          <ValuePanel label="New value" value={entry.after} emphasis />
        </div>
      </div>

      {/* Any note left with the action (e.g. a rejection reason) */}
      {entry.comment ? (
        <div className="border-t border-border px-5 py-5">
          <div className="mb-2">
            <SectionLabel>Comment</SectionLabel>
          </div>
          <p className="rounded-xl border border-border bg-muted/40 p-3.5 text-sm leading-relaxed text-foreground">
            {entry.comment}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/* ── Loading skeleton — the table's own rhythm ──────────────────────────────── */
function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-4 border-b border-border bg-muted/40 px-4 py-2.5">
        {["w-20", "w-24", "w-28", "w-20", "w-24", "w-16", "w-16"].map((w, i) => (
          <Skeleton key={i} className={`h-3 ${w}`} />
        ))}
      </div>
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border px-4 py-3.5 last:border-0">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/* ── Chrome ──────────────────────────────────────────────────────────────────
   Shared frame so every state (table, empty, no-access, error) sits in the same
   sidebar + header. */
function Chrome({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar active="audit" />
      <SidebarInset className="bg-card">{children}</SidebarInset>
    </SidebarProvider>
  );
}

/* ── Page ───────────────────────────────────────────────────────────────────── */
export default function AuditLogPage() {
  const [role] = useRole();
  const [loading, setLoading] = React.useState(true);
  const [error] = React.useState(false); // reserved for the real event stream

  const [country, setCountry] = React.useState<string>(ALL);
  const [user, setUser] = React.useState<string>(ALL);
  // A date range, not a single day (R4) — from/to inclusive, either side optional.
  const [range, setRange] = React.useState<DateRange | undefined>(undefined);
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<AuditEntry | null>(null);

  // Rows per page are sized to fit the visible area, so the table never scrolls —
  // you page through instead. Recomputed on resize from the real header/row heights.
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const [pageSize, setPageSize] = React.useState(12);

  React.useEffect(() => {
    const t = setTimeout(() => setLoading(false), 420);
    return () => clearTimeout(t);
  }, []);

  const allow = canViewAudit(role);

  React.useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const measure = () => {
      const avail = el.clientHeight;
      if (avail <= 0) return;
      const headerH = el.querySelector("thead")?.getBoundingClientRect().height ?? 44;
      const rowH = el.querySelector("tbody tr")?.getBoundingClientRect().height ?? 60;
      const n = Math.max(5, Math.floor((avail - headerH) / rowH));
      setPageSize((prev) => (prev === n ? prev : n));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading, allow]);

  // The live maintenance-stage entries (R10) merge in with the static log.
  const maint = useMaintenance();
  const allEntries = React.useMemo(
    () => [...maintenanceAuditEntries(maint), ...AUDIT_ENTRIES],
    [maint],
  );

  // Filter options come from the log itself, so the selects only offer what's present.
  const countryCodes = React.useMemo(() => auditCountryCodes(allEntries).sort((a, b) =>
    countryName(a).localeCompare(countryName(b)),
  ), [allEntries]);
  const userNames = React.useMemo(() => auditUserNames(allEntries), [allEntries]);
  const showWorkspace = React.useMemo(() => hasWorkspaceEntries(allEntries), [allEntries]);

  // Day-key bounds for the range filter. YYYY-MM-DD compares correctly as a
  // string, so an entry falls in range when its day is ≥ from and ≤ to.
  const fromKey = range?.from ? dayKeyOfDate(range.from) : undefined;
  const toKey = range?.to ? dayKeyOfDate(range.to) : fromKey;

  const filtered = React.useMemo(() => {
    return allEntries.filter((e) => {
      if (country === WORKSPACE) {
        if (!isWorkspace(e)) return false;
      } else if (country !== ALL && e.countryCode !== country) {
        return false;
      }
      if (user !== ALL && e.user !== user) return false;
      if (fromKey || toKey) {
        const k = dayKey(e.at);
        if (fromKey && k < fromKey) return false;
        if (toKey && k > toKey) return false;
      }
      return true;
    }).sort(byNewest);
  }, [allEntries, country, user, fromKey, toKey]);

  // Any filter change returns to page 1 so matches aren't hidden off-page (R4).
  React.useEffect(() => {
    setPage(1);
  }, [country, user, fromKey, toKey]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const filtersActive = country !== ALL || user !== ALL || !!range?.from;

  function clearFilters() {
    setCountry(ALL);
    setUser(ALL);
    setRange(undefined);
  }

  const rangeLabel =
    filtered.length === 0
      ? "No entries"
      : `${start + 1}–${Math.min(start + pageSize, filtered.length)} of ${filtered.length}`;

  // ── Access guard (R1) — Tax Experts and Administrators only ──────────────────
  if (!loading && !allow) {
    return (
      <Chrome>
        <main className={`${PAGE_FRAME} flex flex-1 items-center justify-center py-20`}>
          <div className="flex max-w-sm flex-col items-center gap-3 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
              <ShieldAlert className="size-6" />
            </span>
            <h1 className="text-xl">You don&apos;t have access to the Audit log</h1>
            <p className="text-sm text-muted-foreground">
              Audit log access is granted to Approvers and Administrators. You&apos;re signed in as
              a {ROLE_LABEL[role]} — ask an administrator to grant you access in Configuration.
            </p>
            <Button asChild className="mt-1">
              <Link href="/countries">Go to home</Link>
            </Button>
          </div>
        </main>
      </Chrome>
    );
  }

  return (
    <Chrome>
      <main className={`${PAGE_FRAME} flex h-[100dvh] flex-col gap-6 overflow-hidden py-6`}>
        {/* Header — the shared PageHeader, with the read-only pill as its action. */}
        <PageHeader
          title="Audit log"
          subtitle="Every manual change across country onboarding and workspace configuration — who did it, where, and when. System and AI actions aren't recorded here."
          action={
            <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground">
              <Lock className="size-3.5" /> Read-only
            </span>
          }
        />

        {/* Filters (R4) */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <SelectFilter label="Country" value={country} placeholder="All countries" onChange={setCountry}>
              <SelectItem value={ALL}>All countries</SelectItem>
              {showWorkspace ? (
                <SelectItem value={WORKSPACE}>
                  <span className="flex items-center gap-2">
                    <Building2 className="size-3.5 text-muted-foreground" /> Workspace
                  </span>
                </SelectItem>
              ) : null}
              {countryCodes.map((code) => (
                <SelectItem key={code} value={code}>
                  {countryName(code)}
                </SelectItem>
              ))}
            </SelectFilter>

            <SelectFilter label="User" value={user} placeholder="All users" onChange={setUser}>
              <SelectItem value={ALL}>All users</SelectItem>
              {userNames.map((name) => (
                <SelectItem key={name} value={name}>
                  <span className="flex items-center gap-2">
                    {name}
                    {INACTIVE_NAMES.has(name) ? (
                      <span className="text-xs text-muted-foreground">· Inactive</span>
                    ) : null}
                  </span>
                </SelectItem>
              ))}
            </SelectFilter>

            {/* Date — a range (from–to), inclusive; combines with the other two */}
            <div className="flex flex-col gap-1.5">
              <label className="px-0.5 text-xs font-medium text-muted-foreground">Date range</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={`h-9 w-[240px] justify-start bg-card font-normal ${
                      range?.from ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    <CalendarDays className="text-muted-foreground" />
                    {dateRangeLabel(range)}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto p-0">
                  <Calendar
                    mode="range"
                    numberOfMonths={2}
                    selected={range}
                    onSelect={setRange}
                    autoFocus
                  />
                  {range?.from ? (
                    <div className="flex justify-end border-t border-border p-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 text-muted-foreground"
                        onClick={() => setRange(undefined)}
                      >
                        <X /> Clear range
                      </Button>
                    </div>
                  ) : null}
                </PopoverContent>
              </Popover>
            </div>

            {filtersActive ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-9 text-muted-foreground"
              >
                <X /> Clear filters
              </Button>
            ) : null}
          </div>

          {!loading && !error ? (
            <span className="pb-2 text-xs text-muted-foreground" data-numeric>
              {rangeLabel}
            </span>
          ) : null}
        </div>

        {/* Body: loading · error · empty · no-results · table.
            Wrapped in a flex-1 region so the table fills the remaining height and
            scrolls on its own — the page itself stays fixed and the pager is always
            in view (we page rather than scroll the whole screen). */}
        <div className="flex min-h-0 flex-1 flex-col">
        {loading ? (
          <TableSkeleton />
        ) : error ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
            <TriangleAlert className="size-8 text-risk-foreground" />
            <p className="text-sm font-medium text-foreground">Couldn&apos;t load the audit log</p>
            <p className="max-w-[42ch] text-sm text-muted-foreground">
              Something went wrong fetching the change history. Try again in a moment.
            </p>
            <Button variant="outline" size="sm" className="mt-1">
              <RotateCw /> Retry
            </Button>
          </div>
        ) : AUDIT_ENTRIES.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
            <ScrollText className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">Nothing logged yet</p>
            <p className="max-w-[42ch] text-sm text-muted-foreground">
              Manual changes and approval decisions will appear here as the team onboards countries.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-20 text-center">
            <Inbox className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">No entries match these filters</p>
            <p className="max-w-[42ch] text-sm text-muted-foreground">
              Nothing was logged for this combination. Widen or clear the filters to see more of the
              history.
            </p>
            <Button variant="outline" size="sm" onClick={clearFilters} className="mt-1">
              <X /> Clear filters
            </Button>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card">
            <div
              ref={bodyRef}
              className="min-h-0 flex-1 overflow-hidden [&_[data-slot=table-container]]:overflow-visible"
            >
              <Table className="w-full table-fixed">
                <TableHeader>
                  <TableRow className="hover:bg-transparent [&>th]:sticky [&>th]:top-0 [&>th]:z-10 [&>th]:bg-muted [&>th]:px-3 [&>th]:py-3">
                    {/* The seven data columns share the width equally (table-fixed,
                        no widths), so they're evenly spaced and fill the table. The
                        Details column is just wide enough for the eye, so there's no
                        empty gap at the right end. */}
                    <TableHead>Country</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Date &amp; time</TableHead>
                    <TableHead>Previous value</TableHead>
                    <TableHead>New value</TableHead>
                    <TableHead className="w-14 text-left">
                      <span className="sr-only">Details</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((entry, i) => {
                    const when = formatWhen(entry.at);
                    const inactive = INACTIVE_NAMES.has(entry.user);
                    // The row needs its view-details affordance only when a value
                    // is shown shortened; otherwise the details column shows a dash.
                    const needsDetail =
                      valueNeedsDetail(entry.before) || valueNeedsDetail(entry.after);
                    return (
                      <TableRow
                        key={entry.id}
                        className="rise cursor-pointer [&>td]:px-3 [&>td]:py-4"
                        style={{ "--index": i } as React.CSSProperties}
                        onClick={() => setSelected(entry)}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelected(entry);
                          }
                        }}
                        aria-label={`${entry.action} on ${STAGE_LABEL[entry.stage]}, ${
                          isWorkspace(entry) ? "Workspace" : countryName(entry.countryCode!)
                        }, by ${entry.user}`}
                      >
                        {/* Country (or a Workspace marker for a config action) */}
                        <TableCell>
                          <ScopeCell entry={entry} />
                        </TableCell>

                        {/* User (name shown even when inactive) */}
                        <TableCell>
                          <span className="flex min-w-0 items-center gap-2">
                            <UserAvatar name={entry.user} active={!inactive} />
                            <span className="truncate text-sm text-foreground">{entry.user}</span>
                            {inactive ? (
                              <Badge variant="neutral" className="shrink-0">
                                Inactive
                              </Badge>
                            ) : null}
                          </span>
                        </TableCell>

                        {/* Stage */}
                        <TableCell
                          className="truncate text-sm text-muted-foreground"
                          title={STAGE_LABEL[entry.stage]}
                        >
                          {STAGE_LABEL[entry.stage]}
                        </TableCell>

                        {/* Action */}
                        <TableCell>
                          <Badge variant={actionTone(entry.action)}>{entry.action}</Badge>
                        </TableCell>

                        {/* Date & time (viewer local) — stacked to keep the column narrow */}
                        <TableCell className="text-sm text-muted-foreground" data-numeric>
                          <div className="whitespace-nowrap">{when.date}</div>
                          <div className="whitespace-nowrap text-xs text-muted-foreground/80">
                            {when.time}
                          </div>
                        </TableCell>

                        {/* Previous value */}
                        <TableCell className="text-sm">
                          <ValueCell value={entry.before} tone="before" />
                        </TableCell>

                        {/* New value */}
                        <TableCell className="text-sm">
                          <ValueCell value={entry.after} tone="after" />
                        </TableCell>

                        {/* Details — the eye where a value is shortened, else a dash */}
                        <TableCell className="text-left">
                          {needsDetail ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelected(entry);
                              }}
                              aria-label="View details"
                              className="inline-flex rounded-sm text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <Eye className="size-[1.15rem]" />
                            </button>
                          ) : (
                            <span className="text-muted-foreground/50" aria-hidden>
                              —
                            </span>
                          )}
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

        {/* Pagination (R3) — pinned below the scrolling table, always in view */}
        {!loading && !error && filtered.length > 0 ? (
          <Pager page={current} pageCount={pageCount} onPageChange={setPage} />
        ) : null}
      </main>

      {/* Row details (R5) */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[40rem]"
        >
          <SheetHeader className="gap-1 border-b border-border p-5">
            <SheetTitle className="flex items-center gap-2">
              <ScrollText className="size-4 text-primary" /> Entry details
            </SheetTitle>
            <SheetDescription>
              The full record, with the complete previous and new values.
            </SheetDescription>
          </SheetHeader>
          {selected ? (
            <div className="flex-1 overflow-y-auto">
              <EntryDetails entry={selected} />
            </div>
          ) : null}
          <SheetFooter className="flex-row justify-end border-t border-border p-4">
            <SheetClose asChild>
              <Button variant="outline">Close</Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </Chrome>
  );
}
