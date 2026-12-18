"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AppSidebar } from "@/components/app-sidebar";
import { useApprovals, onboardingApprovedCountries, isOnboardingApproved } from "@/lib/approvals";
import { useMaintenance, maintenanceCountryOverrides } from "../maintenance/maint-store";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Pager } from "@/components/pager";
import { StableHeight } from "@/components/stable-height";
import { PAGE_FRAME } from "@/lib/page-frame";
import { FlagChip } from "@/components/flag-chip";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { avatarUrl } from "@/lib/configuration";
import { PageHeader } from "@/components/page-header";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { EmptyState } from "@/components/states/empty-state";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  Globe,
  Search,
  Plus,
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
  ChevronsUpDown,
  Check,
  Inbox,
  X,
  RotateCw,
  Upload,
  Send,
  Clock,
} from "lucide-react";
import {
  useComply,
  sendToComply,
  publishComply,
  complyStageOf,
  type ComplyStage,
} from "../query-builder/comply-store";

/* ───────────────────────────────────────────────────────────────────────────
   Countries index — Step 1A, the way into onboarding.

   Rebuilt on the ATLAS system (black-and-white chrome; purple #38125f only for
   the active nav item and the one primary action). Audit fixes applied inline:
   §3.2 live stats · §3.3 honest empty state · §3.4 no supporting-material bar ·
   §3.5 column sorting · §3.7 Duplicate dropped · §1.5 sign-out · WCAG AA.
   All data is fixtures; the next screens (/countries/new, /countries/[code])
   are not built yet.
   ─────────────────────────────────────────────────────────────────────────── */

type StatusKind =
  | "awaiting"
  | "in-progress"
  | "with-approver"
  | "ready"
  | "in-test"
  | "published"
  | "maintenance-applied"
  | "draft";

export type Country = {
  code: string; // ISO-3166 alpha-2 — the flag chip, no emoji
  name: string;
  status: StatusKind;
  stage: string;
  stageDone: number;
  stageTotal: number;
  confirmed: number;
  found: number;
  review: number; // items waiting on this user; 0 → blank, so the live rows pop
  owner: string;
  activity: string;
  activityAgo: string;
  recency: number; // higher = more recent (sortable)
  // true once the tax expert has approved every step — the gate that unlocks
  // the Publish button for the consultant. Only meaningful before publishing.
  approved?: boolean;
};

const STATUS: Record<
  StatusKind,
  { label: string; variant: "attention" | "settled" | "neutral" | "outline" }
> = {
  // The row status matches the filter cards: Waiting for approval · In progress ·
  // Published. Every mid-flow state reads as "In progress", the way the filters
  // bucket them.
  awaiting: { label: "Waiting for approval", variant: "attention" },
  "in-progress": { label: "In progress", variant: "neutral" },
  "with-approver": { label: "In progress", variant: "neutral" },
  ready: { label: "In progress", variant: "neutral" },
  "in-test": { label: "In progress", variant: "neutral" },
  published: { label: "Published", variant: "settled" },
  "maintenance-applied": { label: "Published", variant: "settled" },
  draft: { label: "In progress", variant: "neutral" },
};

/* Where a country row opens: the page for its current stage. The five onboarding
   stages map to their own step route; stages past onboarding (Query Builder /
   Approved / Published) open the last step read-only so the finished work shows,
   rather than a dead country-root URL. */
const STAGE_ROUTE: Record<string, string> = {
  "Return Types": "new",
  "Frequencies & Deadlines": "returns",
  "Tax Form Retrieval": "forms",
  "Form Annotations & Return Boxes": "rules",
  "Tax Rules Generation": "build",
};
export function countryHref(c: Country): string {
  const code = c.code.toLowerCase();
  const route = STAGE_ROUTE[c.stage];
  if (route === "new") return "/countries/new";
  if (route) return `/countries/${code}/${route}?jump=1`;
  return `/countries/${code}/build?view=1`;
}

