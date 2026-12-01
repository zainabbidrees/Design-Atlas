"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Fin, type FinState } from "@/components/brand/fin";
import { AppSidebar } from "@/components/app-sidebar";
import { useApprovals, onboardedCountries } from "@/lib/approvals";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
} from "@/components/ui/pagination";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import {
  Globe,
  ClipboardCheck,
  ScrollText,
  Settings,
  Search,
  Plus,
  ArrowUp,
  ArrowDown,
  ChevronsUpDown,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  LogOut,
  ChevronRight,
  Check,
  Inbox,
  X,
  RotateCw,
} from "lucide-react";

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
  | "in-test"
  | "published"
  | "draft";

type Country = {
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
};

const STATUS: Record<
  StatusKind,
  { label: string; variant: "attention" | "settled" | "neutral" | "outline" }
> = {
  awaiting: { label: "Awaiting you", variant: "attention" },
  "in-progress": { label: "In progress", variant: "neutral" },
  "with-approver": { label: "With approver", variant: "neutral" },
  "in-test": { label: "In test", variant: "neutral" },
  published: { label: "Published", variant: "settled" },
  draft: { label: "Draft", variant: "outline" },
};

/* Fin shows the agent's live work on each row — the state it defines, toned by
   meaning: amber when it needs you, green when done, quiet motion while working. */
const AGENT_STATE: Record<StatusKind, FinState> = {
  awaiting: "needs-input",
  "in-progress": "working",
  "with-approver": "idle",
  "in-test": "working",
  published: "done",
  draft: "sleeping",
};
const AGENT_TONE: Record<StatusKind, string> = {
  awaiting: "text-attention-foreground",
  "in-progress": "text-muted-foreground",
  "with-approver": "text-muted-foreground/60",
  "in-test": "text-muted-foreground",
  published: "text-settled-foreground",
  draft: "text-muted-foreground/50",
};
const AGENT_LABEL: Record<StatusKind, string> = {
  awaiting: "Agent is waiting on you",
  "in-progress": "Agent is working",
  "with-approver": "Agent handed off to the approver",
  "in-test": "Agent is applying to the test environment",
  published: "Agent finished — published",
  draft: "Agent is dormant",
};

