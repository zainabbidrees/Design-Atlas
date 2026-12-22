"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerClose,
} from "@/components/ui/drawer";
import Link from "next/link";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { countryName } from "@/lib/countries";
import { OnboardStepper } from "@/components/onboard-stepper";
import { PAGE_FRAME } from "@/lib/page-frame";
import {
  useReviewMode,
  useSkipIntro,
  useFromApprovals,
  ReadOnlyFieldset,
  ViewOnlyBanner,
  BackToApprovalsLink,
} from "@/components/read-only";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/pager";
import { StableHeight } from "@/components/stable-height";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FREQUENCIES } from "@/lib/fixed-fields";
import { returnsForCountry, deadlineReading } from "@/lib/country-returns";
import { formatEopOffset, parseEopOffset } from "@/lib/eop";
import { useCatalogues } from "@/lib/fixed-fields-store";
import { ReturnTypeCombobox } from "@/components/return-type-combobox";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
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
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { AgentWorking, type WorkPhase } from "@/components/agent-working";
import {
  ConfidenceBadge,
  ConfidenceFilterHeader,
  matchesConfidence,
  tallyConfidence,
  type Scored,
  type Confidence,
} from "@/components/confidence";
import {
  useWizardData,
  carriedForward,
  EMPTY_OVERLAY,
  type WizardOverlay,
} from "@/lib/wizard-data";
import { EmptyState } from "@/components/states/empty-state";
import { submitForApproval, EXPERT } from "@/lib/approvals";
import { StepReviewPanel } from "@/components/step-review-panel";
import { Fin } from "@/components/brand/fin";
import { FinStatus } from "@/components/brand/fin-status";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import {
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  CalendarDays,
  Check,
  Plus,
  Paperclip,
  Trash2,
  Pencil,
  Eye,
  ArrowUpRight,
  Search,
  X,
  ArrowRight,
  BookText,
  Globe,
  FileText,
  CircleAlert,
  PanelRight,
  MoreHorizontal,
} from "lucide-react";

/* ───────────────────────────────────────────────────────────────────────────
   Step 2 — Frequencies & Deadlines   ·   /countries/[code]/returns

   Rebuilt to match the deployed reference element-for-element, rendered in the
   ATLAS light design language. Every filing schedule × its attributes, with
   row selection, inline edit, per-row attach / confirm / delete, Add row,
   pagination, and the Save changes / Continue footer (Continue asks Fin to
   confirm the approval, then advances to Step 3). Data is
   fixtures transcribed from the deployed app (Belgium).
   ─────────────────────────────────────────────────────────────────────────── */

const BE = "https://finances.belgium.be";
const EU_DIR =
  "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=celex:32006L0112";

type SourceKind = "guide" | "portal" | "directive" | "listing" | "note";
type SourceRef = { label: string; url?: string; cite?: string; kind: SourceKind };
type RowStatus = "cross-checked" | "requires-review" | "confirmed";

type OffsetStages = {
  dataDue: number;
  prepare: number;
  review: number;
  approve: number;
  submit: number;
};
const OFFSET_STAGES: { key: keyof OffsetStages; label: string }[] = [
  { key: "dataDue", label: "Data due" },
  { key: "prepare", label: "Prepare" },
  { key: "review", label: "Review" },
  { key: "approve", label: "Approve" },
  { key: "submit", label: "Submit" },
];
const ZERO_OFFSET: OffsetStages = {
  dataDue: 0,
  prepare: 0,
  review: 0,
  approve: 0,
  submit: 0,
};
const offsetTotal = (o: OffsetStages) =>
  o.dataDue + o.prepare + o.review + o.approve + o.submit;

type PaymentFlags = { weekendRule: string; shift: string };

type Row = {
  id: string;
  ret: string;
  local?: string;
  freq: string;
  freqNote?: string;
  isDefault: 0 | 1;
  deadline: string | null; // null → "Set deadline"
  /** Which of the row's deadlines (0-based index into the "·"-joined deadline
   *  string) is the default — the one the column highlights and the drawer badges.
   *  Absent = the first, the standing assumption before a default was chosen. */
  defaultDeadline?: number;
  /** The payment deadline for each of the row's deadlines (same order as the
   *  "·"-joined deadline string); "" = no payment before submission. */
  payments?: string[];
  /** The payment deadline's own two working-day settings, per deadline (same
   *  order as `payments`) — they can differ from the filing deadline's. */
  paymentFlags?: PaymentFlags[];
  deadlineNote?: string;
  weekendRule?: string; // how weekends count when the deadline is a working-day count
  deadlineShift?: string; // what happens when the deadline lands on a non-working day
  startDate?: string; // ISO yyyy-mm-dd — when this return type takes effect (empty = unset)
  endDate?: string; // ISO yyyy-mm-dd — when it stops applying (empty = unset)
  nextDue?: string | null;
  nwd: number | null; // null → "—"
  nwdNote?: string;
  sources: SourceRef[];
  offsetStages: OffsetStages;
  /** File names attached when the row was added by hand — no column of their
      own any more, so they surface as a chip under the return-type name. */
  attachments?: string[];
  status: RowStatus;
  concern?: string;
  selected: boolean;
};

/* What the "Add row" dialog hands back — a whole return type at once. */
type NewReturn = {
  name: string;
  freq: string; // "" → not set yet
  deadline: string | null;
  payments?: string[];
  paymentFlags?: PaymentFlags[];
  deadlineNote?: string;
  weekendRule?: string;
  deadlineShift?: string;
  nextDue?: string | null;
  nwd: number | null;
  offsetStages: OffsetStages;
  attachments: string[];
};


/* Per-field evidence behind each return type — the source the agent read, its
   exact wording, and a wider passage revealed by "Show in context". Keyed by
   row id; the Sources column opens the row's evidence drawer. */
type Evidence = {
  field: string;
  source: {
    label: string;
    url?: string;
    cite?: string;
    authority: string;
    kind: SourceKind;
    /** Where the quote sits in the document — page / paragraph / line. */
    locator?: string;
  };
  quote: string;
  /** Key phrases to highlight inside the quote. */
  highlights?: string[];
  context: string;
};

const FPS = "Belgian Federal Public Service Finance";

const VAT_EVIDENCE: Evidence[] = [
  {
    field: "Filing frequency",
    source: { label: "VAT implementation guide 2026", url: BE, cite: "§ 12.3", authority: FPS, kind: "guide", locator: "Page 48 · ¶ 2 · lines 3–5" },
    quote:
      "Taxable persons whose annual turnover excluding VAT does not exceed EUR 2 500 000 may opt to submit quarterly returns.",
    highlights: ["EUR 2 500 000", "quarterly returns"],
    context:
      "§ 12.3 sets monthly filing as the default regime, then provides the quarterly option: “Taxable persons whose annual turnover excluding VAT does not exceed EUR 2 500 000 may opt to submit quarterly returns.” The option is elected on registration and holds for the calendar year.",
  },
  {
    field: "Filing deadline",
    source: { label: "VAT filing portal", url: BE, cite: "Filing calendar", authority: FPS, kind: "portal", locator: "Filing calendar · row 4 · lines 1–2" },
    quote:
      "Periodic returns must be submitted no later than the 20th day of the month following the return period. Payment is due by the same date.",
    highlights: ["20th day of the month", "Payment is due by the same date"],
    context:
      "The filing calendar states: “Periodic returns must be submitted no later than the 20th day of the month following the return period. Payment is due by the same date.” Returns are filed through Intervat.",
  },
  {
    field: "Non-working days",
    source: { label: "VAT filing portal", url: BE, cite: "Filing calendar", authority: FPS, kind: "portal", locator: "Filing calendar · note 2 · line 1" },
    quote:
      "Where the 20th falls on a Saturday, Sunday or public holiday, the deadline moves to the next working day.",
    highlights: ["Saturday, Sunday or public holiday", "next working day"],
    context:
      "The calendar records the working-day rule: “Where the 20th falls on a Saturday, Sunday or public holiday, the deadline moves to the next working day.” Three non-working days typically fall inside the filing window.",
  },
];

const ESL_EVIDENCE: Evidence[] = [
  {
    field: "Filing frequency",
    source: { label: "EU VAT Directive 2006/112/EC", url: EU_DIR, cite: "Art. 262", authority: "Council of the European Union", kind: "directive", locator: "Article 262 · ¶ 1 · lines 1–3" },
    quote:
      "Every taxable person identified for VAT purposes shall submit a recapitulative statement of the acquirers to whom they have supplied goods or services.",
    highlights: ["recapitulative statement"],
    context:
      "Article 262 establishes the recapitulative statement (the VIES Return): “Every taxable person identified for VAT purposes shall submit a recapitulative statement…” Member States set the monthly or quarterly threshold; Belgium uses €50,000 of intra-Community supplies a quarter.",
  },
  {
    field: "Filing deadline",
    source: { label: "VAT filing portal", url: BE, cite: "Filing calendar", authority: FPS, kind: "portal", locator: "Filing calendar · row 6 · line 2" },
    quote:
      "The recapitulative statement is submitted no later than the 20th day of the month following the reporting period, through Intervat.",
    highlights: ["20th day of the month", "through Intervat"],
    context:
      "The filing calendar aligns the VIES Return with the VAT return: “…no later than the 20th day of the month following the reporting period, through Intervat.”",
  },
  {
    field: "Non-working days",
    source: { label: "VAT filing portal", url: BE, cite: "Filing calendar", authority: FPS, kind: "portal", locator: "Filing calendar · note 2 · line 1" },
    quote:
      "Where the 20th falls on a Saturday, Sunday or public holiday, the deadline moves to the next working day.",
    highlights: ["Saturday, Sunday or public holiday", "next working day"],
    context:
      "The same working-day rule applies as for the periodic VAT return: “Where the 20th falls on a Saturday, Sunday or public holiday, the deadline moves to the next working day.”",
  },
];

const ACL_EVIDENCE: Evidence[] = [
  {
    field: "Filing frequency",
    source: { label: "Annual client listing", url: BE, cite: "Filing calendar", authority: FPS, kind: "listing", locator: "Filing calendar · row 9 · line 1" },
    quote:
      "The annual client listing of Belgian VAT-registered customers is filed once per calendar year.",
    highlights: ["once per calendar year"],
    context:
      "The listing captures Belgian VAT-registered customers invoiced above the reporting threshold during the year and is filed once per calendar year through Intervat.",
  },
  {
    field: "Filing deadline",
    source: { label: "Annual client listing", url: BE, cite: "Filing calendar", authority: FPS, kind: "listing", locator: "Filing calendar · row 9 · line 3" },
    quote:
      "The listing for the preceding calendar year must be filed by 31 March.",
    highlights: ["31 March"],
    context:
      "The filing calendar sets the annual deadline: “The listing for the preceding calendar year must be filed by 31 March,” roughly 90 days after the end of the period.",
  },
  {
    field: "Non-working days",
    source: { label: "Annual client listing", url: BE, cite: "Filing calendar", authority: FPS, kind: "listing", locator: "Filing calendar · note 3 · line 1" },
    quote:
      "Where 31 March falls on a Saturday, Sunday or public holiday, the deadline moves to the next working day.",
    highlights: ["Saturday, Sunday or public holiday", "next working day"],
    context:
      "The working-day rule applies to the annual deadline: “Where 31 March falls on a Saturday, Sunday or public holiday, the deadline moves to the next working day.”",
  },
];

const SAFT_EVIDENCE: Evidence[] = [
  {
    field: "Status",
    source: { label: "Belgian SAF-T: anticipated requirements", url: BE, cite: "Secondary commentary, 2019", authority: "Practitioner commentary", kind: "note", locator: "Commentary, 2019 · ¶ 4" },
    quote:
      "A Belgian SAF-T obligation has been anticipated, but no implementing legislation has been published by the tax authority.",
    highlights: ["no implementing legislation has been published"],
    context:
      "This item rests only on secondary commentary from 2019; nothing from the Belgian tax authority confirms a SAF-T obligation. Treat it as unconfirmed until an official source is found.",
  },
];

/* Keyed by return-type name so a row's "View evidence" opens its evidence
   regardless of the row id. Placeholder content until the real backend supplies
   per-return source passages. */
const EVIDENCE: Record<string, Evidence[]> = {
  "VAT Return": VAT_EVIDENCE,
  "Annual VAT Return": VAT_EVIDENCE,
  "VIES Return": ESL_EVIDENCE,
  "Annual Client Listing": ACL_EVIDENCE,
  "SAF-T": SAFT_EVIDENCE,
};

/* How sure Fin is of a researched return type, read from signals already on the
   row — never an invented number. A row Fin flagged, or one resting only on
   secondary commentary, reads low; a row cross-checked against an official source
   with its schedule and deadline resolved reads high; a half-filled one sits in
   between. A row the expert added by hand shows no score — Fin didn't fill it. */