/* True while a country still sits on one of the five onboarding steps, so the
   overview can offer "Continue" into that exact step (countryHref jumps there)
   rather than a read-only "Open" of finished work. Stages past onboarding (Query
   Builder / Approved / Published) are not in STAGE_ROUTE, so they read false. */
export function isOnboardingStage(stage: string): boolean {
  return stage in STAGE_ROUTE;
}

export const COUNTRIES: Country[] = [
  { code: "DE", name: "Germany", status: "in-progress", stage: "Frequencies & Deadlines", stageDone: 1, stageTotal: 6, confirmed: 1, found: 5, review: 2, owner: "Annelies Vermeulen", activity: "Marco Rossi confirmed the VAT Return", activityAgo: "2 hours ago", recency: 16 },
  { code: "FR", name: "France", status: "in-progress", stage: "Form Annotations & Return Boxes", stageDone: 3, stageTotal: 6, confirmed: 3, found: 8, review: 1, owner: "Lucas Moreau", activity: "Agent drafted 12 box mappings", activityAgo: "3 hours ago", recency: 15 },
  { code: "IT", name: "Italy", status: "awaiting", stage: "Query Builder", stageDone: 5, stageTotal: 6, confirmed: 4, found: 4, review: 1, owner: "Marco Rossi", activity: "Priya Shah applied SQL to test", activityAgo: "Yesterday", recency: 14, approved: true },
  { code: "ES", name: "Spain", status: "awaiting", stage: "Frequencies & Deadlines", stageDone: 1, stageTotal: 6, confirmed: 2, found: 6, review: 2, owner: "Marco Rossi", activity: "Two reduced rates need your review", activityAgo: "Yesterday", recency: 13 },
  { code: "HU", name: "Hungary", status: "ready", stage: "Approved", stageDone: 6, stageTotal: 6, confirmed: 4, found: 4, review: 0, owner: "Teodora Ilić", activity: "Tax expert approved every step", activityAgo: "4 days ago", recency: 12, approved: true },
  { code: "CZ", name: "Czechia", status: "draft", stage: "Return Types", stageDone: 0, stageTotal: 6, confirmed: 0, found: 0, review: 0, owner: "Marta Kowalczyk", activity: "Draft created", activityAgo: "20 Oct 2026", recency: 11 },
  { code: "SE", name: "Sweden", status: "in-progress", stage: "Frequencies & Deadlines", stageDone: 2, stageTotal: 6, confirmed: 2, found: 5, review: 1, owner: "Søren Dahlgaard", activity: "Agent researched 5 obligations", activityAgo: "14 Oct 2026", recency: 10 },
  { code: "PL", name: "Poland", status: "in-test", stage: "Tax Rules Generation", stageDone: 4, stageTotal: 6, confirmed: 6, found: 6, review: 0, owner: "Marta Kowalczyk", activity: "Priya Shah applied SQL to test", activityAgo: "11 Oct 2026", recency: 9 },
  { code: "NL", name: "Netherlands", status: "in-test", stage: "Tax Rules Generation", stageDone: 4, stageTotal: 6, confirmed: 5, found: 5, review: 0, owner: "Priya Shah", activity: "Priya Shah applied SQL to test", activityAgo: "9 Oct 2026", recency: 8 },
  { code: "IE", name: "Ireland", status: "ready", stage: "Approved", stageDone: 6, stageTotal: 6, confirmed: 4, found: 4, review: 0, owner: "Niamh Brennan", activity: "Tax expert approved every step", activityAgo: "8 Oct 2026", recency: 7, approved: true },
  { code: "RO", name: "Romania", status: "in-progress", stage: "Form Annotations & Return Boxes", stageDone: 3, stageTotal: 6, confirmed: 3, found: 7, review: 3, owner: "Søren Dahlgaard", activity: "Agent flagged 3 unmapped transaction types", activityAgo: "6 Oct 2026", recency: 6 },
  { code: "DK", name: "Denmark", status: "in-test", stage: "Tax Rules Generation", stageDone: 4, stageTotal: 6, confirmed: 6, found: 6, review: 0, owner: "Priya Shah", activity: "SQL applied to test", activityAgo: "5 Oct 2026", recency: 5 },
  { code: "AT", name: "Austria", status: "published", stage: "Published", stageDone: 6, stageTotal: 6, confirmed: 4, found: 4, review: 0, owner: "Niamh Brennan", activity: "Niamh Brennan published v1.2", activityAgo: "12 Jun 2026", recency: 4 },
  { code: "AU", name: "Australia", status: "published", stage: "Published", stageDone: 6, stageTotal: 6, confirmed: 5, found: 5, review: 0, owner: "Niamh Brennan", activity: "Niamh Brennan published v1.2", activityAgo: "2 Apr 2026", recency: 3 },
  { code: "BE", name: "Belgium", status: "ready", stage: "Approved", stageDone: 6, stageTotal: 6, confirmed: 6, found: 6, review: 0, owner: "Marco Rossi", activity: "Tax expert approved every step", activityAgo: "11 Dec 2026", recency: 2, approved: true },
  { code: "PT", name: "Portugal", status: "published", stage: "Published", stageDone: 6, stageTotal: 6, confirmed: 5, found: 5, review: 0, owner: "Lucas Moreau", activity: "Lucas Moreau published v1.1", activityAgo: "2 Feb 2026", recency: 1 },
];

