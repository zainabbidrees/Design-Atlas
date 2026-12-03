"use client";

import { useEffect, useState } from "react";
import { SettingsShell } from "@/components/settings-shell";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Monitor,
  Smartphone,
  Download,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Check,
  ShieldOff,
  ShieldCheck,
} from "lucide-react";

/* ───────────────────────────────────────────────────────────────────────────
   Settings · System activity — the account's security & audit surface.

   Reference: a CRM "System Activity" screen. Redesigned in the ATLAS language:
   black-and-white chrome, purple #38125f only on the active settings item, the
   CRM's green/red translated to the semantic layer (settled / risk), initials
   avatars (no stock photos), tabular figures on every IP / timestamp.
   All data is fixtures.
   ─────────────────────────────────────────────────────────────────────────── */

/* ── Data ───────────────────────────────────────────────────────────────────── */
type Device = "desktop" | "mobile";

type Session = {
  id: string;
  browser: string;
  os: string;
  device: Device;
  location: string;
  ago: string;
  current?: boolean;
};

const SESSIONS: Session[] = [
  { id: "s1", browser: "Chrome", os: "Windows 11", device: "desktop", location: "New York, US", ago: "2 min ago", current: true },
  { id: "s2", browser: "Safari", os: "iPhone 15", device: "mobile", location: "New York, US", ago: "1 hr ago" },
  { id: "s3", browser: "Chrome", os: "MacBook Pro", device: "desktop", location: "San Francisco, US", ago: "3 hrs ago" },
];

type Login = {
  name: string;
  ip: string;
  device: Device;
  deviceLabel: string;
  location: string;
  ok: boolean;
  when: string;
};

const LOGINS: Login[] = [
  { name: "Marco Rossi", ip: "192.168.1.100", device: "desktop", deviceLabel: "Windows 11", location: "New York, US", ok: true, when: "25 Nov 2026 · 10:32" },
  { name: "Annelies Vermeulen", ip: "10.0.0.45", device: "desktop", deviceLabel: "MacBook Pro", location: "San Francisco, US", ok: true, when: "25 Nov 2026 · 09:15" },
  { name: "Priya Shah", ip: "84.19.203.7", device: "mobile", deviceLabel: "iPhone 15", location: "New York, US", ok: true, when: "25 Nov 2026 · 03:22" },
  { name: "Søren Dahlgaard", ip: "45.133.182.9", device: "mobile", deviceLabel: "iPhone 15", location: "Copenhagen, DK", ok: false, when: "25 Nov 2026 · 03:19" },
  { name: "Niamh Brennan", ip: "193.1.64.28", device: "desktop", deviceLabel: "Windows 11", location: "Dublin, IE", ok: true, when: "24 Nov 2026 · 18:47" },
];

type Event = {
  actor: string;
  action: string;
  detail: string;
  slot: number; // 1..8 across the hour axis
  tone: "neutral" | "settled" | "risk";
};

const HOURS = ["10 AM", "11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM", "5 PM"];

const TIMELINE: { activity: string; event: Event }[] = [
  { activity: "Confirmed obligation", event: { actor: "Marco Rossi", action: "VAT Return", detail: "confirmed → cross-checked", slot: 1, tone: "settled" } },
  { activity: "Login failed", event: { actor: "Søren Dahlgaard", action: "Login attempt failed", detail: "Copenhagen, DK", slot: 2, tone: "risk" } },
  { activity: "Applied SQL to test", event: { actor: "Priya Shah", action: "Netherlands", detail: "applied to test environment", slot: 4, tone: "neutral" } },
  { activity: "Published version", event: { actor: "Niamh Brennan", action: "Austria", detail: "published v1.2", slot: 6, tone: "settled" } },
  { activity: "Added teammate", event: { actor: "Annelies Vermeulen", action: "New user", detail: "lucas.moreau@fintua.io", slot: 7, tone: "neutral" } },
];

/* ── Primitives ─────────────────────────────────────────────────────────────── */
function Initials({ name, className = "" }: { name: string; className?: string }) {
  const i = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  return (
    <span
      className={`flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-foreground ${className}`}
    >
      {i}
    </span>
  );
}

function DeviceIcon({ device }: { device: Device }) {
  const Icon = device === "mobile" ? Smartphone : Monitor;
  return <Icon className="size-4 text-muted-foreground" />;
}

function SectionLabel({ children, meta }: { children: React.ReactNode; meta?: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <h2 className="text-base font-semibold text-foreground">{children}</h2>
      {meta && <span className="text-xs text-muted-foreground">{meta}</span>}
    </div>
  );
}

/* ── Loading skeleton ───────────────────────────────────────────────────────── */
function ContentSkeleton() {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-36" />
        <div className="overflow-hidden rounded-lg border border-border">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-border px-4 py-4 last:border-0">
              <Skeleton className="size-9 rounded-md" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-48" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-7 w-16 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-52 w-full rounded-lg" />
      </div>
    </div>
  );
}