function rowConfidence(r: Row): Scored {
  if (r.sources.some((s) => s.label === "Added by hand")) return null;
  // DEMO: a few return types are pinned to Medium/Low so all three levels show
  // in the prototype (the real Germany schedules are otherwise all High).
  const seed = DEMO_SCORES[r.ret];
  if (seed) return { level: seed.level, reason: seed.reason };
  if (r.concern)
    return { level: "low", reason: "I flagged this one for your review — see my note on the row." };
  const ev = EVIDENCE[r.ret] ?? [];
  if (ev.length > 0 && ev.every((e) => e.source.kind === "note"))
    return {
      level: "low",
      reason: "this rests on secondary commentary, not an official source — I'd treat it as unconfirmed.",
    };
  const hasFreq = !!r.freq && r.freq !== "Not set";
  const hasDeadline = r.deadline !== null;
  const authoritative = ev.some((e) => e.source.kind !== "note");
  if (hasFreq && hasDeadline)
    return {
      level: "high",
      reason: authoritative
        ? "cross-checked against an official source, with its schedule and deadline both set."
        : "schedule and deadline both resolved from the return data.",
    };
  if (hasFreq || hasDeadline)
    return { level: "medium", reason: "I filled part of this — the rest of its schedule still needs setting." };
  return { level: "medium", reason: "I have the return type, but not its schedule yet — set the frequency and deadline." };
}

/* The concrete signals behind a row's confidence, read from the same data as
   rowConfidence — so the detail drawer explains the score honestly, never with an
   invented number. `good` = settled, `partial` = needs a look, `missing` = not
   set / no basis. */
type SignalState = "good" | "partial" | "missing";
type ConfidenceSignal = { label: string; detail: string; state: SignalState };

function confidenceSignals(r: Row): ConfidenceSignal[] {
  const ev = EVIDENCE[r.ret] ?? [];
  const authoritative = ev.some((e) => e.source.kind !== "note");
  const byHand = r.sources.some((s) => s.label === "Added by hand");
  const hasFreq = !!r.freq && r.freq !== "Not set";
  const hasDeadline = r.deadline !== null;

  const signals: ConfidenceSignal[] = [];

  // What the row rests on — an official source, secondary commentary, or nothing.
  if (byHand)
    signals.push({ label: "Source", detail: "Added by hand — I didn't fill this one.", state: "missing" });
  else if (authoritative)
    signals.push({ label: "Source", detail: "Cross-checked against an official source.", state: "good" });
  else if (ev.length > 0)
    signals.push({ label: "Source", detail: "Rests on secondary commentary, not an official source.", state: "partial" });
  else
    signals.push({ label: "Source", detail: "No source evidence recorded yet.", state: "missing" });

  // The two values the score turns on.
  signals.push({
    label: "Filing frequency",
    detail: hasFreq ? r.freq : "Not set yet.",
    state: hasFreq ? "good" : "missing",
  });
  signals.push({
    label: "Filing deadline",
    detail: hasDeadline ? (r.deadline ?? "") : "Not set yet.",
    state: hasDeadline ? "good" : "missing",
  });

  // A concern I raised always pulls the score down.
  if (r.concern) signals.push({ label: "Flagged for review", detail: r.concern, state: "partial" });

  // DEMO: a pinned row leads with the signal behind its seeded score, so the
  // "How I scored this" drawer still reads honestly (the gap first, then what
  // IS set).
  const seeded = DEMO_SCORES[r.ret];
  if (seeded) signals.unshift(seeded.signal);

  return signals;
}

/* DEMO ONLY — a small, curated set of return types shown at Medium/Low confidence
   so the prototype demonstrates all three levels. The authentic Germany schedules
   are otherwise complete, so every row would read High. Each seed carries the
   concrete signal behind its score; remove this map to fall back to the purely
   data-derived scoring above. Keyed by return type name (`r.ret`). */
const DEMO_SCORES: Record<string, { level: Confidence; reason: string; signal: ConfidenceSignal }> = {
  // Medium — filled, but something still needs confirming.
  "VAT Advanced Payment": {
    level: "medium",
    reason:
      "I set VAT Advanced Payment’s schedule from the return data, but haven’t cross-checked it against an official source yet — worth confirming.",
    signal: {
      label: "Official source",
      detail: "Schedule resolved from the return data, not yet cross-checked against an official source.",
      state: "partial",
    },
  },
  "Intrastat Arrivals": {
    level: "medium",
    reason:
      "Intrastat Arrivals filing depends on a reporting threshold I couldn’t confirm for this entity — worth checking whether it applies.",
    signal: {
      label: "Reporting threshold",
      detail: "Filing depends on an arrivals threshold that isn’t confirmed for this entity yet.",
      state: "partial",
    },
  },
  // Low — treat as unconfirmed until checked.
  "VAT IOSS": {
    level: "low",
    reason:
      "VAT IOSS only applies if the entity is IOSS-registered, which I couldn’t confirm — treat it as unconfirmed until checked.",
    signal: {
      label: "Registration",
      detail: "IOSS registration for this entity isn’t confirmed — the return may not apply.",
      state: "missing",
    },
  },
  "Intrastat Dispatches": {
    level: "low",
    reason:
      "I couldn’t confirm Intrastat Dispatches is required — it depends on a dispatches threshold I don’t have for this entity.",
    signal: {
      label: "Reporting threshold",
      detail: "No dispatches threshold confirmed — unclear whether this return is required.",
      state: "missing",
    },
  },
};

const rowSlug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/* Build the table rows from a country's real return schedules (country-returns.ts).
   Only return type / frequency / deadline / is_default come from the data today;
   the rest (sources, notes, offsets, next-due) await the per-country dataset. */
const makeRows = (code: string, overlay: WizardOverlay): Row[] => {
  // Only the return types carried forward from Step 1 (its selection, plus what
  // was added and minus what was removed) — so this table matches the wizard's
  // working set, not the raw researched list.
  const carried = carriedForward(code, overlay);
  const carriedSet = new Set(carried);
  const canonical = returnsForCountry(code);
  const canonicalNames = new Set(canonical.map((r) => r.ret));

  const canonicalRows: Row[] = canonical
    .filter((r) => carriedSet.has(r.ret))
    .map((r, i) => ({
      id: `${rowSlug(r.ret)}-${rowSlug(r.freq)}-${i}`,
      ret: r.ret,
      freq: r.freq,
      isDefault: r.isDefault,
      deadline: r.deadline,
      deadlineNote: deadlineReading(r.deadline) || undefined,
      nwd: null,
      sources: [],
      offsetStages: { ...r.offsets },
      status: "cross-checked",
      selected: true,
    }));

  // A return type added by hand on an earlier step has no researched schedule yet,
  // so it lands as one "Not set" row for the expert to complete — the same shape
  // Step 2's own "Add return type" produces. Added rows lead the list (newest
  // first, the order they sit in the overlay) so a just-added type is at the top.
  const addedRows: Row[] = [];
  for (const nm of carried) {
    if (canonicalNames.has(nm)) continue;
    addedRows.push({
      id: `${rowSlug(nm)}-added`,
      ret: nm,
      freq: "Not set",
      isDefault: 0,
      deadline: null,
      nwd: null,
      sources: [{ label: "Added by hand", kind: "note" }],
      offsetStages: { ...ZERO_OFFSET },
      status: "requires-review",
      selected: true,
    });
  }
  return [...addedRows, ...canonicalRows];
};

const returnTypeCount = (code: string) =>
  new Set(returnsForCountry(code).map((r) => r.ret)).size;

/* The sources the agent re-reads as this step opens — mirrors Step 1's trail. */
const RESEARCH_TRAIL = [
  "finances.belgium.be — VAT return deadlines",
  "eur-lex.europa.eu — intra-EU supplies",
  "fisconetplus.be — annual client listing",
  "nbb.be — Intrastat thresholds",
];

/* Fin carries the confirmation on success toasts, so a cleared action has a
   face, not just a checkmark. */
const doneIcon = <Fin state="done" size={18} className="text-settled" decorative />;

type FilterKey = "all" | "to-confirm" | "confirmed";

const SourceIcon = ({ kind }: { kind: SourceKind }) => {
  const cls = "size-5 shrink-0 text-muted-foreground";
  if (kind === "directive" || kind === "portal") return <Globe className={cls} aria-hidden />;
  if (kind === "note") return <CircleAlert className={cls} aria-hidden />;
  if (kind === "listing") return <FileText className={cls} aria-hidden />;
  return <BookText className={cls} aria-hidden />;
};

/* ── Page ──────────────────────────────────────────────────────────────────── */
/* Step 2 — Frequencies & Deadlines. Step 1 already named the returns; here the agent works
   out each one's filing detail — deadlines and the filing schedule — which is
   what the table below then shows, so those are the only tasks claimed. */
const RETURNS_PHASES: WorkPhase[] = [
  { state: "thinking", label: "Reading each return's filing rules…", to: 40 },
  { state: "working", label: "Drafting deadlines and filing schedules…", to: 85 },
  { state: "done", label: "Done — ready for your review.", to: 100 },
];
const RETURNS_SUBTASKS = ["Return types & deadlines", "Filing schedule"];

/* Rows per page — the list paginates to a fixed view instead of a long scroll,
   matching the Countries dashboard and the other onboarding steps. */
const PAGE_SIZE = 10;