const PAGE_SIZE = 10;

type FilterKey = "all" | "awaiting" | "inprogress" | "published";
type FilterTone = "attention" | "neutral" | "risk" | "settled";
const FILTERS: {
  key: FilterKey;
  label: string;
  tone: FilterTone;
  icon: React.ReactNode;
  match: (c: Country) => boolean;
}[] = [
  { key: "all", label: "All", tone: "neutral", icon: <Globe />, match: () => true },
  { key: "awaiting", label: "Waiting for approval", tone: "attention", icon: <Clock />, match: (c) => c.status === "awaiting" },
  // "In progress" is everything still in the middle of the flow — being worked,
  // in test, with an approver, ready to publish, or a bare draft left part-way.
  // It folds the old "Progress" and "Drafts" cards into one.
  { key: "inprogress", label: "In progress", tone: "neutral", icon: <RotateCw />, match: (c) => c.status !== "awaiting" && c.status !== "published" && c.status !== "maintenance-applied" },
  { key: "published", label: "Published", tone: "settled", icon: <Check />, match: (c) => c.status === "published" || c.status === "maintenance-applied" },
];

/* Tone-tinted icon chip for the filter boxes (same palette as the dashboard
   StatTiles), plus the active (selected) treatment in brand purple. */
const TILE_TONE: Record<FilterTone, string> = {
  attention: "bg-attention-quiet text-attention-foreground",
  neutral: "bg-muted text-muted-foreground",
  risk: "bg-risk-quiet text-risk-foreground",
  settled: "bg-settled-quiet text-settled-foreground",
};

/* A clickable overview box that doubles as a status filter — label, tally and a
   tone-tinted icon, like the boxes on the other dashboards. The selected one
   reads in brand purple. */
function FilterStat({
  label,
  count,
  icon,
  tone,
  active,
  onClick,
}: {
  label: string;
  count: number;
  icon: React.ReactNode;
  tone: FilterTone;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex flex-col gap-3 rounded-xl border p-4 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 ${
        active
          ? "border-brand-edge bg-brand-quiet"
          : "border-border bg-card hover:bg-muted/50"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`truncate text-sm ${active ? "font-medium text-primary" : "text-muted-foreground"}`}>
          {label}
        </span>
        <span
          className={`flex size-7 shrink-0 items-center justify-center rounded-full [&_svg]:size-3.5 ${
            active ? "bg-primary text-primary-foreground" : TILE_TONE[tone]
          }`}
        >
          {icon}
        </span>
      </div>
      <span className={`text-2xl font-semibold ${active ? "text-primary" : "text-foreground"}`} data-numeric>
        {count}
      </span>
    </button>
  );
}