const COUNTRIES: Country[] = [
  { code: "DE", name: "Germany", status: "in-progress", stage: "Return Types", stageDone: 1, stageTotal: 6, confirmed: 1, found: 5, review: 2, owner: "Annelies Vermeulen", activity: "Marco Rossi confirmed the VAT Return", activityAgo: "2 hours ago", recency: 16 },
  { code: "FR", name: "France", status: "in-progress", stage: "Form Annotations", stageDone: 3, stageTotal: 6, confirmed: 3, found: 8, review: 1, owner: "Lucas Moreau", activity: "Agent drafted 12 box mappings", activityAgo: "3 hours ago", recency: 15 },
  { code: "IT", name: "Italy", status: "awaiting", stage: "Query Builder", stageDone: 5, stageTotal: 6, confirmed: 4, found: 4, review: 1, owner: "Marco Rossi", activity: "Priya Shah applied SQL to test", activityAgo: "Yesterday", recency: 14 },
  { code: "ES", name: "Spain", status: "awaiting", stage: "Return Types", stageDone: 1, stageTotal: 6, confirmed: 2, found: 6, review: 2, owner: "Marco Rossi", activity: "Two reduced rates need your review", activityAgo: "Yesterday", recency: 13 },
  { code: "HU", name: "Hungary", status: "with-approver", stage: "Query Builder", stageDone: 5, stageTotal: 6, confirmed: 4, found: 4, review: 0, owner: "Teodora Ilić", activity: "Marco Rossi approved at first level", activityAgo: "4 days ago", recency: 12 },
  { code: "CZ", name: "Czechia", status: "draft", stage: "Select country", stageDone: 0, stageTotal: 6, confirmed: 0, found: 0, review: 0, owner: "Marta Kowalczyk", activity: "Draft created", activityAgo: "20 Oct 2026", recency: 11 },
  { code: "SE", name: "Sweden", status: "in-progress", stage: "Return Types", stageDone: 2, stageTotal: 6, confirmed: 2, found: 5, review: 1, owner: "Søren Dahlgaard", activity: "Agent researched 5 obligations", activityAgo: "14 Oct 2026", recency: 10 },
  { code: "PL", name: "Poland", status: "in-test", stage: "Tax Rules", stageDone: 4, stageTotal: 6, confirmed: 6, found: 6, review: 0, owner: "Marta Kowalczyk", activity: "Priya Shah applied SQL to test", activityAgo: "11 Oct 2026", recency: 9 },
  { code: "NL", name: "Netherlands", status: "in-test", stage: "Tax Rules", stageDone: 4, stageTotal: 6, confirmed: 5, found: 5, review: 0, owner: "Priya Shah", activity: "Priya Shah applied SQL to test", activityAgo: "9 Oct 2026", recency: 8 },
  { code: "IE", name: "Ireland", status: "with-approver", stage: "Query Builder", stageDone: 5, stageTotal: 6, confirmed: 4, found: 4, review: 0, owner: "Niamh Brennan", activity: "First-level approval recorded", activityAgo: "8 Oct 2026", recency: 7 },
  { code: "RO", name: "Romania", status: "in-progress", stage: "Form Annotations", stageDone: 3, stageTotal: 6, confirmed: 3, found: 7, review: 3, owner: "Søren Dahlgaard", activity: "Agent flagged 3 unmapped transaction types", activityAgo: "6 Oct 2026", recency: 6 },
  { code: "DK", name: "Denmark", status: "in-test", stage: "Tax Rules", stageDone: 4, stageTotal: 6, confirmed: 6, found: 6, review: 0, owner: "Priya Shah", activity: "SQL applied to test", activityAgo: "5 Oct 2026", recency: 5 },
  { code: "AT", name: "Austria", status: "published", stage: "Published", stageDone: 6, stageTotal: 6, confirmed: 4, found: 4, review: 0, owner: "Niamh Brennan", activity: "Niamh Brennan published v1.2", activityAgo: "12 Jun 2026", recency: 4 },
  { code: "AU", name: "Australia", status: "published", stage: "Published", stageDone: 6, stageTotal: 6, confirmed: 5, found: 5, review: 0, owner: "Niamh Brennan", activity: "Niamh Brennan published v1.2", activityAgo: "2 Apr 2026", recency: 3 },
  { code: "BE", name: "Belgium", status: "published", stage: "Published", stageDone: 6, stageTotal: 6, confirmed: 4, found: 4, review: 0, owner: "Annelies Vermeulen", activity: "Annelies Vermeulen published v1.0", activityAgo: "18 Mar 2026", recency: 2 },
  { code: "PT", name: "Portugal", status: "published", stage: "Published", stageDone: 6, stageTotal: 6, confirmed: 5, found: 5, review: 0, owner: "Lucas Moreau", activity: "Lucas Moreau published v1.1", activityAgo: "2 Feb 2026", recency: 1 },
];

const PAGE_SIZE = 10;

type FilterKey = "all" | "awaiting" | "draft" | "published";
const FILTERS: { key: FilterKey; label: string; match: (c: Country) => boolean }[] = [
  { key: "all", label: "All", match: () => true },
  { key: "awaiting", label: "Awaiting you", match: (c) => c.status === "awaiting" },
  { key: "draft", label: "Drafts", match: (c) => c.status === "draft" },
  { key: "published", label: "Published", match: (c) => c.status === "published" },
];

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

/* ── Country code chip (neutral) and the owner avatar (soft tint, no emoji) ── */
function FlagChip({ code }: { code: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-mono text-[11px] font-medium tracking-tight text-muted-foreground"
    >
      {code}
    </span>
  );
}

