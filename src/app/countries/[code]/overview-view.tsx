"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ArrowRight,
  ArrowUpRight,
  History,
  Inbox,
  Check,
} from "lucide-react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { PAGE_FRAME } from "@/lib/page-frame";
import { FlagChip } from "@/components/flag-chip";
import { avatarUrl } from "@/lib/configuration";
import { UnknownCountry } from "@/components/states/unknown-country";
import { COUNTRIES, countryHref, isOnboardingStage, type Country } from "../page";
import { useMaintenance, maintenanceAuditEntries } from "../../maintenance/maint-store";
import {
  AUDIT_ENTRIES,
  type AuditEntry,
  STAGE_LABEL,
  actionTone,
  initialsOf,
  byNewest,
  formatWhen,
} from "../../audit/audit-data";

/* ───────────────────────────────────────────────────────────────────────────
   Country overview — the page a row on the Countries list opens into.

   It answers "where is this country, and what's been done to it": the owner and
   where it sits in the flow at the top, then the full change history for the
   jurisdiction — every manual edit, approval decision and maintenance change,
   newest first. The workspace (the stepper, or the published build view) is one
   button away, so onboarding still continues from here.

   Data: the Countries fixture for the header, and the audit log (static entries
   + live maintenance entries) filtered to this country for the history. All
   fixture/prototype data — nothing here is persisted.
   ─────────────────────────────────────────────────────────────────────────── */

/* The status pill, mirroring the Countries list buckets (R: one app). */
function statusPill(status: Country["status"]): {
  label: string;
  variant: "attention" | "settled" | "neutral";
} {
  if (status === "published" || status === "maintenance-applied")
    return { label: "Published", variant: "settled" };
  if (status === "awaiting") return { label: "Waiting for approval", variant: "attention" };
  return { label: "In progress", variant: "neutral" };
}

/* An owner / actor avatar — the person's photo, initials as the fallback. */
function PersonAvatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <Avatar style={{ width: size, height: size }} className="shrink-0">
      <AvatarImage src={avatarUrl(name)} alt="" />
      <AvatarFallback className="bg-muted text-[11px] font-medium text-foreground">
        {initialsOf(name)}
      </AvatarFallback>
    </Avatar>
  );
}

/* A compact stat for the summary strip — a muted label over a numeric value. */
function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold text-foreground" data-numeric>
        {children}
      </span>
    </div>
  );
}

function Chrome({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  );
}

/* One change in the history timeline — the actor, what they did, where, and the
   before → after when there is one. */
function TimelineItem({ entry }: { entry: AuditEntry }) {
  const when = formatWhen(entry.at);
  return (
    <li className="flex gap-3.5 px-5 py-4">
      <PersonAvatar name={entry.user} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-foreground">{entry.user}</span>
          <Badge variant={actionTone(entry.action)}>{entry.action}</Badge>
          <span className="text-sm text-muted-foreground">
            on {STAGE_LABEL[entry.stage]}
          </span>
        </div>
        {entry.field ? (
          <span className="text-sm text-foreground">{entry.field}</span>
        ) : null}
        {entry.before || entry.after ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {entry.before ? (
              <span className="text-muted-foreground line-through decoration-muted-foreground/40" data-numeric>
                {entry.before}
              </span>
            ) : null}
            {entry.before && entry.after ? (
              <ArrowRight className="size-3.5 text-muted-foreground/50" aria-hidden />
            ) : null}
            {entry.after ? (
              <span className="font-medium text-foreground" data-numeric>
                {entry.after}
              </span>
            ) : null}
          </div>
        ) : null}
        {entry.comment ? (
          <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm leading-relaxed text-muted-foreground">
            {entry.comment}
          </p>
        ) : null}
        <span className="mt-0.5 text-xs text-muted-foreground" data-numeric>
          {when.date} · {when.time}
        </span>
      </div>
    </li>
  );
}