type SortKey = "name" | "stageDone" | "review" | "recency";

/* ── Soft avatar tints — a calm, varied set for the owner circles ──────────── */
const AVATAR_TINTS = [
  { bg: "#EAF1FB", fg: "#355E9B" },
  { bg: "#E6F5EE", fg: "#227A52" },
  { bg: "#F1ECF8", fg: "#5C3A8C" },
  { bg: "#FBF0E0", fg: "#9A5B10" },
  { bg: "#E4F4F3", fg: "#157C77" },
  { bg: "#FBE9EE", fg: "#AA3A58" },
];
function tintFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_TINTS[h % AVATAR_TINTS.length];
}

/* ── Owner avatar — the person's photo, with tinted initials as the fallback
   when the image can't load. Photo is resolved from the name the same way the
   configuration directory does. The flag chip lives in @/components/flag-chip. ── */
function Initials({ name }: { name: string }) {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const t = tintFor(name);
  return (
    <Avatar className="size-7">
      <AvatarImage src={avatarUrl(name)} alt="" />
      <AvatarFallback
        className="text-[11px] font-semibold"
        style={{ backgroundColor: t.bg, color: t.fg }}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}

/* ── Last-activity cell — a brief two-word label with the time beneath it; the
   full note isn't shown here, the name/action is enough at a glance. ──────────── */
function ActivityCell({ activity, ago }: { activity: string; ago: string }) {
  const brief = activity.split(/\s+/).slice(0, 2).join(" ");
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate text-sm text-foreground">{brief}</span>
      <span className="mt-0.5 text-xs text-muted-foreground">{ago}</span>
    </span>
  );
}

/* ── Sortable column header ────────────────────────────────────────────────── */
function SortHeader({
  label,
  k,
  sortKey,
  dir,
  onSort,
  align = "left",
}: {
  label: string;
  k: SortKey;
  sortKey: SortKey;
  dir: "asc" | "desc";
  onSort: (k: SortKey) => void;
  align?: "left" | "right";
}) {
  const active = sortKey === k;
  return (
    <button
      type="button"
      onClick={() => onSort(k)}
      aria-label={`Sort by ${label}`}
      className={`inline-flex items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 ${
        align === "right" ? "flex-row-reverse" : ""
      }`}
    >
      {label}
      {!active ? (
        <ChevronsUpDown className="size-3.5 opacity-50" />
      ) : dir === "asc" ? (
        <ArrowUp className="size-3.5 text-primary" />
      ) : (
        <ArrowDown className="size-3.5 text-primary" />
      )}
    </button>
  );
}

/* ── Loading skeleton — matches the table's row rhythm (Rule 5) ─────────────── */
function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="flex items-center gap-4 border-b border-border px-4 py-3">
        {["w-6", "w-40", "w-24", "w-32", "w-16", "w-16", "w-32", "w-40"].map((w, i) => (
          <Skeleton key={i} className={`h-3 ${w}`} />
        ))}
      </div>
      {Array.from({ length: PAGE_SIZE }).map((_, r) => (
        <div
          key={r}
          className="flex items-center gap-4 border-b border-border px-4 py-3.5 last:border-0"
        >
          <Skeleton className="size-6 rounded-full" />
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="ml-auto h-3.5 w-12" />
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-3.5 w-40" />
        </div>
      ))}
    </div>
  );
}

/* ── Row action: the post-onboarding pipeline, as one button ──────────────────
   One button per row, walking the country through the whole after-onboarding
   flow — the same slot shows the next move at each stage:

     tax expert hasn't approved all 5 steps  → Send to Comply (disabled, why on hover)
     approved, not sent                       → Send to Comply  (consultant sends it)
     sent · queries being built               → In Query Builder (links into it)
     queries sent for a developer's approval  → Queries in review (links into it)
     developer approved the queries           → Publish          (consultant publishes)
     published                                → Published        (settled, no action)

   The middle stages read live off the comply store, so pressing Send to Comply —
   or a developer approving the queries in the Query Builder — flips this button on
   its own. No confidence badge: each step here is a plain yes/no action. */