function Initials({ name }: { name: string }) {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const t = tintFor(name);
  return (
    <span
      className="flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
      style={{ backgroundColor: t.bg, color: t.fg }}
    >
      {initials}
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

/* ── Row actions: Edit details & Remove (reason-required) ──────────────────── */
const STATUS_OPTIONS: StatusKind[] = [
  "in-progress",
  "awaiting",
  "with-approver",
  "in-test",
  "published",
  "draft",
];
const STAGE_OPTIONS: { label: string; done: number }[] = [
  { label: "Select country", done: 0 },
  { label: "Return Types", done: 1 },
  { label: "Form Annotations", done: 3 },
  { label: "Tax Rules", done: 4 },
  { label: "Query Builder", done: 5 },
  { label: "Published", done: 6 },
];

function EditCountryForm({
  country,
  onSave,
  onCancel,
}: {
  country: Country;
  onSave: (c: Country) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(country.name);
  const [status, setStatus] = useState<StatusKind>(country.status);
  const [stageIdx, setStageIdx] = useState(() => {
    const i = STAGE_OPTIONS.findIndex((s) => s.label === country.stage);
    return i >= 0 ? i : 0;
  });
  const [owner, setOwner] = useState(country.owner);
  const [confirmed, setConfirmed] = useState(String(country.confirmed));
  const [found, setFound] = useState(String(country.found));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const stg = STAGE_OPTIONS[stageIdx];
    onSave({
      ...country,
      name: name.trim() || country.name,
      status,
      stage: stg.label,
      stageDone: stg.done,
      owner: owner.trim() || country.owner,
      confirmed: Math.max(0, Number(confirmed) || 0),
      found: Math.max(0, Number(found) || 0),
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Edit {country.name}</DialogTitle>
        <DialogDescription>
          What the index shows for this country. The work inside each stage is
          edited there, not here.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-2">
        <Label htmlFor="edit-name">Name</Label>
        <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="edit-status">Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as StatusKind)}>
            <SelectTrigger id="edit-status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS[s].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="edit-stage">Stage</Label>
          <Select value={String(stageIdx)} onValueChange={(v) => setStageIdx(Number(v))}>
            <SelectTrigger id="edit-stage" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STAGE_OPTIONS.map((s, i) => (
                <SelectItem key={s.label} value={String(i)}>
                  {s.label} · {s.done}/6
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="edit-owner">Owner</Label>
        <Input id="edit-owner" value={owner} onChange={(e) => setOwner(e.target.value)} />
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-foreground">Obligations</span>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-confirmed" className="text-xs font-normal text-muted-foreground">
              Confirmed
            </Label>
            <Input
              id="edit-confirmed"
              type="number"
              min={0}
              value={confirmed}
              onChange={(e) => setConfirmed(e.target.value)}
              data-numeric
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-found" className="text-xs font-normal text-muted-foreground">
              Found
            </Label>
            <Input
              id="edit-found"
              type="number"
              min={0}
              value={found}
              onChange={(e) => setFound(e.target.value)}
              data-numeric
            />
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Save changes</Button>
      </DialogFooter>
    </form>
  );
}

function RemoveCountryForm({
  country,
  onRemove,
  onCancel,
}: {
  country: Country;
  onRemove: (code: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>Remove {country.name}?</DialogTitle>
        <DialogDescription>
          The onboarding is removed from the index. The reason is kept with the
          country record for audit purposes.
        </DialogDescription>
      </DialogHeader>
      <Textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="e.g. onboarding opened in error, duplicate of an existing record"
        className="min-h-28 resize-none"
        autoFocus
      />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Keep {country.name}
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={!reason.trim()}
          onClick={() => onRemove(country.code)}
        >
          Remove
        </Button>
      </DialogFooter>
    </div>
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

  // The index is editable — Edit details and Remove act on this live list.
  const [countries, setCountries] = useState<Country[]>(COUNTRIES);
  const [editing, setEditing] = useState<Country | null>(null);
  const [removing, setRemoving] = useState<Country | null>(null);

  // Countries freshly onboarded this session (every screen approved) join the
  // list as Published, newest first — alongside the pre-loaded fixtures.
  const { requests } = useApprovals();
  const liveCountries = useMemo(() => {
    const existing = new Set(countries.map((c) => c.code.toLowerCase()));
    const extra: Country[] = onboardedCountries(requests)
      .filter((o) => !existing.has(o.code.toLowerCase()))
      .map((o) => ({
        code: o.code.toUpperCase(),
        name: o.name,
        status: "published",
        stage: "Published",
        stageDone: 6,
        stageTotal: 6,
        confirmed: o.returnTypesCount,
        found: o.returnTypesCount,
        review: 0,
        owner: "Marco Rossi",
        activity: "Onboarding completed — all screens approved",
        activityAgo: "Just now",
        recency: 100,
      }));
    return [...extra, ...countries];
  }, [countries, requests]);

  // Live stats, from the live list — never a diverging fixture (§3.2).
  const stats = useMemo(() => {
    const published = liveCountries.filter((c) => c.status === "published").length;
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

  function saveEdit(updated: Country) {
    setCountries((cs) => cs.map((c) => (c.code === updated.code ? updated : c)));
    setEditing(null);
  }
  function removeCountry(code: string) {
    setCountries((cs) => cs.filter((c) => c.code !== code));
    setRemoving(null);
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
        <div className="px-5 py-6 sm:px-8 lg:px-10">
          <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6">
            {/* Header ------------------------------------------------------- */}
            <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-4">
                <Fin
                  state="done"
                  size={72}
                  title="Fin"
                  className="shrink-0 text-primary"
                />
                <div className="flex flex-col gap-1">
                  <h1 className="text-2xl">Countries</h1>
                  <p
                    className="text-sm text-muted-foreground"
                    aria-live="polite"
                  >
                    The <span data-numeric>{stats.total}</span> jurisdictions
                    you&rsquo;ve already onboarded
                  </p>
                </div>
              </div>
              <Button size="lg" asChild>
                <Link href="/countries/new">
                  <Plus /> Onboard country
                </Link>
              </Button>
            </header>

            {/* Controls — filter chips + search ----------------------------- */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
                {FILTERS.map((f) => {
                  const on = filter === f.key;
                  const attention = f.key === "awaiting";
                  return (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => changeFilter(f.key)}
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                        on
                          ? "bg-brand-quiet font-medium text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <span
                        className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                          on
                            ? "bg-primary text-primary-foreground"
                            : attention
                              ? "bg-attention-quiet text-attention-foreground"
                              : "bg-muted text-muted-foreground"
                        }`}
                        data-numeric
                      >
                        {counts[f.key]}
                      </span>
                      <span className="whitespace-nowrap">{f.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-72">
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
            ) : (
              <div className="flex flex-col gap-3">
                <div className="overflow-x-auto rounded-xl border border-border">
                  <Table className="[&_td]:px-4 [&_td]:py-4 [&_th]:px-4 [&_th]:py-3.5 [&_tbody_tr:last-child]:border-0">
                    <TableHeader>
                      <TableRow className="border-b border-border hover:bg-transparent">
                        <TableHead aria-sort={ariaSort("name")}>
                          <SortHeader label="Country" k="name" sortKey={sortKey} dir={dir} onSort={onSort} />
                        </TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead aria-sort={ariaSort("stageDone")}>
                          <SortHeader label="Stage" k="stageDone" sortKey={sortKey} dir={dir} onSort={onSort} />
                        </TableHead>
                        <TableHead>Return types</TableHead>
                        <TableHead aria-sort={ariaSort("review")}>
                          <SortHeader label="Review" k="review" sortKey={sortKey} dir={dir} onSort={onSort} />
                        </TableHead>
                        <TableHead>Owner</TableHead>
                        <TableHead aria-sort={ariaSort("recency")}>
                          <SortHeader label="Last activity" k="recency" sortKey={sortKey} dir={dir} onSort={onSort} />
                        </TableHead>
                        <TableHead className="w-10" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pageRows.length === 0 ? (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={8} className="p-0">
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
                                  href={`/countries/${c.code.toLowerCase()}`}
                                  className="flex items-center gap-2.5 rounded-sm font-medium text-foreground outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50"
                                >
                                  <FlagChip code={c.code} />
                                  {c.name}
                                </Link>
                              </TableCell>
                              <TableCell>
                                <Badge variant={s.variant}>
                                  {c.status === "published" && <Check />}
                                  {s.label}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <span className="flex items-center gap-2 text-sm text-foreground">
                                  {c.stage}
                                  <span className="font-mono text-xs text-muted-foreground" data-numeric>
                                    {c.stageDone}/{c.stageTotal}
                                  </span>
                                </span>
                              </TableCell>
                              <TableCell className="text-muted-foreground" data-numeric>
                                {c.found === 0 ? (
                                  "—"
                                ) : (
                                  <>
                                    <span className="text-foreground">{c.confirmed}</span>
                                    <span className="mx-0.5 text-border">/</span>
                                    {c.found}
                                  </>
                                )}
                              </TableCell>
                              <TableCell>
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
                                <span className="flex items-center gap-2 text-sm text-foreground">
                                  <Initials name={c.owner} />
                                  {c.owner}
                                </span>
                              </TableCell>
                              <TableCell>
                                <span className="flex items-center gap-2.5">
                                  <Fin
                                    state={AGENT_STATE[c.status]}
                                    size={24}
                                    title={AGENT_LABEL[c.status]}
                                    className={`shrink-0 ${AGENT_TONE[c.status]}`}
                                  />
                                  <span className="flex min-w-0 flex-col">
                                    <span className="truncate text-sm text-foreground">
                                      {c.activity}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      {c.activityAgo}
                                    </span>
                                  </span>
                                </span>
                              </TableCell>
                              <TableCell>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label={`Actions for ${c.name}`}
                                      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"
                                    >
                                      <MoreHorizontal />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem asChild>
                                      <Link href={`/countries/${c.code.toLowerCase()}`}>
                                        <Eye /> Open
                                      </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => setEditing(c)}>
                                      <Pencil /> Edit details
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      variant="destructive"
                                      onSelect={() => setRemoving(c)}
                                    >
                                      <Trash2 /> Remove
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Footer: live count + pagination -------------------------- */}
                <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
                  <span className="text-xs text-muted-foreground" aria-live="polite">
                    {filtered.length === 0
                      ? "No results"
                      : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(
                          safePage * PAGE_SIZE,
                          filtered.length
                        )} of ${filtered.length}`}
                  </span>
                  {pageCount > 1 && (
                    <Pagination className="mx-0 w-auto justify-end">
                      <PaginationContent>
                        <PaginationItem>
                          <PaginationPrevious
                            href="#"
                            aria-disabled={safePage === 1}
                            className={safePage === 1 ? "pointer-events-none opacity-50" : ""}
                            onClick={(e) => {
                              e.preventDefault();
                              setPage((p) => Math.max(1, p - 1));
                            }}
                          />
                        </PaginationItem>
                        {Array.from({ length: pageCount }).map((_, i) => (
                          <PaginationItem key={i}>
                            <PaginationLink
                              href="#"
                              isActive={safePage === i + 1}
                              onClick={(e) => {
                                e.preventDefault();
                                setPage(i + 1);
                              }}
                            >
                              {i + 1}
                            </PaginationLink>
                          </PaginationItem>
                        ))}
                        <PaginationItem>
                          <PaginationNext
                            href="#"
                            aria-disabled={safePage === pageCount}
                            className={safePage === pageCount ? "pointer-events-none opacity-50" : ""}
                            onClick={(e) => {
                              e.preventDefault();
                              setPage((p) => Math.min(pageCount, p + 1));
                            }}
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </SidebarInset>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-xl">
          {editing && (
            <EditCountryForm
              key={editing.code}
              country={editing}
              onSave={saveEdit}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogContent className="sm:max-w-xl">
          {removing && (
            <RemoveCountryForm
              key={removing.code}
              country={removing}
              onRemove={removeCountry}
              onCancel={() => setRemoving(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}