export default function SystemActivityPage() {
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState(SESSIONS);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, []);

  const revoke = (id: string) => setSessions((s) => s.filter((x) => x.id !== id));

  return (
    <SettingsShell>
      <div className="flex w-full flex-col gap-8">
              {/* Header — shared PageHeader, Export as its action. */}
              <PageHeader
                title="System activity"
                subtitle="Sessions, sign-ins, and the audit timeline for this workspace."
                action={
                  <Button variant="outline" size="sm">
                    <Download /> Export log
                  </Button>
                }
              />

              {loading ? (
                <ContentSkeleton />
              ) : (
                <>
                  {/* Active sessions ------------------------------------- */}
                  <section className="flex flex-col gap-3">
                    <SectionLabel meta={`${sessions.length} active`}>
                      Your active sessions
                    </SectionLabel>
                    {(() => {
                      const others = sessions.filter((s) => !s.current);
                      return (
                      <div className="overflow-hidden rounded-lg border border-border">
                        {sessions.map((s, i) => (
                          <div
                            key={s.id}
                            className="rise flex items-center gap-3 border-b border-border px-4 py-3.5 last:border-0"
                            style={{ "--index": i } as React.CSSProperties}
                          >
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
                              <DeviceIcon device={s.device} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium text-foreground">
                                  {s.browser} — {s.os}
                                </span>
                                {s.current && (
                                  <Badge variant="settled">
                                    <Check /> Current session
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {s.location} <span className="mx-0.5 text-border">·</span> {s.ago}
                              </div>
                            </div>
                            {!s.current && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => revoke(s.id)}
                                className="text-risk-foreground hover:bg-risk-quiet hover:text-risk-foreground"
                              >
                                <ShieldOff /> Revoke
                              </Button>
                            )}
                          </div>
                        ))}
                        {others.length === 0 && (
                          <div className="flex items-center gap-2.5 border-t border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                            <ShieldCheck className="size-4 text-settled-foreground" />
                            No other active sessions — this device is the only one with access.
                          </div>
                        )}
                      </div>
                      );
                    })()}
                  </section>

                  <Separator />

                  {/* Login history --------------------------------------- */}
                  <section className="flex flex-col gap-3">
                    <SectionLabel meta="Last 5 sign-ins">Login history</SectionLabel>
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>User</TableHead>
                            <TableHead>IP address</TableHead>
                            <TableHead>Device</TableHead>
                            <TableHead>Location</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Timestamp</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {LOGINS.map((l, i) => (
                            <TableRow
                              key={`${l.name}-${l.when}`}
                              className="rise"
                              style={{ "--index": i } as React.CSSProperties}
                            >
                              <TableCell>
                                <span className="flex items-center gap-2.5 font-medium text-foreground">
                                  <Initials name={l.name} />
                                  {l.name}
                                </span>
                              </TableCell>
                              <TableCell className="font-mono text-xs text-muted-foreground" data-numeric>
                                {l.ip}
                              </TableCell>
                              <TableCell>
                                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                                  <DeviceIcon device={l.device} />
                                  {l.deviceLabel}
                                </span>
                              </TableCell>
                              <TableCell className="text-sm text-muted-foreground">{l.location}</TableCell>
                              <TableCell>
                                <Badge variant={l.ok ? "settled" : "risk"}>
                                  {l.ok ? <Check /> : <ShieldOff />}
                                  {l.ok ? "Success" : "Failed"}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right font-mono text-xs text-muted-foreground" data-numeric>
                                {l.when}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </section>

                  <Separator />

                  {/* Activity timeline ----------------------------------- */}
                  <section className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <SectionLabel>Activity timeline</SectionLabel>
                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center rounded-lg border border-border bg-card">
                          <Button variant="ghost" size="icon-sm" aria-label="Previous day" className="rounded-r-none">
                            <ChevronLeft />
                          </Button>
                          <span className="px-2 text-xs font-medium text-foreground">Today</span>
                          <Button variant="ghost" size="icon-sm" aria-label="Next day" className="rounded-l-none">
                            <ChevronRight />
                          </Button>
                        </div>
                        <Button variant="outline" size="icon-sm" aria-label="Pick a date">
                          <Calendar />
                        </Button>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-border bg-card">
                      <div className="min-w-[760px]">
                        {/* Hour axis */}
                        <div className="grid grid-cols-[160px_1fr] border-b border-border">
                          <div className="px-4 py-2.5 text-xs font-medium text-muted-foreground">
                            Activity
                          </div>
                          <div className="grid grid-cols-8">
                            {HOURS.map((h) => (
                              <div
                                key={h}
                                className="border-l border-border px-2 py-2.5 text-xs text-muted-foreground"
                                data-numeric
                              >
                                {h}
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Rows */}
                        {TIMELINE.map((row, i) => (
                          <div
                            key={row.activity}
                            className="grid grid-cols-[160px_1fr] border-b border-border last:border-0"
                          >
                            <div className="flex items-center px-4 py-3 text-sm text-foreground">
                              {row.activity}
                            </div>
                            <div
                              className="rise grid grid-cols-8 items-center"
                              style={{ "--index": i } as React.CSSProperties}
                            >
                              {/* faint hour gridlines */}
                              {HOURS.map((h) => (
                                <div key={h} className="h-full border-l border-dashed border-border/70" />
                              ))}
                              {/* event chip, placed in its hour slot */}
                              <div
                                className="col-span-2 row-start-1 px-1.5"
                                style={{ gridColumnStart: row.event.slot }}
                              >
                                <div
                                  className={`flex items-center gap-1.5 rounded-md border px-2 py-1 ${
                                    row.event.tone === "risk"
                                      ? "border-risk-edge bg-risk-quiet"
                                      : row.event.tone === "settled"
                                        ? "border-settled-edge bg-settled-quiet"
                                        : "border-border bg-muted"
                                  }`}
                                >
                                  <Initials name={row.event.actor} className="size-5 bg-card text-[9px]" />
                                  <span className="min-w-0 truncate text-xs">
                                    <span className="font-medium text-foreground">{row.event.actor}</span>
                                    <span className="mx-1 text-border">·</span>
                                    <span className="text-muted-foreground">{row.event.detail}</span>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                </>
              )}
      </div>
    </SettingsShell>
  );
}