function RowAction({
  country,
  stage,
  onSend,
  onPublish,
}: {
  country: Country;
  stage: ComplyStage | undefined;
  onSend: (code: string) => void;
  onPublish: (code: string) => void;
}) {
  const code = country.code;
  const qbHref = `/query-builder?country=${code.toLowerCase()}`;
  const isPublished =
    country.status === "published" ||
    country.status === "maintenance-applied" ||
    stage === "published";

  // Published — settled, no action.
  if (isPublished) {
    return (
      <Button
        variant="ghost"
        size="sm"
        disabled
        aria-label={`${country.name} is published`}
        className="gap-1.5 text-settled-foreground disabled:opacity-100"
      >
        <Check /> Published
      </Button>
    );
  }

  // Queries approved by a developer — the consultant can publish. Publishing puts
  // the country live for Comply users, so it's confirmed first (never a one-click
  // accident from the list).
  if (stage === "ready-to-publish") {
    return (
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button size="sm" className="gap-1.5">
            <Upload /> Publish
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish {country.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This publishes {country.name}&rsquo;s approved queries to Comply as
              v1.0. Comply users can run them right away.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => onPublish(code)}>
              Publish
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  // Queries with a developer for approval — a quiet status that links in.
  if (stage === "waiting-approval") {
    return (
      <Button variant="ghost" size="sm" asChild className="gap-1.5 text-muted-foreground">
        <Link href={qbHref} aria-label={`${country.name} queries in review — open in Query Builder`}>
          <Clock /> Queries in review
        </Link>
      </Button>
    );
  }

  // Sent to Comply, queries being built — link into the Query Builder.
  if (stage === "not-started" || stage === "in-progress") {
    return (
      <Button variant="ghost" size="sm" asChild className="gap-1.5 text-muted-foreground">
        <Link href={qbHref} aria-label={`Open ${country.name} in Query Builder`}>
          <ArrowUpRight /> In Query Builder
        </Link>
      </Button>
    );
  }

  // Tax expert approved all 5 steps, not sent yet — send it to Comply.
  if (country.approved) {
    return (
      <Button size="sm" className="gap-1.5" onClick={() => onSend(code)}>
        <Send /> Send to Comply
      </Button>
    );
  }

  // Still in onboarding approval — gated.
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Wrapper span keeps the tooltip reachable while the button is disabled. */}
        <span tabIndex={0} className="inline-flex rounded-md focus-visible:ring-2 focus-visible:ring-ring/50">
          <Button variant="outline" size="sm" disabled className="gap-1.5">
            <Send /> Send to Comply
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">
        All five steps must be approved by the tax expert first.
      </TooltipContent>
    </Tooltip>
  );
}