export function CountryOverview({ code }: { code: string }) {
  const cc = code.toLowerCase();
  const country = COUNTRIES.find((c) => c.code.toLowerCase() === cc);
  const router = useRouter();

  // The history reads locale-formatted timestamps and the (client-only)
  // maintenance store, so gate it behind mount to keep the first client render
  // identical to the server's.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const maint = useMaintenance();
  const history = React.useMemo(() => {
    const all = [...maintenanceAuditEntries(maint), ...AUDIT_ENTRIES];
    return all.filter((e) => e.countryCode === cc).sort(byNewest);
  }, [maint, cc]);

  if (!country) {
    return (
      <Chrome>
        <UnknownCountry code={code} />
      </Chrome>
    );
  }

  const pill = statusPill(country.status);

  return (
    <Chrome>
      <main className={`${PAGE_FRAME} flex flex-col gap-6 py-6`}>
        {/* Back to the previous page (browser history), not a fixed destination. */}
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-3.5" /> Back
        </button>

        {/* Header — flag, name, status, owner, and the way into the workspace */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <FlagChip code={country.code} size={52} />
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
                  {country.name}
                </h1>
                <Badge variant={pill.variant} className="whitespace-nowrap">
                  {(country.status === "published" ||
                    country.status === "maintenance-applied") && (
                    <Check className="shrink-0" />
                  )}
                  {pill.label}
                </Badge>
              </div>
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <PersonAvatar name={country.owner} size={22} />
                Owned by {country.owner}
              </span>
            </div>
          </div>
          {/* Still mid-onboarding → a clear "Continue" that drops the editor back
              into the exact step they left off (the Current step below names it).
              Finished work keeps a read-only "Open". */}
          {isOnboardingStage(country.stage) ? (
            <Button asChild size="lg">
              <Link href={countryHref(country)}>
                Continue onboarding <ArrowRight />
              </Link>
            </Button>
          ) : (
            <Button asChild size="lg" variant="outline">
              <Link href={countryHref(country)}>
                Open {country.stage} <ArrowUpRight />
              </Link>
            </Button>
          )}
        </header>

        {/* Summary strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Current step">
            {country.stage}
          </Stat>
          <Stat label="Steps done">
            {country.stageDone}
            <span className="mx-0.5 text-border">/</span>
            <span className="text-muted-foreground">{country.stageTotal}</span>
          </Stat>
          <Stat label="Return types">
            {country.found === 0 ? (
              "—"
            ) : (
              <>
                {country.confirmed}
                <span className="mx-0.5 text-border">/</span>
                <span className="text-muted-foreground">{country.found}</span>
              </>
            )}
          </Stat>
          <Stat label="Awaiting your review">
            {country.review > 0 ? country.review : <span className="text-muted-foreground">None</span>}
          </Stat>
        </div>

        {/* Change history */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <History className="size-4 text-primary" aria-hidden />
            <h2 className="text-sm font-semibold text-foreground">Change history</h2>
            {mounted && history.length > 0 ? (
              <span className="text-xs text-muted-foreground" data-numeric>
                {history.length} {history.length === 1 ? "change" : "changes"}
              </span>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {!mounted ? (
              <ul className="divide-y divide-border">
                {Array.from({ length: 4 }).map((_, i) => (
                  <li key={i} className="flex gap-3.5 px-5 py-4">
                    <Skeleton className="size-7 shrink-0 rounded-full" />
                    <div className="flex flex-1 flex-col gap-2">
                      <Skeleton className="h-4 w-56" />
                      <Skeleton className="h-3.5 w-40" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : history.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Inbox className="size-5" />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-foreground">No changes recorded yet</p>
                  <p className="max-w-[44ch] text-sm text-muted-foreground">
                    Manual edits, approval decisions and maintenance changes for {country.name} will
                    appear here as the team works through it.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {history.map((entry) => (
                  <TimelineItem key={entry.id} entry={entry} />
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>
    </Chrome>
  );
}