export function ReturnTypesView({ code }: { code: string }) {
  const country = {
    code,
    name: countryName(code),
  };

  // Cross-step overlay — this table is seeded from the return types carried
  // forward from Step 1, and its own adds/removes flow on to Steps 3–6.
  const { overlay, hydrated, update: updateOverlay } = useWizardData(code);
  const [rows, setRows] = useState<Row[]>(() => makeRows(code, EMPTY_OVERLAY));
  const [query, setQuery] = useState("");
  // One Edit button per row opens the combined editor for that row.
  const [editRowId, setEditRowId] = useState<string | null>(null);
  const [openRow, setOpenRow] = useState<Row | null>(null);
  // The eye icon opens a read-only drawer listing every deadline on a row.
  const [deadlinesRow, setDeadlinesRow] = useState<Row | null>(null);
  // Clicking a confidence pill opens a drawer explaining how Fin scored that row.
  const [confidenceRow, setConfidenceRow] = useState<Row | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  // Row selection — a checkbox per row plus a select-all / clear-all header box,
  // matching the other list screens. Every return type is selected by default.
  const [sel, setSel] = useState<Set<string>>(() => new Set(rows.map((r) => r.id)));
  // Continue is a controlled confirm dialog so it can be gated: every selected
  // return type must have its schedule filled before the step moves on (see
  // handleContinue). The start date is optional.
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Re-seed the table from the saved overlay once it has hydrated (before any
  // edits here), so return types added on Step 1 appear and the ones not carried
  // forward are absent. `country-returns` has no per-country split yet, so the
  // overlay is the only thing that varies the set today.
  const seeded = useRef(false);
  useEffect(() => {
    if (!hydrated || seeded.current) return;
    seeded.current = true;
    const next = makeRows(code, overlay);
    setRows(next);
    // Keep the default "all selected" once the real carried-forward set lands.
    setSel(new Set(next.map((r) => r.id)));
  }, [hydrated, overlay, code]);

  // The agent researches as the step opens — the shared AgentWorking view (same
  // as Step 1) drives itself and calls onDone, then "done" holds the result a
  // beat, then the table reveals: search → working → done → result.
  const review = useReviewMode();
  const fromApprovals = useFromApprovals();
  const skipIntro = useSkipIntro();
  const [phase, setPhase] = useState<"loading" | "done" | "ready">(
    skipIntro ? "ready" : "loading",
  );

  // "Done" beat — Fin surfaces with what it brought back, then reveals the table.
  useEffect(() => {
    if (phase !== "done") return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setPhase("ready"), reduce ? 0 : 1200);
    return () => clearTimeout(t);
  }, [phase]);


  /* The confidence levels the user has narrowed to (empty = show all). */
  const [confLevels, setConfLevels] = useState<Set<Confidence>>(new Set());
  const confCounts = useMemo(() => tallyConfidence(rows.map(rowConfidence)), [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (q === "" ||
          r.ret.toLowerCase().includes(q) ||
          (r.local ?? "").toLowerCase().includes(q) ||
          r.freq.toLowerCase().includes(q)) &&
        matchesConfidence(rowConfidence(r), confLevels),
    );
  }, [rows, query, confLevels]);

  // Select-all works over the filtered set; the header box reads checked /
  // indeterminate / empty from how many of those rows are selected.
  const allSel = visible.length > 0 && visible.every((r) => sel.has(r.id));
  const someSel = visible.some((r) => sel.has(r.id)) && !allSel;
  // Only the selected rows are sent for approval, so counts reference these.
  const selectedRows = rows.filter((r) => sel.has(r.id));
  const selectedCount = selectedRows.length;
  const toggleAll = (v: boolean | "indeterminate") =>
    setSel((prev) => {
      const n = new Set(prev);
      if (v === true) visible.forEach((r) => n.add(r.id));
      else visible.forEach((r) => n.delete(r.id));
      return n;
    });
  const toggleRow = (id: string) =>
    setSel((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  // Paginate to a fixed view — the same shared pager the other lists use. A
  // filter or search change jumps back to page 1 so the view never lands empty.
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [query, confLevels]);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * PAGE_SIZE;
  const pageRows = visible.slice(start, start + PAGE_SIZE);

  function remove(id: string, reason?: string) {
    const row = rows.find((r) => r.id === id);
    const remaining = rows.filter((r) => r.id !== id);
    setRows(remaining);
    // Propagate to later steps only when no schedule row for that return type is
    // left — the overlay is keyed by return type, not by filing schedule.
    if (row && !remaining.some((r) => r.ret === row.ret)) {
      const canonical = new Set(returnsForCountry(code).map((r) => r.ret));
      updateOverlay((o) =>
        canonical.has(row.ret)
          ? { ...o, removedReturnTypes: [...new Set([...o.removedReturnTypes, row.ret])] }
          : { ...o, addedReturnTypes: o.addedReturnTypes.filter((a) => a.name !== row.ret) },
      );
    }
    toast("Return type removed", reason ? { description: `Reason: ${reason}` } : undefined);
  }
  // The hand-add flow now collects the whole row up front — name, schedule,
  // deadline, non-working days, offset and any files — rather than a bare name.
  function addRow(data: NewReturn) {
    const id = `new-${Date.now()}`;
    // Prepend so the new row leads the list, and jump to page 1 so it's on screen.
    setRows((p) => [
      {
        id,
        ret: data.name,
        freq: data.freq || "Not set",
        isDefault: 0,
        deadline: data.deadline,
        payments: data.payments,
        paymentFlags: data.paymentFlags,
        deadlineNote: data.deadlineNote,
        weekendRule: data.weekendRule,
        deadlineShift: data.deadlineShift,
        nextDue: data.nextDue ?? null,
        nwd: data.nwd,
        sources: [{ label: "Added by hand", kind: "note" }],
        offsetStages: data.offsetStages,
        attachments: data.attachments.length ? data.attachments : undefined,
        status: "requires-review",
        selected: true,
      },
      ...p,
    ]);
    // A newly added row joins the default-selected set too.
    setSel((prev) => new Set(prev).add(id));
    setPage(1);
    // Carry the new return type forward to Steps 3–6 (and un-remove it if it had
    // been removed before).
    const canonical = new Set(returnsForCountry(code).map((r) => r.ret));
    updateOverlay((o) => ({
      ...o,
      removedReturnTypes: o.removedReturnTypes.filter((n) => n !== data.name),
      addedReturnTypes:
        canonical.has(data.name) || o.addedReturnTypes.some((a) => a.name === data.name)
          ? o.addedReturnTypes
          : [{ name: data.name }, ...o.addedReturnTypes],
    }));
    toast("Return type added", {
      description: data.freq ? `${data.name} · ${data.freq}` : `${data.name} — set its frequency.`,
    });
  }
  // The single row editor saves every field at once — schedule, deadline,
  // non-working days and the manual offset — as one audit entry.
  // Set a row's start / end date from the inline calendar pickers.
  function setRowDate(id: string, field: "startDate" | "endDate", iso: string | undefined) {
    setRows((p) => p.map((r) => (r.id === id ? { ...r, [field]: iso } : r)));
  }

  // The return types the user selected (checked) are the ones that carry forward,
  // so only those must be complete before the step can move on. Continue is
  // controlled: clicking it first checks the selected rows, and if any are
  // unfinished it shows a pop-up naming them and blocks, rather than opening the
  // send-for-approval confirm. Unselected rows are never a blocker.
  const nameList = (names: string[]) =>
    names.length <= 3
      ? names.join(", ")
      : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;

  function handleContinue() {
    const selected = rows.filter((r) => sel.has(r.id));

    // Nothing ticked — there's nothing to send on, so block before the confirm
    // rather than opening an "approve 0 return types" dialog.
    if (selected.length === 0) {
      toast.error("Select at least one return type", {
        description:
          "Tick the return types you want to carry forward before you continue.",
      });
      return;
    }

    // Every selected row must carry the full schedule set in the Edit pop-up —
    // frequency, filing deadline, the working-day rule and the non-working-day
    // rule. A researched row lands without the two rules, so it stays blocked
    // until the user opens the pop-up and fills them.
    const unfinished = selected.filter(
      (r) => !r.freq || !r.deadline || !r.weekendRule || !r.deadlineShift,
    );
    if (unfinished.length > 0) {
      toast.error("Finish each selected return first", {
        description: `Open the edit pop-up and fill the filing deadline and the two working-day rules for ${nameList(
          unfinished.map((r) => r.ret),
        )}.`,
      });
      return;
    }

    // Start date is optional — a return type can be configured without one.
    setConfirmOpen(true);
  }

  function saveRow(
    id: string,
    data: {
      freq: string;
      deadline: string | null;
      payments?: string[];
      paymentFlags?: PaymentFlags[];
      deadlineNote?: string;
      weekendRule?: string;
      deadlineShift?: string;
      nextDue?: string | null;
      nwd: number | null;
      offsetStages: OffsetStages;
      isDefault: boolean;
      defaultDeadline: number;
      applyOffsetToOthers: boolean;
    },
  ) {
    setRows((p) =>
      p.map((r) => {
        if (r.id === id)
          return {
            ...r,
            freq: data.freq || r.freq,
            deadline: data.deadline,
            payments: data.payments,
            paymentFlags: data.paymentFlags,
            deadlineNote: data.deadlineNote,
            weekendRule: data.weekendRule,
            deadlineShift: data.deadlineShift,
            nextDue: data.nextDue ?? null,
            nwd: data.nwd,
            offsetStages: data.offsetStages,
            isDefault: data.isDefault ? 1 : 0,
            defaultDeadline: data.defaultDeadline,
          };
        if (data.applyOffsetToOthers && offsetTotal(r.offsetStages) === 0)
          return { ...r, offsetStages: { ...data.offsetStages } };
        return r;
      }),
    );
    toast.success("Row updated", { icon: doneIcon });
  }
  const editingRow = rows.find((r) => r.id === editRowId) ?? null;
  const otherZeroCount = rows.filter(
    (r) => r.id !== editRowId && offsetTotal(r.offsetStages) === 0,
  ).length;

  // One return type can hold several *different* frequencies (VAT Return monthly
  // AND quarterly), but never the same frequency twice — that's a duplicate row.
  // These sets feed the dialogs so a frequency already in use can't be re-picked.
  // Add: every (return type + frequency) pair already on the list, as one key.
  const freqKey = (ret: string, freq: string) =>
    `${ret.trim().toLowerCase()}||${freq.trim().toLowerCase()}`;
  const takenCombos = new Set(
    rows
      .filter((r) => r.freq && r.freq !== "Not set")
      .map((r) => freqKey(r.ret, r.freq)),
  );
  // Edit: the frequencies other rows of *this same* return type already use.
  const editTakenFreqs = new Set(
    editingRow
      ? rows
          .filter(
            (r) =>
              r.id !== editingRow.id &&
              r.ret === editingRow.ret &&
              r.freq &&
              r.freq !== "Not set",
          )
          .map((r) => r.freq.trim().toLowerCase())
      : [],
  );

  // The deadlines on the row the eye icon opened, one model per EOP it carries.
  const drawerModels = deadlinesRow
    ? seedModels({
        deadline: deadlinesRow.deadline,
        weekendRule: deadlinesRow.weekendRule,
        deadlineShift: deadlinesRow.deadlineShift,
        offset: deadlinesRow.offsetStages,
        payments: deadlinesRow.payments,
        paymentFlags: deadlinesRow.paymentFlags,
      })
    : [];

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset className="bg-background">
        <Toaster />

        {/* Header — breadcrumb · title · Discard / Save draft · stepper */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
          <div className={`${PAGE_FRAME} flex flex-col gap-4 py-4`}>
            <div className="flex items-start justify-between gap-4">
              <Link
                href="/countries"
                className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <ChevronLeft className="size-3.5" /> Countries
              </Link>
            </div>

            <h1 className="text-2xl">Onboard {country.name}</h1>
            <OnboardStepper current={1} code={country.code} review={review} />
          </div>
        </header>

        {/* Body */}
        <main className={`${PAGE_FRAME} flex-1 py-6`}>
          {phase === "loading" ? (
            <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
              <AgentWorking
                title={`Researching ${country.name}`}
                phases={RETURNS_PHASES}
                subtasks={RETURNS_SUBTASKS}
                onDone={() => setPhase("done")}
              />
            </div>
          ) : phase === "done" ? (
            <div className="rise grid place-items-center rounded-xl border border-border bg-card px-6 py-20 sm:px-8">
              <FinStatus
                variant="panel"
                state="done"
                size={96}
                title={`Brought back ${country.name}'s return types`}
                description={`Cross-checked ${returnTypeCount(code)} returns against ${RESEARCH_TRAIL.length} sources. Review and confirm below.`}
              />
            </div>
          ) : (
          <div className="flex flex-col gap-5">
            {!review && fromApprovals && <BackToApprovalsLink />}
            {review && <ViewOnlyBanner code={country.code} />}
            {review && (
              <StepReviewPanel
                code={country.code}
                step={2}
                stepLabel="Frequencies & Deadlines"
                country={country.name}
              />
            )}
            <ReadOnlyFieldset active={review} mode="explore" className="flex flex-col gap-5">
            {/* Section head + the search / attach / add-row toolbar on one line,
                so the toolbar aligns with the heading instead of sitting below it */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <FinStatus
                variant="result"
                state="done"
                title={
                  <>
                    I identified <span data-numeric>{returnTypeCount(code)}</span> return
                    types for you!
                  </>
                }
              />
              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <label htmlFor="return-search" className="sr-only">
                    Search return types
                  </label>
                  <Input
                    id="return-search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search return types"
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
                <Button
                  variant="outline"
                  className="shrink-0"
                  onClick={() => setAddOpen(true)}
                  data-edit
                >
                  <Plus /> Add row
                </Button>
              </div>
            </div>

            {/* Table */}
            {/* isolate: confine the sticky columns' z-index to this card's own
                stacking context, so the frozen left/right cells (and the rows'
                rise-animation transforms) can never paint over the page header /
                stepper when the table scrolls under it. */}
            <div className="isolate overflow-hidden rounded-lg border border-border bg-card">
              {/* Dashboard-style listing: clean 14px row rhythm, no hard row
                  dividers, white card with alternating gray rows. */}
              <StableHeight>
              <Table className="w-full min-w-[1640px] [&_td]:whitespace-nowrap [&_td]:px-4 [&_td]:py-3.5 [&_td]:align-middle [&_th]:px-4 [&_th]:py-3.5 [&_th]:align-bottom [&_th]:text-xs [&_tbody_tr]:border-0 [&_tbody_tr:nth-child(odd)]:bg-card [&_tbody_tr:nth-child(even)]:bg-background [&_tbody_tr_.rt-sticky-l]:bg-inherit [&_tbody_tr_.rt-actions]:bg-inherit">
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky left-0 z-20 w-12 min-w-12 !px-2 bg-card">
                      <Checkbox
                        checked={allSel ? true : someSel ? "indeterminate" : false}
                        onCheckedChange={toggleAll}
                        aria-label="Select all return types"
                      />
                    </TableHead>
                    <TableHead className="sticky left-12 z-20 w-[200px] bg-card border-r border-border">
                      Return type
                    </TableHead>
                    <TableHead className="w-[140px]">Filing frequency</TableHead>
                    <TableHead className="w-[180px]">Filing deadline</TableHead>
                    <TableHead className="w-[150px]">Start date</TableHead>
                    <TableHead className="w-[150px]">End date</TableHead>
                    <TableHead className="w-[150px] text-center">Deadline rule</TableHead>
                    <TableHead className="w-[160px] text-center">Non-working day</TableHead>
                    <TableHead className="w-[160px]">Sources</TableHead>
                    <TableHead className="w-[120px]">
                      <span className="inline-flex items-center gap-1.5">
                        Offset
                        <span className="rounded border border-border px-1 text-[10px] font-normal text-muted-foreground">
                          Manual
                        </span>
                      </span>
                    </TableHead>
                    <TableHead className="w-[140px]">
                      <ConfidenceFilterHeader
                        active={confLevels}
                        onChange={setConfLevels}
                        counts={confCounts}
                      />
                    </TableHead>
                    {/* actions — pinned to the right so edit / delete stay in view
                        while the rest of the columns scroll horizontally */}
                    <TableHead className="sticky right-0 z-20 w-[72px] !px-3 text-center bg-card border-l border-border">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={12} className="p-0">
                        {rows.length === 0 ? (
                          /* Genuine empty — nothing carried forward for this country,
                             not just a filter that matched none. */
                          <div className="px-6 py-14">
                            <EmptyState
                              fin="idle"
                              title="No return types yet"
                              description="Nothing is carried forward for this country. Add a return type to get started."
                              action={
                                <Button variant="outline" size="sm" onClick={() => setAddOpen(true)}>
                                  <Plus /> Add return type
                                </Button>
                              }
                            />
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                              <Search className="size-5" />
                            </span>
                            <p className="text-sm font-medium text-foreground">No return types match</p>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setQuery("");
                                setConfLevels(new Set());
                              }}
                            >
                              Clear filters
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ) : (
                    pageRows.map((r, i) => (
                      <Fragment key={r.id}>
                      <TableRow
                        data-state={sel.has(r.id) ? "selected" : undefined}
                        className={`rise${r.concern ? " !bg-attention-quiet/50 hover:!bg-attention-quiet/50" : ""}`}
                        style={{ "--index": i } as React.CSSProperties}
                      >
                        {/* row select — frozen to the left so the row identity
                            stays in view while the columns scroll */}
                        <TableCell className="rt-sticky-l sticky left-0 z-10 w-12 min-w-12 bg-card !px-2">
                          <Checkbox
                            checked={sel.has(r.id)}
                            onCheckedChange={() => toggleRow(r.id)}
                            aria-label={`Select ${r.ret} ${r.freq}`}
                          />
                        </TableCell>

                        {/* return type — frozen next to the checkbox so the name
                            stays in view when scrolling; carries the status tag
                            now that the Status column is gone */}
                        <TableCell className="rt-sticky-l sticky left-12 z-10 bg-card border-r border-border">
                          <div className="flex flex-col gap-1">
                            <span className="text-[15px] font-medium text-foreground">{r.ret}</span>
                            {r.local && <span className="text-sm text-muted-foreground">{r.local}</span>}
                            <StatusTag status={r.status} />
                            {r.attachments && r.attachments.length > 0 && (
                              <span
                                className="inline-flex w-fit items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[12px] text-muted-foreground"
                                title={r.attachments.join(", ")}
                              >
                                <Paperclip className="size-3" aria-hidden />
                                {r.attachments.length} file{r.attachments.length > 1 ? "s" : ""}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        {/* filing frequency — edited from the row's Edit button */}
                        <TableCell className="!px-2">
                          <div className="flex flex-col gap-0.5">
                            <span
                              className={
                                r.freq === "Not set" ? "text-muted-foreground" : "text-foreground"
                              }
                            >
                              {r.freq}
                            </span>
                            {r.freqNote && (
                              <span className="text-[13px] text-muted-foreground">{r.freqNote}</span>
                            )}
                          </div>
                        </TableCell>

                        {/* filing deadline — edited from the row's Edit button */}
                        <TableCell>
                          {r.deadline ? (
                            <DeadlineCell
                              deadline={r.deadline}
                              defaultIndex={r.defaultDeadline ?? 0}
                              deadlineNote={r.deadlineNote}
                              nextDue={r.nextDue}
                            />
                          ) : (
                            <span className="text-muted-foreground">Not set</span>
                          )}
                        </TableCell>

                        {/* start date — set inline; can't be after the end date */}
                        <TableCell className="!px-2">
                          <RowDatePicker
                            value={r.startDate}
                            onChange={(iso) => setRowDate(r.id, "startDate", iso)}
                            label={`Start date for ${r.ret} ${r.freq}`}
                            maxDate={parseISODate(r.endDate)}
                          />
                        </TableCell>

                        {/* end date — set inline; days before the start date are
                            disabled so the end can't precede the start */}
                        <TableCell className="!px-2">
                          <RowDatePicker
                            value={r.endDate}
                            onChange={(iso) => setRowDate(r.id, "endDate", iso)}
                            label={`End date for ${r.ret} ${r.freq}`}
                            minDate={parseISODate(r.startDate)}
                          />
                        </TableCell>

                        {/* deadline rule — the weekend rule set in the Edit dialog;
                            empty until the expert picks one */}
                        <TableCell className="text-center">
                          {r.weekendRule && WEEKEND_RULE_SHORT[r.weekendRule] ? (
                            <span className="text-sm text-foreground">
                              {WEEKEND_RULE_SHORT[r.weekendRule]}
                            </span>
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </TableCell>

                        {/* non-working day — what happens when the deadline lands on
                            one; set in the Edit dialog, empty until chosen */}
                        <TableCell className="text-center">
                          {r.deadlineShift && DEADLINE_SHIFT_SHORT[r.deadlineShift] ? (
                            <span className="text-sm text-foreground">
                              {DEADLINE_SHIFT_SHORT[r.deadlineShift]}
                            </span>
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </TableCell>

                        {/* sources — the labels and working links live in the evidence
                            drawer. A hand-added row has no source attached, so there is
                            nothing to view: show the empty placeholder instead. */}
                        <TableCell>
                          {r.sources.some((s) => s.label === "Added by hand") ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setOpenRow(r)}
                              className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-sm text-left text-sm font-medium text-primary underline-offset-4 outline-none underline focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                              <PanelRight className="size-3.5 shrink-0" aria-hidden />
                              View evidence
                            </button>
                          )}
                        </TableCell>

                        {/* offset — manual; collapsed to the total with a chevron
                            that reveals the per-stage breakdown. Edited from the
                            row's Edit button. */}
                        <TableCell>
                          <OffsetCell stages={r.offsetStages} />
                        </TableCell>

                        {/* confidence — how sure Fin is of this row's filled values */}
                        <TableCell>
                          {(() => {
                            const sc = rowConfidence(r);
                            return sc ? (
                              <ConfidenceBadge
                                level={sc.level}
                                reason={sc.reason}
                                onClick={() => setConfidenceRow(r)}
                              />
                            ) : (
                              <span className="text-sm text-muted-foreground">—</span>
                            );
                          })()}
                        </TableCell>

                        {/* per-row actions — pinned to the right so edit / delete
                            stay in view while the other columns scroll */}
                        <TableCell className="rt-actions sticky right-0 z-10 bg-card !px-3 border-l border-border">
                          <div className="flex items-center justify-center">
                            <RowActionsMenu
                              label={`${r.ret} ${r.freq}`}
                              name={r.ret}
                              onView={() => setDeadlinesRow(r)}
                              onEdit={() => setEditRowId(r.id)}
                              onDelete={(reason) => remove(r.id, reason)}
                            />
                          </div>
                        </TableCell>

                      </TableRow>
                      {r.concern && (
                        <TableRow className="!bg-attention-quiet/50 hover:!bg-attention-quiet/50">
                          <TableCell colSpan={12} className="pt-0 pb-4">
                            <div className="flex items-start gap-3 text-attention-foreground">
                              <Fin
                                state="needs-input"
                                size={32}
                                decorative
                                className="mt-0.5 shrink-0 text-attention-foreground"
                              />
                              <div className="flex min-w-0 flex-col gap-0.5">
                                <span className="text-[13px] font-semibold">
                                  Fin flagged this — needs your review
                                </span>
                                <span className="max-w-[90ch] text-[13px] leading-relaxed">
                                  {r.concern}
                                </span>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                      </Fragment>
                    ))
                  )}
                </TableBody>
              </Table>
              </StableHeight>
            </div>

            {/* Pagination — the shared pager; hidden while the list fits one page. */}
            {visible.length > PAGE_SIZE && (
              <div className="flex items-center justify-end">
                <Pager page={safePage} pageCount={pageCount} onPageChange={setPage} />
              </div>
            )}
          </ReadOnlyFieldset>
          </div>
          )}
        </main>

        {/* Footer */}
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
          {/* py-4 matches Step 1's bottom bar (and the sidebar's user footer),
              so every step's bottom bar sits on exactly the same line. */}
          <div className={`${PAGE_FRAME} flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between`}>
            <Button variant="ghost" asChild>
              {/* Back to Step 1 — carry the country so it opens as the read-only
                  snapshot (the expert has moved past Return Types). */}
              <Link href={`/countries/new?resume=${country.code}`}>
                <ChevronLeft /> Back
              </Link>
            </Button>
            <ReadOnlyFieldset active={review} className="flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                onClick={() => toast.success("Changes saved", { icon: doneIcon })}
              >
                Save changes
              </Button>
              <Button onClick={handleContinue}>
                Continue <ArrowRight />
              </Button>
              <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                  <AlertDialogHeader className="gap-3">
                    <div className="flex items-center gap-3">
                      <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
                      <AlertDialogTitle className="text-xl">
                        Send {country.name}&rsquo;s return types for approval?
                      </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-[15px] leading-relaxed">
                      Sends the {selectedCount} selected return type{selectedCount === 1 ? "" : "s"} to
                      your reviewer, then continues to Tax Form Retrieval.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="-mx-6 -mb-6 border-t-0 bg-transparent p-6">
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      asChild
                      onClick={() => {
                        // Carry ONLY the selected return types forward. Every type
                        // with no selected row goes into the overlay's `deselected`,
                        // which Steps 3–6 already drop (mergeFormsOverlay /
                        // applyOverlay) — so "1 selected" here means Step 3 shows
                        // that one, not the whole researched set.
                        const selectedTypes = new Set(
                          rows.filter((r) => sel.has(r.id)).map((r) => r.ret),
                        );
                        updateOverlay((o) => {
                          const next = new Set(
                            o.deselected.filter((n) => !selectedTypes.has(n)),
                          );
                          // Never carry nothing forward: an empty selection would
                          // de-select every return type and blank every later step
                          // with no row left to re-select. Treat "none selected" as
                          // "carry all" — clear this screen's types from deselected
                          // rather than adding them. A real subset still flows as-is.
                          if (selectedTypes.size > 0) {
                            rows.forEach((r) => {
                              if (!selectedTypes.has(r.ret)) next.add(r.ret);
                            });
                          } else {
                            rows.forEach((r) => next.delete(r.ret));
                          }
                          return { ...o, deselected: [...next] };
                        });
                        // Actually record the submission so it reaches the Tax
                        // Expert queue and the consultant's progress tracker — the
                        // pop-up promised it's sent, so it must really be sent.
                        submitForApproval({
                          id: `${country.code}:step2`,
                          code: country.code,
                          country: country.name,
                          step: 2,
                          stepLabel: "Frequencies & Deadlines",
                          submittedBy: EXPERT,
                          returnTypesCount: selectedCount,
                          summary: `${selectedCount} return type${selectedCount === 1 ? "" : "s"} for ${country.name}`,
                          viewHref: `/countries/${country.code}/returns?view`,
                          returnHref: `/countries/${country.code}/returns`,
                        });
                        toast.success("Sent for approval", {
                          description: `${selectedCount} return type${selectedCount === 1 ? "" : "s"} · ${country.name}`,
                          icon: doneIcon,
                        });
                      }}
                    >
                      <Link href={`/countries/${country.code}/forms`}>Confirm</Link>
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </ReadOnlyFieldset>
          </div>
        </footer>
      </SidebarInset>

      <AddRowDialog
        key={addOpen ? "add-open" : "add-closed"}
        open={addOpen}
        options={carriedForward(code, overlay)}
        takenCombos={takenCombos}
        onClose={() => setAddOpen(false)}
        onAdd={(data) => {
          addRow(data);
          setAddOpen(false);
        }}
      />
      <EditRowDialog
        key={editingRow?.id ?? "none-edit"}
        row={editingRow}
        otherZeroCount={otherZeroCount}
        takenFreqs={editTakenFreqs}
        onClose={() => setEditRowId(null)}
        onSave={(data) => {
          if (editingRow) saveRow(editingRow.id, data);
          setEditRowId(null);
        }}
      />

      {/* Source evidence — a wide right-side panel showing, per field, the source
         the agent read, exactly where it sits in the document, its exact wording
         with the key phrases highlighted, and a wider passage on demand. */}
      <Drawer direction="right" open={!!openRow} onOpenChange={(o) => !o && setOpenRow(null)}>
        <DrawerContent className="data-[vaul-drawer-direction=right]:sm:max-w-3xl">
          <DrawerHeader className="flex flex-row items-start justify-between gap-4 border-b border-border p-6 text-left sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Fin state="done" size={48} className="shrink-0 text-primary" decorative />
              <div className="flex min-w-0 flex-col gap-0.5">
                <DrawerTitle className="text-xl font-semibold text-foreground">
                  I found these sources
                </DrawerTitle>
                <p className="text-[13px] text-muted-foreground">
                  For <span className="font-medium text-foreground">{openRow?.ret}</span> — where
                  each sits in the document and the exact wording I used.
                </p>
              </div>
            </div>
            <DrawerClose asChild>
              <button
                type="button"
                aria-label="Close"
                className="shrink-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="size-5" aria-hidden />
              </button>
            </DrawerClose>
          </DrawerHeader>
          <div className="flex-1 overflow-auto">
            <div className="flex w-full flex-col gap-6 p-6 sm:p-8">
              {(openRow ? EVIDENCE[openRow.ret] ?? [] : []).map((ev) => (
                <EvidenceSection key={ev.field} ev={ev} />
              ))}
              {openRow && !(EVIDENCE[openRow.ret]?.length) && (
                <p className="text-sm text-muted-foreground">
                  No source evidence recorded yet.
                </p>
              )}
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      {/* All deadlines for a row — opened by the eye icon, read-only. */}
      <Drawer direction="right" open={!!deadlinesRow} onOpenChange={(o) => !o && setDeadlinesRow(null)}>
        <DrawerContent className="data-[vaul-drawer-direction=right]:sm:max-w-xl">
          <DrawerHeader className="flex flex-row items-start justify-between gap-4 border-b border-border p-6 text-left sm:px-8">
            <div className="flex min-w-0 flex-col gap-0.5">
              <DrawerTitle className="text-xl font-semibold text-foreground">
                {deadlinesRow?.ret} — deadlines
              </DrawerTitle>
              <p className="text-[13px] text-muted-foreground">
                {deadlinesRow?.freq && deadlinesRow.freq !== "Not set"
                  ? `${deadlinesRow.freq} · `
                  : ""}
                {drawerModels.length} filing deadline{drawerModels.length === 1 ? "" : "s"} on this return.
              </p>
            </div>
            <DrawerClose asChild>
              <button
                type="button"
                aria-label="Close"
                className="shrink-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="size-5" aria-hidden />
              </button>
            </DrawerClose>
          </DrawerHeader>
          <div className="flex-1 overflow-auto">
            <div className="flex w-full flex-col gap-4 p-6 sm:p-8">
              {drawerModels.map((m, i) => (
                <div key={i} className="overflow-hidden rounded-xl border border-border">
                  {/* header — deadline name + default marker, with the resolved EOP */}
                  <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-3">
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">Deadline {i + 1}</span>
                      {i === (deadlinesRow?.defaultDeadline ?? 0) && (
                        <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-medium text-foreground ring-1 ring-inset ring-border">
                          Default
                        </span>
                      )}
                    </span>
                    <span className="rounded-full bg-brand-quiet px-2.5 py-1 text-[13px] font-semibold text-primary" data-numeric>
                      {modelEop(m) ?? "No deadline set"}
                    </span>
                  </div>

                  {/* body — the rules, then the staged offset */}
                  <div className="flex flex-col gap-5 p-4">
                    <dl className="grid grid-cols-2 items-start gap-x-5 gap-y-4 text-[13px]">
                      <div className="flex flex-col gap-1">
                        <dt className="text-muted-foreground">Payment deadline</dt>
                        <dd className="font-medium text-foreground">
                          {m.paymentOn ? m.payment || "—" : "Not required"}
                        </dd>
                      </div>
                      {m.paymentOn && (
                        <>
                          <div className="flex flex-col gap-1">
                            <dt className="text-muted-foreground">Payment — workdays only</dt>
                            <dd className="font-medium text-foreground">
                              {WEEKEND_RULES.find((r) => r.value === m.paymentWeekendRule)?.label ?? "—"}
                            </dd>
                          </div>
                          <div className="flex flex-col gap-1">
                            <dt className="text-muted-foreground">If payment deadline is a non-working day</dt>
                            <dd className="font-medium text-foreground">
                              {DEADLINE_SHIFT_RULES.find((r) => r.value === m.paymentShift)?.label ?? "—"}
                            </dd>
                          </div>
                        </>
                      )}
                      <div className="flex flex-col gap-1">
                        <dt className="text-muted-foreground">Deadline — workdays only</dt>
                        <dd className="font-medium text-foreground">
                          {WEEKEND_RULES.find((r) => r.value === m.weekendRule)?.label ?? "—"}
                        </dd>
                      </div>
                      <div className="flex flex-col gap-1">
                        <dt className="text-muted-foreground">If deadline is a non-working day</dt>
                        <dd className="font-medium text-foreground">
                          {DEADLINE_SHIFT_RULES.find((r) => r.value === m.deadlineShift)?.label ?? "—"}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex flex-col gap-2">
                      <span className="text-[13px] text-muted-foreground">Offset (days per stage)</span>
                      <div className="grid grid-cols-5 gap-2">
                        {OFFSET_STAGES.map((s) => (
                          <div
                            key={s.key}
                            className="flex flex-col items-center gap-0.5 rounded-lg border border-border py-2"
                          >
                            <span className="text-[11px] text-muted-foreground">{s.label}</span>
                            <span className="text-sm font-semibold text-foreground" data-numeric>
                              {Number(m.offset[s.key] || 0)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {deadlinesRow && drawerModels.length === 0 && (
                <p className="text-sm text-muted-foreground">No deadlines added yet.</p>
              )}
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      {/* How Fin scored a row — opened by clicking its confidence pill. Shows the
          level and Fin's "why", then the concrete signals it read, so the score is
          never a bare colour. */}
      <Drawer direction="right" open={!!confidenceRow} onOpenChange={(o) => !o && setConfidenceRow(null)}>
        <DrawerContent className="data-[vaul-drawer-direction=right]:sm:max-w-lg">
          <DrawerHeader className="flex flex-row items-start justify-between gap-4 border-b border-border p-6 text-left sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Fin state="done" size={48} className="shrink-0 text-primary" decorative />
              <div className="flex min-w-0 flex-col gap-0.5">
                <DrawerTitle className="text-xl font-semibold text-foreground">
                  How I scored this
                </DrawerTitle>
                <p className="text-[13px] text-muted-foreground">
                  For <span className="font-medium text-foreground">{confidenceRow?.ret}</span>
                  {confidenceRow?.freq && confidenceRow.freq !== "Not set" ? ` · ${confidenceRow.freq}` : ""} — the
                  signals behind its confidence.
                </p>
              </div>
            </div>
            <DrawerClose asChild>
              <button
                type="button"
                aria-label="Close"
                className="shrink-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <X className="size-5" aria-hidden />
              </button>
            </DrawerClose>
          </DrawerHeader>
          <div className="flex-1 overflow-auto">
            {confidenceRow &&
              (() => {
                const sc = rowConfidence(confidenceRow);
                if (!sc) return null;
                const signals = confidenceSignals(confidenceRow);
                return (
                  <div className="flex w-full flex-col gap-6 p-6 sm:p-8">
                    {/* the level and Fin's reason */}
                    <div className="flex flex-col gap-3 rounded-xl border border-border p-4">
                      <div className="flex items-center gap-2">
                        <ConfidenceBadge level={sc.level} />
                        <span className="text-sm font-medium text-foreground">confidence</span>
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">{sc.reason}</p>
                    </div>

                    {/* the concrete signals that set it */}
                    <div className="flex flex-col gap-3">
                      <h3 className="text-sm font-semibold text-foreground">What this is based on</h3>
                      <dl className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border">
                        {signals.map((s) => (
                          <div key={s.label} className="flex items-start gap-3 p-4">
                            <span
                              className={`mt-1.5 size-2 shrink-0 rounded-full ${
                                s.state === "good"
                                  ? "bg-settled"
                                  : s.state === "partial"
                                    ? "bg-attention"
                                    : "bg-muted-foreground"
                              }`}
                              aria-hidden
                            />
                            <div className="flex min-w-0 flex-col gap-0.5">
                              <dt className="text-[13px] text-muted-foreground">{s.label}</dt>
                              <dd className="text-sm text-foreground" data-numeric>
                                {s.detail}
                              </dd>
                            </div>
                          </div>
                        ))}
                      </dl>
                    </div>

                    {/* how the three levels are set — a short, honest legend */}
                    <div className="flex flex-col gap-3">
                      <h3 className="text-sm font-semibold text-foreground">How I set the level</h3>
                      <ul className="flex flex-col gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
                        <li className="flex items-start gap-2.5">
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-settled" aria-hidden />
                          <span>
                            <span className="font-medium text-foreground">High</span> — cross-checked
                            against an official source, with the schedule and deadline both set.
                          </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-attention" aria-hidden />
                          <span>
                            <span className="font-medium text-foreground">Medium</span> — only part is
                            filled, or it rests on commentary rather than an official source.
                          </span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-risk" aria-hidden />
                          <span>
                            <span className="font-medium text-foreground">Low</span> — I flagged it, or it
                            rests on secondary commentary I couldn&apos;t confirm.
                          </span>
                        </li>
                      </ul>
                    </div>

                    {/* a way through to the underlying sources */}
                    {(EVIDENCE[confidenceRow.ret]?.length ?? 0) > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-fit gap-1.5"
                        onClick={() => {
                          const r = confidenceRow;
                          setConfidenceRow(null);
                          setOpenRow(r);
                        }}
                      >
                        View the sources I used
                        <ChevronRight className="size-4" aria-hidden />
                      </Button>
                    )}
                  </div>
                );
              })()}
          </div>
        </DrawerContent>
      </Drawer>
    </SidebarProvider>
  );
}

/* Wrap each key phrase in a purple highlight, so the parts of the quote that
   actually drive the decision stand out from the surrounding wording. */
function highlightQuote(text: string, phrases?: string[]) {
  if (!phrases?.length) return text;
  const escaped = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "gi");
  return text.split(re).map((part, i) =>
    phrases.some((p) => p.toLowerCase() === part.toLowerCase()) ? (
      <mark key={i} className="rounded bg-brand-quiet px-1 font-semibold text-primary">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

/* ── Evidence section — one field's source, exact wording, and context ───────── */
function EvidenceSection({ ev }: { ev: Evidence }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-6">
      <h3 className="text-sm font-semibold text-primary">{ev.field}</h3>
      {ev.source.url ? (
        <a
          href={ev.source.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-fit items-center gap-2 rounded-sm text-lg font-semibold text-primary underline underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <SourceIcon kind={ev.source.kind} />
          {ev.source.label}
          <ArrowUpRight className="size-5 shrink-0" aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : (
        <span className="inline-flex w-fit items-center gap-2 text-lg font-semibold text-foreground">
          <SourceIcon kind={ev.source.kind} />
          {ev.source.label}
        </span>
      )}
      <p className="text-[13px] text-muted-foreground">
        {ev.source.authority}
        {ev.source.cite ? ` · ${ev.source.cite}` : ""}
      </p>

      {/* Source passage — one block. Collapsed shows the key quote (~2 lines)
          with its phrases highlighted; the chevron expands it in place to the
          full surrounding paragraph, highlights kept throughout. The exact
          location it was pulled from (page · paragraph · lines) sits inside this
          same card as a citation reference. */}
      <div className="mt-1 rounded-lg bg-muted/50 p-4 ring-1 ring-inset ring-border/60">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Source quote
          </p>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? "Show less" : "Show full passage"}
            className="-mr-1 shrink-0 rounded-sm p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ChevronDown
              className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`}
              aria-hidden
            />
          </button>
        </div>
        <p
          className={`mt-2 text-[15px] font-medium leading-relaxed text-foreground ${
            expanded ? "" : "line-clamp-2"
          }`}
        >
          {highlightQuote(expanded ? ev.context : ev.quote, ev.highlights)}
        </p>
        {ev.source.locator && (
          <p className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-md bg-background px-2 py-1 text-[12px] font-medium text-muted-foreground ring-1 ring-inset ring-border/60">
            <FileText className="size-3.5 shrink-0" aria-hidden />
            {ev.source.locator}
          </p>
        )}
      </div>
    </section>
  );
}

/* Bulk delete from the toolbar — removing researched return types is an audit
   event, so Fin asks for one shared reason before the selected rows go. */
/* Per-row delete — an icon trigger in the row's actions column that asks for a
   removal reason before dropping that one return type. */
/* Per-row actions, collapsed behind a three-dots menu so the pinned Actions
   column stays narrow. The menu lists the same three actions with labels —
   View all deadlines, Edit, Delete — and Delete opens the reason dialog. */
function RowActionsMenu({
  label,
  name,
  onView,
  onEdit,
  onDelete,
}: {
  /** "{return} {frequency}" — for the trigger's accessible name. */
  label: string;
  /** The return type's name — shown in the delete confirmation. */
  name: string;
  onView: () => void;
  onEdit: () => void;
  onDelete: (reason: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const valid = reason.trim().length > 0;
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground hover:text-foreground"
            aria-label={`Actions for ${label}`}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onSelect={onView}>
            <Eye className="size-4" /> View all deadlines
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onEdit}>
            <Pencil className="size-4" /> Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setOpen(true)}>
            <Trash2 className="size-4" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setReason("");
        }}
      >
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
            <AlertDialogTitle className="text-xl">Remove {name}?</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-[15px] leading-relaxed">
            Fin records why a return type was removed, so a reviewer can see it in the
            audit trail.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor="delete-reason" className="text-[15px]">
            Reason for removal
          </FieldLabel>
          <Textarea
            id="delete-reason"
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Not applicable here — already covered by the periodic VAT return."
            className="text-[15px]"
            autoFocus
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => setReason("")}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={!valid}
            onClick={() => {
              onDelete(reason.trim());
              setReason("");
            }}
          >
            Remove return type
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}

/* The filing-deadline column shows just the (default) deadline value and the
   next-due date. The full per-deadline detail lives in the eye-icon drawer, so
   the column stays a plain read — no inline expander. */
function DeadlineCell({
  deadline,
  defaultIndex = 0,
  nextDue,
}: {
  deadline: string;
  /** Which of the "·"-joined deadlines is the default — the one this column shows. */
  defaultIndex?: number;
  /** Carried on the row and shown in the deadlines drawer; the column no longer
   *  expands it inline, so it isn't read here. */
  deadlineNote?: string;
  nextDue?: string | null;
}) {
  // A return can carry more than one deadline (joined by " · "); the column shows
  // only the default one. The rest live in the eye-icon drawer.
  const parts = deadline.split("·").map((p) => p.trim()).filter(Boolean);
  return (
    <div className="flex flex-col gap-0.5">
      <span className="whitespace-nowrap text-foreground" data-numeric>
        {parts[defaultIndex] ?? parts[0] ?? deadline}
      </span>
      {nextDue && (
        <span className="mt-0.5 whitespace-nowrap text-[13px] font-medium text-foreground">
          Next due <span data-numeric>{nextDue}</span>
        </span>
      )}
    </div>
  );
}

function StatusTag({ status }: { status: RowStatus }) {
  if (status === "confirmed")
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-settled-foreground">
        <Check className="size-4" aria-hidden /> Confirmed
      </span>
    );
  if (status === "requires-review")
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-attention-foreground">
        <span className="size-2 rounded-full bg-attention" aria-hidden /> Requires review
      </span>
    );
  // Cross-checked needs no label — the Confirm button already conveys it.
  return null;
}

/* How weekends count when a deadline is reckoned in working days only — mirrors
   the backend enum (INCLUDE_WEEK_ENDS = 0, EXCLUDE_WEEK_ENDS = 1,
   SATURDAY_WORKING_DAY_EXCEPT_DEADLINE = 2). */
const WEEKEND_RULES = [
  { value: "include", label: "Include weekends" },
  { value: "exclude", label: "Exclude weekends" },
  { value: "saturday", label: "Saturday is a working day (except the deadline)" },
] as const;

/* Compact label for the Deadline-rule column — the same options, shortened so
   the list stays readable. Empty by default; fills once the expert picks a rule
   in the Edit-row dialog. */
const WEEKEND_RULE_SHORT: Record<string, string> = {
  include: "Include weekends",
  exclude: "Exclude weekends",
  saturday: "Sat is a working day",
};

/* What to do when the deadline itself lands on a non-working day — mirrors the
   backend enum (NEXT_BUSINESS_DAY = 1, PREVIOUS_BUSINESS_DAY = 2,
   NO_CHANGE = 3). */
const DEADLINE_SHIFT_RULES = [
  { value: "next", label: "Move to next business day" },
  { value: "previous", label: "Move to previous business day" },
  { value: "none", label: "No change" },
] as const;

/* Compact label for the Non-working-day column. */
const DEADLINE_SHIFT_SHORT: Record<string, string> = {
  next: "Next business day",
  previous: "Prev. business day",
  none: "No change",
};

/* Offset cell — collapsed to the total "N days" with a chevron; clicking it
   reveals the per-stage breakdown (Data due · Prepare · Review · Approve ·
   Submit), the same values the Edit dialog holds. */
function OffsetCell({ stages }: { stages: OffsetStages }) {
  const [open, setOpen] = useState(false);
  const total = offsetTotal(stages);
  if (total === 0) {
    return <span className="whitespace-nowrap text-sm text-muted-foreground">No offset</span>;
  }
  return (
    <div className="flex flex-col gap-0.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Hide offset detail" : "Show offset detail"}
        className="group -mx-1 inline-flex w-fit items-center gap-1 rounded-md px-1 py-0.5 text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <span className="whitespace-nowrap text-sm" data-numeric>
          {total} days
        </span>
        <ChevronRight
          className={`size-4 shrink-0 text-muted-foreground transition-transform group-hover:text-primary ${open ? "rotate-90" : ""}`}
          aria-hidden
        />
      </button>
      {open && (
        <div className="mt-0.5 flex flex-col gap-0.5">
          {OFFSET_STAGES.map((s) => (
            <span
              key={s.key}
              className="flex items-center justify-between gap-3 whitespace-nowrap text-[13px]"
            >
              <span className="text-muted-foreground">{s.label}</span>
              <span className="text-foreground" data-numeric>
                {stages[s.key]}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Start / end date (inline calendar pickers in the table) ─────────────────── */
function parseISODate(iso?: string): Date | undefined {
  if (!iso) return undefined;
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  return new Date(y, m - 1, d);
}
function toISODate(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}
function fmtDate(iso?: string): string {
  const d = parseISODate(iso);
  return d
    ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";
}

/* A per-row date cell: shows the picked date (or a placeholder) and opens a
   calendar popover to set or change it. Empty by default. */
function RowDatePicker({
  value,
  onChange,
  label,
  minDate,
  maxDate,
}: {
  value?: string;
  onChange: (iso: string | undefined) => void;
  label: string;
  /** Earliest selectable day — days before it are disabled (e.g. end ≥ start). */
  minDate?: Date;
  /** Latest selectable day — days after it are disabled (e.g. start ≤ end). */
  maxDate?: Date;
}) {
  const [open, setOpen] = useState(false);
  // Only constrain the ends that actually have a bound set.
  const disabled = [
    ...(minDate ? [{ before: minDate }] : []),
    ...(maxDate ? [{ after: maxDate }] : []),
  ];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={label}
          className={`h-8 w-full justify-start gap-1.5 px-2 font-normal ${
            value ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          <CalendarDays className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{value ? fmtDate(value) : "Set date"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={parseISODate(value)}
          onSelect={(d) => {
            onChange(d ? toISODate(d) : undefined);
            setOpen(false);
          }}
          disabled={disabled.length ? disabled : undefined}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}

/* A return can carry more than one deadline (e.g. a payment offset and a filing
   offset), so the stored value is one or more EOP expressions joined by " · ".
   These two helpers build and read that list without disturbing the single-value
   format — a lone deadline round-trips exactly as before. */
const EOP_SEP = " · ";

// A return can carry at most this many EOP deadlines.
const MAX_EOP = 7;

type EopEntry = { months: string; days: string; before: boolean };

function formatEopList(entries: EopEntry[]): string {
  return entries
    .filter((e) => e.months.trim() !== "" || e.days.trim() !== "")
    .map((e) => formatEopOffset(Number(e.months || "0"), Number(e.days || "0"), e.before))
    .join(EOP_SEP);
}

function parseEopList(value: string): EopEntry[] {
  const parts = value
    .split("·")
    .map((p) => p.trim())
    .filter(Boolean);
  const entries = parts.map(parseEopOffset).filter((e) => e.months !== "" || e.days !== "");
  // Always edit from at least one (blank) row so there's a field to type into.
  return entries.length > 0 ? entries : [{ months: "", days: "", before: false }];
}

/* A deadline model — one card's worth of fields. Each deadline a return carries
   is its own self-contained model: the EOP offset, the two working-day rules and
   the staged offset. Frequency is shared by the whole row, so it lives on the
   dialog, not here. A return can hold several deadlines. */
type DeadlineModel = {
  months: string;
  days: string;
  before: boolean;
  weekendRule: string;
  deadlineShift: string;
  offset: Record<keyof OffsetStages, string>;
  /** The filing deadline picked from Settings → Deadline models (its name, e.g.
   *  "EOP + 10 Days"). months / days / before are read back out of it. */
  filing: string;
  /** Does this deadline need a payment before submission? When on, `payment` is a
   *  name picked from Settings → Payment deadlines. */
  paymentOn: boolean;
  payment: string;
  /** The payment deadline's own working-day settings (same two choices as the
   *  filing deadline, set separately — a payment can move the other way). */
  paymentWeekendRule: string;
  paymentShift: string;
};

const EMPTY_OFFSET: Record<keyof OffsetStages, string> = {
  dataDue: "",
  prepare: "",
  review: "",
  approve: "",
  submit: "",
};
const emptyModel = (): DeadlineModel => ({
  months: "",
  days: "",
  before: false,
  weekendRule: "",
  deadlineShift: "",
  offset: { ...EMPTY_OFFSET },
  filing: "",
  paymentOn: false,
  payment: "",
  paymentWeekendRule: "",
  paymentShift: "",
});

/* Seed one model per EOP entry parsed from a stored deadline string, each
   sharing the row's working-day rules and offset. */
function seedModels(opts: {
  deadline?: string | null;
  weekendRule?: string;
  deadlineShift?: string;
  offset?: OffsetStages;
  /** One payment deadline per deadline (same order), "" = none. */
  payments?: string[];
  paymentFlags?: PaymentFlags[];
}): DeadlineModel[] {
  const off = opts.offset;
  const offStr = off
    ? {
        dataDue: off.dataDue ? String(off.dataDue) : "",
        prepare: off.prepare ? String(off.prepare) : "",
        review: off.review ? String(off.review) : "",
        approve: off.approve ? String(off.approve) : "",
        submit: off.submit ? String(off.submit) : "",
      }
    : { ...EMPTY_OFFSET };
  // One model per stored deadline name — kept verbatim, so a name that isn't a
  // plain months/days offset ("EOP + 15 Working Days") still seeds its card.
  const names = (opts.deadline ?? "").split("·").map((p) => p.trim()).filter(Boolean);
  return names.map((filing, i) => {
    const e = parseEopOffset(filing);
    const payment = opts.payments?.[i] ?? "";
    const pf = opts.paymentFlags?.[i];
    return {
      months: e.months,
      days: e.days,
      before: e.before,
      weekendRule: opts.weekendRule ?? "",
      deadlineShift: opts.deadlineShift ?? "",
      offset: { ...offStr },
      filing,
      paymentOn: payment !== "",
      payment,
      paymentWeekendRule: pf?.weekendRule ?? "",
      paymentShift: pf?.shift ?? "",
    };
  });
}

/* Days the deadline window spans — a month counts as 30, matching the live cap
   inside DeadlineModelCard. */
const windowDaysOf = (m: DeadlineModel) =>
  Number(m.months || 0) * 30 + Number(m.days || 0);

/* Does the picked deadline carry a months/days window? A name such as
   "EOP + 15 Working Days" doesn't, so the offset has no window to fit inside. */
const hasWindow = (m: DeadlineModel) => m.months.trim() !== "" || m.days.trim() !== "";

/* Total staged offset days (the model stores each stage as a string). */
const modelOffsetTotal = (m: DeadlineModel) =>
  OFFSET_STAGES.reduce((acc, s) => acc + Number(m.offset[s.key] || 0), 0);

/* The staged offsets live inside the deadline window, so their total can never
   exceed it. Checked on save as well as on input — otherwise filling the stages
   against a wide window (e.g. 7 Months) and then shrinking the window back to 0
   would leave an over-window offset that still saved. */
const offsetFitsWindow = (m: DeadlineModel) =>
  !hasWindow(m) || modelOffsetTotal(m) <= windowDaysOf(m);

/* Is a model filled enough to save — a deadline, both working-day rules, and a
   staged offset that fits inside the deadline window.
   Frequency is checked once, at the dialog level, since the row shares it. */
const modelComplete = (m: DeadlineModel) =>
  Boolean(m.filing && m.weekendRule && m.deadlineShift) &&
  (!m.paymentOn || (m.payment !== "" && m.paymentWeekendRule !== "" && m.paymentShift !== "")) &&
  offsetFitsWindow(m);

/* The deadline a model resolves to, e.g. "EOP + 10 Days" (or null when empty). */
const modelEop = (m: DeadlineModel) => m.filing || null;

/* The payment deadline + its two working-day settings, per deadline that has an
   EOP — the shape a row stores. */
const paymentsOf = (models: DeadlineModel[]) =>
  models.filter((m) => modelEop(m)).map((m) => (m.paymentOn ? m.payment : ""));
const paymentFlagsOf = (models: DeadlineModel[]): PaymentFlags[] =>
  models
    .filter((m) => modelEop(m))
    .map((m) =>
      m.paymentOn
        ? { weekendRule: m.paymentWeekendRule, shift: m.paymentShift }
        : { weekendRule: "", shift: "" },
    );

/* A one-line summary for a collapsed card. */
function modelSummary(m: DeadlineModel): string {
  return modelEop(m) ?? "No deadline set";
}

/* One collapsible card holding every field for a single deadline model:
   frequency, the filing deadline (EOP offset), the two working-day rules and
   the staged offset. The chevron collapses it to its summary line. */
function DeadlineModelCard({
  idBase,
  index,
  model,
  onChange,
  open,
  onToggle,
  onDelete,
  isDefault,
  onSetDefault,
  manualOffset = false,
}: {
  idBase: string;
  index: number;
  model: DeadlineModel;
  onChange: (next: DeadlineModel) => void;
  open: boolean;
  onToggle: () => void;
  /** Only passed for a deadline added in this session and not yet saved — a saved
   *  deadline can't be deleted, so it gets no handler and no trash button. */
  onDelete?: () => void;
  /** Is this the card the default deadline — it shows the "Default" marker; every
   *  other card shows a "Set as default" button that moves the default here. */
  isDefault: boolean;
  onSetDefault: () => void;
  manualOffset?: boolean;
}) {
  // Months are uncapped; days take a max.
  const clamp = (raw: string, max?: number) => {
    const s = raw.replace(/[^0-9]/g, "");
    if (s === "") return "";
    const n = parseInt(s, 10);
    return String(max === undefined ? n : Math.min(n, max));
  };
  const set = (patch: Partial<DeadlineModel>) => onChange({ ...model, ...patch });
  // The deadline window in days — a month counts as 30. The staged offset days
  // must fit inside it (EOP + 10 Days → the stages can't total more than 10).
  const windowDays = Number(model.months || 0) * 30 + Number(model.days || 0);
  const setOff = (key: keyof OffsetStages, val: string) => {
    let v = val.replace(/[^0-9]/g, "");
    if (windowDays > 0 && v !== "") {
      const others = OFFSET_STAGES.reduce(
        (acc, s) => acc + (s.key === key ? 0 : Number(model.offset[s.key] || 0)),
        0,
      );
      const max = Math.max(0, windowDays - others);
      // The stages still can't total more than the deadline window, but don't
      // silently rewrite what was typed — cap it and say why, so the number
      // jumping back isn't a mystery.
      if (Number(v) > max) {
        v = String(max);
        const label = OFFSET_STAGES.find((s) => s.key === key)?.label ?? "This stage";
        const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
        toast.error(`${label} can't go past ${days(max)}`, {
          id: `offset-cap-${idBase}-${key}`,
          description: `The stages share the ${windowDays}-day deadline window${eopPreview ? ` (${eopPreview})` : ""}. The other stages already use ${days(others)}, so ${days(max)} ${max === 1 ? "is" : "are"} left here — lower another stage to add more.`,
        });
      }
    }
    onChange({ ...model, offset: { ...model.offset, [key]: v } });
  };
  const eopPreview = modelEop(model);
  // The deadline models and payment deadlines an admin keeps in Settings.
  const { deadlines, paymentDeadlines } = useCatalogues();
  // A stored deadline that isn't in the Settings list still shows, flagged below.
  const filingOptions = deadlines.some((d) => d.name === model.filing) || !model.filing
    ? deadlines.map((d) => d.name)
    : [model.filing, ...deadlines.map((d) => d.name)];
  const filingInList = !model.filing || deadlines.some((d) => d.name === model.filing);
  const pickFiling = (name: string) => {
    const e = parseEopOffset(name);
    set({ filing: name, months: e.months, days: e.days, before: e.before });
  };
  // Standing check (not just on input): if the window was later shrunk below the
  // staged offsets, the stages no longer fit. Shown inline and blocks save.
  const hasDeadline = hasWindow(model);
  const offsetSum = modelOffsetTotal(model);
  const offsetOverWindow = hasDeadline && offsetSum > windowDays;

  return (
    <div className="rounded-lg border border-border">
      {/* card header — chevron collapses the card. The right side carries the
          default control: the current default shows a "Default" marker, every
          other card a "Set as default" button that moves the default here. A
          not-yet-saved deadline also carries a trash button on the right. */}
      <div className="flex w-full items-center gap-2 px-4 py-3">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none"
        >
          <ChevronDown
            className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`}
            aria-hidden
          />
          <span className="shrink-0 text-sm font-medium text-foreground">Deadline {index + 1}</span>
          {!open && (
            <span className="truncate text-[13px] text-muted-foreground">{modelSummary(model)}</span>
          )}
        </button>
        {isDefault ? (
          <span className="shrink-0 rounded-full bg-brand-quiet px-2.5 py-0.5 text-[11px] font-medium text-primary">
            Default
          </span>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSetDefault}
            className="shrink-0"
          >
            Set as default
          </Button>
        )}
        {onDelete && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onDelete}
            aria-label={`Delete deadline ${index + 1}`}
            className="shrink-0 text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>

      {open && (
      <div className="grid grid-cols-1 items-stretch gap-x-5 gap-y-7 border-t border-border p-4 sm:grid-cols-2">
          <div className="flex flex-col gap-7">
            {/* deadline — workdays only */}
            <Field>
              <FieldLabel htmlFor={`${idBase}-weekend`} className="text-sm">
                Deadline — workdays only <span className="align-middle text-lg leading-none text-attention-foreground">*</span>
              </FieldLabel>
              <Select value={model.weekendRule} onValueChange={(v) => set({ weekendRule: v })}>
                <SelectTrigger id={`${idBase}-weekend`} className="w-full text-sm">
                  <SelectValue placeholder="Select a rule" />
                </SelectTrigger>
                <SelectContent>
                  {WEEKEND_RULES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {/* deadline on a non-working day */}
            <Field>
              <FieldLabel htmlFor={`${idBase}-shift`} className="text-sm">
                If deadline is a non-working day <span className="align-middle text-lg leading-none text-attention-foreground">*</span>
              </FieldLabel>
              <Select value={model.deadlineShift} onValueChange={(v) => set({ deadlineShift: v })}>
                <SelectTrigger id={`${idBase}-shift`} className="w-full text-sm">
                  <SelectValue placeholder="Select a rule" />
                </SelectTrigger>
                <SelectContent>
                  {DEADLINE_SHIFT_RULES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {/* offset — the staged days before submission is due; now under the working-day rules on the left. */}
            <Field>
              <FieldLabel className="flex items-center gap-2 text-sm">
                Offset
                {manualOffset && (
                  <span className="rounded border border-border px-1 text-[10px] font-normal text-muted-foreground">
                    Manual
                  </span>
                )}
                <span className="text-[13px] font-normal text-muted-foreground">(days per stage)</span>
              </FieldLabel>
              {/* Span the full column so the row lines up with the filing deadline above. */}
              <div className="grid grid-cols-5 gap-3">
                {OFFSET_STAGES.map((s) => (
                  <div key={s.key} className="flex flex-col gap-1">
                    <label htmlFor={`${idBase}-off-${s.key}`} className="text-[13px] text-muted-foreground">
                      {s.label}
                    </label>
                    <Input
                      id={`${idBase}-off-${s.key}`}
                      inputMode="numeric"
                      value={model.offset[s.key]}
                      placeholder="0"
                      onChange={(e) => setOff(s.key, e.target.value)}
                      aria-invalid={offsetOverWindow || undefined}
                      className="h-8 w-full text-center text-sm"
                    />
                  </div>
                ))}
              </div>
              {offsetOverWindow && (
                <p className="mt-2 flex items-start gap-1.5 text-[13px] text-risk-foreground">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span>
                    The stages total {offsetSum} {offsetSum === 1 ? "day" : "days"}, but
                    the deadline window is only {windowDays} {windowDays === 1 ? "day" : "days"}
                    {eopPreview ? ` (${eopPreview})` : ""}. Lower a stage so the offset fits.
                  </span>
                </p>
              )}
            </Field>
          </div>

          <div className="flex flex-col gap-7">
            {/* filing deadline — picked from the deadline models an admin keeps in
                Settings; the offset below reads its window from the pick. */}
            <Field>
              <FieldLabel htmlFor={`${idBase}-filing`} className="text-sm">
                Filing deadline <span className="align-middle text-lg leading-none text-attention-foreground">*</span>
              </FieldLabel>
              <Select value={model.filing} onValueChange={pickFiling}>
                <SelectTrigger id={`${idBase}-filing`} className="w-full text-sm">
                  <SelectValue placeholder="Select a deadline" />
                </SelectTrigger>
                <SelectContent>
                  {filingOptions.map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {model.filing && !filingInList ? (
                <p className="text-[13px] text-attention-foreground">
                  This deadline isn&rsquo;t in Settings → Deadline models. Pick one from the list, or ask an
                  admin to add it.
                </p>
              ) : null}
              {!model.filing ? (
                <p className="text-[13px] text-destructive">
                  {deadlines.length === 0
                    ? "No deadline models yet — an admin adds them in Settings."
                    : "Select a filing deadline."}
                </p>
              ) : null}
            </Field>

            {/* payment deadline — only when the return must be paid before it is
                submitted; picked from the payment deadlines an admin keeps in
                Settings. */}
            <Field>
              <div className="flex items-center justify-between gap-3">
                <FieldLabel htmlFor={`${idBase}-pay-on`} className="text-sm">
                  Payment required before submission
                </FieldLabel>
                <Switch
                  id={`${idBase}-pay-on`}
                  checked={model.paymentOn}
                  onCheckedChange={(v) => set({ paymentOn: v, payment: v ? model.payment : "" })}
                />
              </div>
              {model.paymentOn ? (
                <>
                  <Select value={model.payment} onValueChange={(v) => set({ payment: v })}>
                    <SelectTrigger
                      id={`${idBase}-payment`}
                      className="w-full text-sm"
                      aria-label="Payment deadline"
                    >
                      <SelectValue placeholder="Select a payment deadline" />
                    </SelectTrigger>
                    <SelectContent>
                      {(paymentDeadlines.some((d) => d.name === model.payment) || !model.payment
                        ? paymentDeadlines.map((d) => d.name)
                        : [model.payment, ...paymentDeadlines.map((d) => d.name)]
                      ).map((n) => (
                        <SelectItem key={n} value={n}>
                          {n}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {paymentDeadlines.length === 0 ? (
                    <p className="text-[13px] text-muted-foreground">
                      No payment deadlines yet — an admin adds them in Settings.
                    </p>
                  ) : !model.payment ? (
                    <p className="text-[13px] text-destructive">Select a payment deadline.</p>
                  ) : null}

                  {/* the payment deadline's own working-day settings — set apart
                      from the filing deadline's, since a payment can move the
                      other way when it lands on a non-working day. */}
                  <div className="mt-2 flex flex-col gap-5">
                    <div className="flex flex-col gap-2">
                      <label htmlFor={`${idBase}-pay-weekend`} className="text-sm font-medium text-foreground">
                        Payment — workdays only{" "}
                        <span className="align-middle text-lg leading-none text-attention-foreground">*</span>
                      </label>
                      <Select
                        value={model.paymentWeekendRule}
                        onValueChange={(v) => set({ paymentWeekendRule: v })}
                      >
                        <SelectTrigger id={`${idBase}-pay-weekend`} className="w-full text-sm">
                          <SelectValue placeholder="Select a rule" />
                        </SelectTrigger>
                        <SelectContent>
                          {WEEKEND_RULES.map((r) => (
                            <SelectItem key={r.value} value={r.value}>
                              {r.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-2">
                      <label htmlFor={`${idBase}-pay-shift`} className="text-sm font-medium text-foreground">
                        If payment deadline is a non-working day{" "}
                        <span className="align-middle text-lg leading-none text-attention-foreground">*</span>
                      </label>
                      <Select
                        value={model.paymentShift}
                        onValueChange={(v) => set({ paymentShift: v })}
                      >
                        <SelectTrigger id={`${idBase}-pay-shift`} className="w-full text-sm">
                          <SelectValue placeholder="Select a rule" />
                        </SelectTrigger>
                        <SelectContent>
                          {DEADLINE_SHIFT_RULES.map((r) => (
                            <SelectItem key={r.value} value={r.value}>
                              {r.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </>
              ) : null}
            </Field>

          </div>
        </div>
      )}
    </div>
  );
}

/* Render the deadline cards as a single-open accordion: opening one card (or
   adding a new one) collapses whichever was open before, so only one deadline's
   data is shown at a time. */
function DeadlineModelCards({
  idBase,
  models,
  onModelsChange,
  lockedCount = 0,
  manualOffset = false,
  defaultIndex: defaultIndexProp,
  onDefaultIndexChange,
}: {
  idBase: string;
  models: DeadlineModel[];
  onModelsChange: (next: DeadlineModel[]) => void;
  /** How many leading cards are already saved and so can't be deleted. Cards from
   *  this index on were added in this session and carry a trash button. */
  lockedCount?: number;
  manualOffset?: boolean;
  /** Which deadline is the default (0-based). Pass both to control it (so the
   *  choice can be saved); omit them and the component tracks it internally.
   *  There's always exactly one default — the first until the user moves it. */
  defaultIndex?: number;
  onDefaultIndexChange?: (next: number) => void;
}) {
  // Only one card is open at a time; start with the first expanded.
  const [openIndex, setOpenIndex] = useState<number | null>(models.length ? 0 : null);
  // Which deadline is the default. Research hands over the first; the user moves it
  // by clicking "Set as default" on another card. Controlled when the parent passes
  // onDefaultIndexChange (so it can persist the choice), internal otherwise.
  const [internalDefault, setInternalDefault] = useState<number>(0);
  const controlled = onDefaultIndexChange !== undefined;
  const defaultIndex = controlled ? defaultIndexProp ?? 0 : internalDefault;
  const setDefaultIndex = (next: number) => {
    if (controlled) onDefaultIndexChange(next);
    else setInternalDefault(next);
  };
  // When a card is appended, open it and collapse the rest.
  const prevLen = useRef(models.length);
  useEffect(() => {
    if (models.length > prevLen.current) setOpenIndex(models.length - 1);
    prevLen.current = models.length;
  }, [models.length]);
  const toggle = (i: number) => setOpenIndex((cur) => (cur === i ? null : i));

  // Drop a not-yet-saved card, keeping the open one pointing at the right card.
  const remove = (i: number) => {
    onModelsChange(models.filter((_, ix) => ix !== i));
    setOpenIndex((cur) => {
      if (cur === null) return null;
      if (i < cur) return cur - 1;
      if (i === cur) return models.length - 1 > 0 ? Math.max(0, i - 1) : null;
      return cur;
    });
    // Keep the default pointing at the same card; if the default card itself is
    // removed, fall back to the first remaining deadline.
    if (i < defaultIndex) setDefaultIndex(defaultIndex - 1);
    else if (i === defaultIndex) setDefaultIndex(0);
  };

  return (
    <div className="flex flex-col gap-4">
      {models.map((m, i) => (
        <DeadlineModelCard
          key={i}
          idBase={`${idBase}-${i}`}
          index={i}
          model={m}
          onChange={(next) => onModelsChange(models.map((x, ix) => (ix === i ? next : x)))}
          open={openIndex === i}
          onToggle={() => toggle(i)}
          // A card is deletable only when it's one added this session (index at or
          // past the saved count) and at least one card would remain.
          onDelete={i >= lockedCount && models.length > 1 ? () => remove(i) : undefined}
          isDefault={defaultIndex === i}
          onSetDefault={() => setDefaultIndex(i)}
          manualOffset={manualOffset}
        />
      ))}
    </div>
  );
}

/* ── Add row dialog — the whole return type in one pass ───────────────────────
   The hand-add flow collects everything a researched row carries: the return
   type, its schedule and deadline, non-working days, the staged offset, and any
   supporting files — so a hand-added row lands as complete as Fin's own. */
function AddRowDialog({
  open,
  options,
  takenCombos,
  onClose,
  onAdd,
}: {
  open: boolean;
  /** The return types to offer — the ones carried forward from Step 1. */
  options: string[];
  /** Every (return type + frequency) pair already on the list, as a lowercase
   *  "ret||freq" key, so the same pair can't be added twice. */
  takenCombos: Set<string>;
  onClose: () => void;
  onAdd: (data: NewReturn) => void;
}) {
  const [name, setName] = useState("");
  // Frequency is shared by the whole return, so it sits above the deadline cards.
  const [freq, setFreq] = useState("");
  // One card per deadline model; the bottom bar's "Add another deadline" appends
  // (up to MAX_EOP). The cards accordion opens the newly added one on its own.
  const [models, setModels] = useState<DeadlineModel[]>(() => [emptyModel()]);
  const atMaxDeadlines = models.length >= MAX_EOP;
  const addDeadline = () => setModels((p) => (p.length < MAX_EOP ? [...p, emptyModel()] : p));
  const [files, setFiles] = useState<string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  const num = (s: string) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  // One return type may carry several *different* frequencies, but never the same
  // one twice — that's a duplicate row. Block it and say why, rather than letting
  // a second "VAT Return · Annually" land silently.
  const duplicate =
    Boolean(name) &&
    Boolean(freq) &&
    takenCombos.has(`${name.trim().toLowerCase()}||${freq.trim().toLowerCase()}`);

  // A return type, a frequency (not already used for it), and every deadline card
  // filled in, are required.
  const canAdd =
    Boolean(name) && Boolean(freq) && !duplicate && models.every(modelComplete);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canAdd) return;
    // NOTE (prototype): persistence still writes one row. The row's shared
    // frequency plus the first card's rules / offset drive it, and every card's
    // EOP is joined into the deadline. Writing each card as its own row is next.
    const first = models[0];
    const deadline = models
      .map(modelEop)
      .filter(Boolean)
      .join(EOP_SEP);
    onAdd({
      name,
      freq,
      deadline: deadline || null,
      payments: paymentsOf(models),
      paymentFlags: paymentFlagsOf(models),
      weekendRule: first.weekendRule || undefined,
      deadlineShift: first.deadlineShift || undefined,
      nwd: null,
      offsetStages: {
        dataDue: num(first.offset.dataDue),
        prepare: num(first.offset.prepare),
        review: num(first.offset.review),
        approve: num(first.offset.approve),
        submit: num(first.offset.submit),
      },
      attachments: files,
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[85vh] max-h-[90vh] w-[calc(100%-2rem)] max-w-7xl flex-col gap-0 overflow-hidden p-0 sm:max-w-7xl">
        <DialogHeader className="shrink-0 gap-3 border-b border-border px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <Fin state="listening" size={36} className="shrink-0 text-primary" decorative />
            <DialogTitle className="text-xl">Add a row</DialogTitle>
          </div>
          <DialogDescription className="text-sm">
            Fill in what you know. It lands as a row to review.
          </DialogDescription>
        </DialogHeader>

        <form id="add-row-form" className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8" onSubmit={submit}>
          <FieldGroup className="flex flex-col gap-7">
            {/* return type — the one required value */}
            <Field>
              <FieldLabel className="text-sm">
                Return type <span className="align-middle text-lg leading-none text-attention-foreground">*</span>
              </FieldLabel>
              <ReturnTypeCombobox
                options={options}
                onSelect={setName}
                align="start"
                trigger={
                  <button
                    type="button"
                    className="flex h-8 w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <span className={name ? "text-foreground" : "text-muted-foreground"}>
                      {name || "Select a return type"}
                    </span>
                    <ChevronRight className="size-4 shrink-0 rotate-90 text-muted-foreground" aria-hidden />
                  </button>
                }
              />
            </Field>

            {/* filing frequency — shared by the whole return, so it sits once
                above the deadline cards rather than inside each one. */}
            <Field>
              <FieldLabel htmlFor="a-freq" className="text-sm">
                Filing frequency <span className="align-middle text-lg leading-none text-attention-foreground">*</span>
              </FieldLabel>
              <Select value={freq} onValueChange={setFreq}>
                <SelectTrigger id="a-freq" className="w-full text-sm sm:w-80">
                  <SelectValue placeholder="Select a frequency" />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCIES.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {duplicate && (
                <p className="flex items-center gap-1.5 text-[13px] text-destructive">
                  <CircleAlert className="size-3.5 shrink-0" aria-hidden />
                  There&rsquo;s already a {name} · {freq} row. A return type can&rsquo;t
                  repeat the same frequency — pick a different one.
                </p>
              )}
            </Field>

            {/* one collapsible card per deadline — each carries its filing
                deadline, working-day rules and offset. The base card is locked;
                any deadline added here can be removed before saving. */}
            <DeadlineModelCards idBase="a-dl" models={models} onModelsChange={setModels} lockedCount={1} />

            {/* attachments — real files the user picks, shown as chips */}
            <Field className="sm:col-span-2">
              <FieldLabel className="text-sm">
                Attachments <span className="text-muted-foreground">(optional)</span>
              </FieldLabel>
              <input
                ref={fileInput}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []).map((f) => f.name);
                  if (picked.length) setFiles((p) => [...picked, ...p]);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit"
                onClick={() => fileInput.current?.click()}
              >
                <Paperclip /> Attach a file
              </Button>
              {files.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {files.map((f, idx) => (
                    <span
                      key={`${f}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-muted py-1 pl-2.5 pr-1 text-[13px] text-foreground"
                    >
                      <Paperclip className="size-3 text-muted-foreground" aria-hidden />
                      <span className="max-w-[16rem] truncate">{f}</span>
                      <button
                        type="button"
                        onClick={() => setFiles((p) => p.filter((_, j) => j !== idx))}
                        aria-label={`Remove ${f}`}
                        className="flex size-5 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </Field>
          </FieldGroup>
        </form>

        <DialogFooter className="mx-0 mb-0 shrink-0 flex-row items-center justify-between gap-2 border-border bg-card px-6 py-4 sm:flex-row sm:justify-between sm:px-8">
          {/* Cancel sits on the left; the add actions group on the right. */}
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={addDeadline}
              disabled={atMaxDeadlines}
              className="gap-1.5"
            >
              <Plus className="size-4" /> Add another deadline
            </Button>
            <Button type="submit" form="add-row-form" disabled={!canAdd}>
              <Plus /> Add row
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Edit row dialog — every editable value of a row, in one place ─────────────
   One Edit button per row opens this: filing frequency, deadline (with its
   detail and next due), non-working days, and the manual offset — the fields
   that used to each carry their own pencil. Offset is flagged Manual, since it
   is set by hand rather than researched. */
function EditRowDialog({
  row,
  otherZeroCount,
  takenFreqs,
  onClose,
  onSave,
}: {
  row: Row | null;
  otherZeroCount: number;
  /** Frequencies already used by other rows of this same return type (lowercase)
   *  — the one thing this row can't switch to, or it would duplicate another. */
  takenFreqs: Set<string>;
  onClose: () => void;
  onSave: (data: {
    freq: string;
    deadline: string | null;
    payments?: string[];
    paymentFlags?: PaymentFlags[];
    deadlineNote?: string;
    weekendRule?: string;
    deadlineShift?: string;
    nextDue?: string | null;
    nwd: number | null;
    offsetStages: OffsetStages;
    isDefault: boolean;
    defaultDeadline: number;
    applyOffsetToOthers: boolean;
  }) => void;
}) {
  // Preserve the row's stored default flag; it's no longer toggled from the dialog.
  const isDefault = row?.isDefault === 1;
  // Frequency is shared by the whole return, so it sits above the deadline cards.
  const [freq, setFreq] = useState(() =>
    row?.freq && row.freq !== "Not set" ? row.freq : "",
  );
  // One card per deadline model, seeded from the row (one per EOP it carries).
  const [models, setModels] = useState<DeadlineModel[]>(() =>
    seedModels({
      deadline: row?.deadline,
      weekendRule: row?.weekendRule,
      deadlineShift: row?.deadlineShift,
      offset: row?.offsetStages,
      payments: row?.payments,
      paymentFlags: row?.paymentFlags,
    }),
  );
  // Which deadline is the default — seeded from the row (first if it never set one),
  // controlled here so the choice is saved and reflected in the column and drawer.
  const [defaultIndex, setDefaultIndex] = useState<number>(
    () => row?.defaultDeadline ?? 0,
  );
  // The deadlines the row opened with are already saved, so they can't be deleted;
  // only ones added in this session can. Frozen at the initial seeded count.
  const lockedCount = useRef(models.length).current;

  if (!row) return null;

  const atMaxDeadlines = models.length >= MAX_EOP;
  const addDeadline = () => setModels((p) => (p.length < MAX_EOP ? [...p, emptyModel()] : p));

  const num = (s: string) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  // This return can hold several *different* frequencies, so switching to one that
  // another of its rows already uses would duplicate it. Block that and say why.
  const duplicate = Boolean(freq) && takenFreqs.has(freq.trim().toLowerCase());

  // A frequency (not already used by another row of this return type) and every
  // deadline card filled in are required before saving.
  const canSave = Boolean(freq) && !duplicate && models.every(modelComplete);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    // NOTE (prototype): persistence still writes one row. The row's shared
    // frequency plus the first card's rules / offset drive it, and every card's
    // EOP is joined into the deadline. Writing each card as its own row is next.
    const first = models[0];
    const deadline = models.map(modelEop).filter(Boolean).join(EOP_SEP);
    onSave({
      freq,
      deadline: deadline || null,
      payments: paymentsOf(models),
      paymentFlags: paymentFlagsOf(models),
      deadlineNote: row?.deadlineNote,
      weekendRule: first.weekendRule || undefined,
      deadlineShift: first.deadlineShift || undefined,
      nextDue: row?.nextDue ?? null,
      nwd: row?.nwd ?? null,
      offsetStages: {
        dataDue: num(first.offset.dataDue),
        prepare: num(first.offset.prepare),
        review: num(first.offset.review),
        approve: num(first.offset.approve),
        submit: num(first.offset.submit),
      },
      isDefault,
      // Clamp to a deadline that actually exists; the column and drawer always
      // highlight one default.
      defaultDeadline: defaultIndex < models.length ? defaultIndex : 0,
      applyOffsetToOthers: false,
    });
  }

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[85vh] max-h-[90vh] w-[calc(100%-2rem)] max-w-7xl flex-col gap-0 overflow-hidden p-0 sm:max-w-7xl">
        <DialogHeader className="shrink-0 gap-3 border-b border-border px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <Fin state="listening" size={36} className="shrink-0 text-primary" decorative />
            <DialogTitle className="text-xl">Edit row</DialogTitle>
          </div>
          <DialogDescription className="text-sm">
            <span className="font-medium text-foreground">{row.ret}</span> — changes are kept for audit.
          </DialogDescription>
        </DialogHeader>

        <form id="edit-row-form" className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8" onSubmit={submit}>
          <FieldGroup className="flex flex-col gap-7">
            {/* filing frequency — shared by the whole return, so it sits once
                above the deadline cards rather than inside each one. */}
            <Field>
              <FieldLabel htmlFor="er-freq" className="text-sm">
                Filing frequency <span className="align-middle text-lg leading-none text-attention-foreground">*</span>
              </FieldLabel>
              <Select value={freq} onValueChange={setFreq}>
                <SelectTrigger id="er-freq" className="w-full text-sm sm:w-80">
                  <SelectValue placeholder="Select a frequency" />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCIES.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {duplicate && (
                <p className="flex items-center gap-1.5 text-[13px] text-destructive">
                  <CircleAlert className="size-3.5 shrink-0" aria-hidden />
                  There&rsquo;s already another {row.ret} · {freq} row. A return type
                  can&rsquo;t repeat the same frequency — pick a different one.
                </p>
              )}
            </Field>

            {/* one collapsible card per deadline — each carries its filing
                deadline, working-day rules and offset. Saved deadlines are locked;
                any added here can be removed before saving. */}
            <DeadlineModelCards
              idBase="er-dl"
              models={models}
              defaultIndex={defaultIndex}
              onDefaultIndexChange={setDefaultIndex}
              onModelsChange={setModels}
              lockedCount={lockedCount}
              manualOffset
            />
          </FieldGroup>
        </form>

        <DialogFooter className="mx-0 mb-0 shrink-0 flex-row items-center justify-between gap-2 border-border bg-card px-6 py-4 sm:flex-row sm:justify-between sm:px-8">
          {/* Cancel sits on the left; the add actions group on the right. */}
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={addDeadline}
              disabled={atMaxDeadlines}
              className="gap-1.5"
            >
              <Plus className="size-4" /> Add another deadline
            </Button>
            <Button type="submit" form="edit-row-form" disabled={!canSave}>
              Save changes
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