export default function CountriesPage() {
  // Static fixtures — render immediately, no artificial load.
  const [status, setStatus] = useState<"loading" | "ready" | "error">("ready");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("recency");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  // The live list — publishing a country updates it in place.
  const [countries, setCountries] = useState<Country[]>(COUNTRIES);

  // The post-onboarding pipeline stage per country (Send to Comply → queries →
  // Publish), shared with the Query Builder so the row button stays in step.
  const comply = useComply();

  // Countries freshly onboarded this session (every screen approved by the tax
  // expert) join the list newest first — NOT as published, but as approved and
  // ready: they show the Send to Comply button, the real start of the pipeline.
  // Publishing only happens later, after a developer approves their queries.
  const { requests } = useApprovals();
  const maint = useMaintenance();
  const liveCountries = useMemo(() => {
    const existing = new Set(countries.map((c) => c.code.toLowerCase()));
    // A country appears here the moment its onboarding steps (Frequencies & Deadlines, Form
    // Annotations, Tax Rules) are approved — NOT only after the Query Builder is
    // signed off. The Query Builder is what Send to Comply *starts*, so gating the
    // row on it would hide the very country you need to send. Newest approval first,
    // with a recency above every fixture so it lands at the top of the list.
    const approved = onboardingApprovedCountries(requests)
      .filter((o) => !existing.has(o.code.toLowerCase()))
      .sort((a, b) => b.decidedAt.localeCompare(a.decidedAt));
    const extra: Country[] = approved.map((o, i) => {
      const returnTypesCount =
        requests.find((r) => r.code === o.code && r.returnTypesCount)?.returnTypesCount ?? 0;
      return {
        code: o.code.toUpperCase(),
        name: o.country,
        status: "ready",
        stage: "Approved",
        stageDone: 6,
        stageTotal: 6,
        confirmed: returnTypesCount,
        found: returnTypesCount,
        review: 0,
        owner: o.submittedBy?.name ?? "Marco Rossi",
        activity: "Onboarding approved — ready to send to Comply",
        activityAgo: "Just now",
        recency: 1000 - i,
        approved: true,
      };
    });
    // A country whose latest maintenance run was published shows "Maintenance
    // changes applied" with its bumped version (R8).
    const overrides = maintenanceCountryOverrides(maint);
    const merged = [...extra, ...countries].map((c) => {
      const code = c.code.toLowerCase();
      let out = c;

      // Live approvals must reach the dashboard. Two bridges keep a pre-loaded
      // row in step with decisions made in the Approvals screen, so the flow
      // never stalls on a stale fixture:
      //   • onboarding fully approved → the country is approved, shown done, and
      //     its "Send to Comply" is enabled (never a disabled, stuck button);
      //   • the Query Builder (step 6) approved → the comply stage is already
      //     "ready-to-publish" (bridged at decision time), so drive the status
      //     badge off that stage too, not the stale fixture status.
      if (!out.approved && isOnboardingApproved(requests, code)) {
        out = {
          ...out,
          approved: true,
          stageDone: Math.max(out.stageDone, out.stageTotal - 1),
          stage: isOnboardingStage(out.stage) ? "Approved" : out.stage,
        };
      }
      const cs = comply.stages[code];
      if (cs === "ready-to-publish") out = { ...out, status: "ready" as StatusKind };
      else if (cs === "published")
        out = {
          ...out,
          status: "published" as StatusKind,
          stage: "Published",
          stageDone: out.stageTotal,
        };

      const ov = overrides[code];
      return ov?.applied
        ? {
            ...out,
            status: "maintenance-applied" as StatusKind,
            activity: `Maintenance changes applied — ${ov.version}`,
          }
        : out;
    });
    return merged;
  }, [countries, requests, maint, comply]);

  // Live stats, from the live list — never a diverging fixture (§3.2).
  const stats = useMemo(() => {
    const published = liveCountries.filter(
      (c) => c.status === "published" || c.status === "maintenance-applied",
    ).length;
    const awaiting = liveCountries.filter((c) => c.status === "awaiting").length;
    return { total: liveCountries.length, published, awaiting };
  }, [liveCountries]);

  const counts = useMemo(() => {
    const m = {} as Record<FilterKey, number>;
    for (const f of FILTERS) m[f.key] = liveCountries.filter(f.match).length;
    return m;
  }, [liveCountries]);

  const filtered = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter)!;
    const q = query.trim().toLowerCase();
    const rows = liveCountries.filter(
      (c) => f.match(c) && (q === "" || c.name.toLowerCase().includes(q))
    );
    const sorted = [...rows].sort((a, b) => {
      let cmp: number;
      if (sortKey === "name") cmp = a.name.localeCompare(b.name);
      else cmp = (a[sortKey] as number) - (b[sortKey] as number);
      return dir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [liveCountries, filter, query, sortKey, dir]);

  // Consultant sends an approved country to Comply — it enters the pipeline and
  // appears in the Query Builder, where its queries get built and approved.
  function sendCountry(code: string) {
    sendToComply(code);
  }

  // Consultant publishes a country whose queries a developer has approved: it goes
  // live (and, as a published jurisdiction, stays selectable in the Query Builder).
  function publishCountry(code: string) {
    publishComply(code);
    setCountries((cs) =>
      cs.map((c) =>
        c.code === code
          ? {
              ...c,
              status: "published",
              stage: "Published",
              stageDone: c.stageTotal,
              review: 0,
              activity: "Marco Rossi published v1.0",
              activityAgo: "Just now",
              recency: 101,
            }
          : c
      )
    );
  }

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function onSort(k: SortKey) {
    if (sortKey === k) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(k);
      setDir(k === "name" ? "asc" : "desc");
    }
    setPage(1);
  }

  function changeFilter(k: FilterKey) {
    setFilter(k);
    setPage(1);
  }

  function clearFilters() {
    setFilter("all");
    setQuery("");
    setPage(1);
  }

  const ariaSort = (k: SortKey): "ascending" | "descending" | "none" =>
    sortKey === k ? (dir === "asc" ? "ascending" : "descending") : "none";

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset>
        <div className="py-6">
          <div className={`${PAGE_FRAME} flex flex-col gap-6`}>
            {/* Header ------------------------------------------------------- */}
            <PageHeader
              title="Countries"
              subtitle={
                <>
                  The <span data-numeric>{stats.total}</span> jurisdictions
                  you&rsquo;ve already onboarded
                </>
              }
              action={
                <Button size="lg" asChild>
                  <Link href="/countries/new">
                    <Plus /> Onboard country
                  </Link>
                </Button>
              }
            />

            {/* Controls — filter boxes + search ----------------------------- */}
            <div className="flex flex-col gap-4">
              <div
                className="grid grid-cols-2 gap-3 sm:grid-cols-4"
                role="group"
                aria-label="Filter by status"
              >
                {FILTERS.map((f) => (
                  <FilterStat
                    key={f.key}
                    label={f.label}
                    count={counts[f.key]}
                    icon={f.icon}
                    tone={f.tone}
                    active={filter === f.key}
                    onClick={() => changeFilter(f.key)}
                  />
                ))}
              </div>

              <div className="relative w-full md:w-72 md:self-end">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <label htmlFor="country-search" className="sr-only">
                  Search jurisdictions
                </label>
                <Input
                  id="country-search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search jurisdictions…"
                  className="pl-8 pr-8"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Body --------------------------------------------------------- */}
            {status === "loading" ? (
              <TableSkeleton />
            ) : status === "error" ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card px-6 py-16 text-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-risk-quiet text-risk-foreground">
                  <RotateCw className="size-5" />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-foreground">
                    Couldn&rsquo;t load jurisdictions
                  </p>
                  <p className="max-w-[42ch] text-sm text-muted-foreground">
                    The list failed to load. Check your connection and try again.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setStatus("ready")}
                >
                  <RotateCw /> Retry
                </Button>
              </div>
            ) : liveCountries.length === 0 ? (
              /* Genuine first-run empty — no jurisdictions at all (distinct from a
                 filter/search that matched none, handled in the table below). */
              <EmptyState
                fin="needs-input"
                title="No countries yet"
                description="Onboard your first jurisdiction to start building its returns, forms and rules."
                action={
                  <Button asChild>
                    <Link href="/countries/new">
                      <Plus /> Add country
                    </Link>
                  </Button>
                }
              />
            ) : (
              <div className="flex flex-col gap-3">
                <div className="overflow-x-auto rounded-xl border border-border">
                  <StableHeight>
                  {/* min-w keeps the eight columns at their design widths and lets the
                      wrapper scroll on a narrow pane, instead of squeezing a column
                      below its content (which clipped the Action button). No per-cell
                      overflow-hidden: the text cells self-truncate, and the buttons
                      now have room, so nothing gets cut off. */}
                  <Table className="w-full min-w-[1120px] table-fixed [&_td]:px-5 [&_td]:py-5 [&_th]:px-5 [&_th]:py-4 [&_tbody_tr:last-child]:border-0">
                    <TableHeader>
                      <TableRow className="border-b border-border hover:bg-transparent">
                        <TableHead className="w-[13%]" aria-sort={ariaSort("name")}>
                          <SortHeader label="Country" k="name" sortKey={sortKey} dir={dir} onSort={onSort} />
                        </TableHead>
                        <TableHead className="w-[14%] text-center">Status</TableHead>
                        <TableHead className="w-[13%]" aria-sort={ariaSort("stageDone")}>
                          <SortHeader label="Step" k="stageDone" sortKey={sortKey} dir={dir} onSort={onSort} />
                        </TableHead>
                        <TableHead className="w-[9%] text-center" aria-sort={ariaSort("review")}>
                          <SortHeader label="Review" k="review" sortKey={sortKey} dir={dir} onSort={onSort} />
                        </TableHead>
                        <TableHead className="w-[15%]">Owner</TableHead>
                        <TableHead className="w-[16%]" aria-sort={ariaSort("recency")}>
                          <SortHeader label="Last activity" k="recency" sortKey={sortKey} dir={dir} onSort={onSort} />
                        </TableHead>
                        <TableHead className="w-[20%] text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pageRows.length === 0 ? (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={7} className="p-0">
                            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
                              <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                <Inbox className="size-5" />
                              </span>
                              <div className="flex flex-col gap-1">
                                <p className="text-sm font-medium text-foreground">
                                  No jurisdictions match
                                </p>
                                <p className="max-w-[44ch] text-sm text-muted-foreground">
                                  No country fits this filter and search. Adjust
                                  them to see more.
                                </p>
                              </div>
                              <Button variant="outline" size="sm" onClick={clearFilters}>
                                Clear filters
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        pageRows.map((c, i) => {
                          const s = STATUS[c.status];
                          return (
                            <TableRow
                              key={c.code}
                              // Zebra striping — a faint purple wash on every
                              // other row (tint · white · tint), hover still wins.
                              className={`group ${i % 2 === 0 ? "bg-muted/50" : ""}`}
                            >
                              <TableCell>
                                <Link
                                  // Opening a country goes straight to its current
                                  // onboarding step (where "Continue onboarding" led),
                                  // not a separate overview screen.
                                  href={countryHref(c)}
                                  className="flex min-w-0 items-center gap-2.5 rounded-sm font-medium text-foreground outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50"
                                >
                                  <FlagChip code={c.code} />
                                  <span className="truncate">{c.name}</span>
                                </Link>
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge variant={s.variant} className="max-w-full whitespace-nowrap">
                                  {(c.status === "published" || c.status === "maintenance-applied") && (
                                    <Check className="shrink-0" />
                                  )}
                                  {s.label}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                {/* Keep the last two words together (e.g. "Return Boxes")
                                    so a long step name never orphans a single word. */}
                                <span className="whitespace-normal text-sm leading-tight text-foreground">
                                  {c.stage.replace(/ (\S+)$/, " $1")}
                                </span>
                              </TableCell>
                              <TableCell className="text-center">
                                {c.review > 0 ? (
                                  <span
                                    className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-attention-quiet px-1.5 font-mono text-xs font-medium text-attention-foreground"
                                    data-numeric
                                    aria-label={`${c.review} items awaiting your review`}
                                  >
                                    {c.review}
                                  </span>
                                ) : (
                                  <span className="sr-only">None</span>
                                )}
                              </TableCell>
                              <TableCell>
                                <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
                                  <Initials name={c.owner} />
                                  <span className="truncate">{c.owner.split(" ")[0]}</span>
                                </span>
                              </TableCell>
                              <TableCell>
                                <ActivityCell activity={c.activity} ago={c.activityAgo} />
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center justify-end">
                                  <RowAction
                                    country={c}
                                    stage={complyStageOf(comply, c.code)}
                                    onSend={sendCountry}
                                    onPublish={publishCountry}
                                  />
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                  </StableHeight>
                </div>

                {/* Footer: pagination -------------------------------------- */}
                <div className="flex justify-end">
                  <Pager page={safePage} pageCount={pageCount} onPageChange={setPage} />
                </div>
              </div>
            )}
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
