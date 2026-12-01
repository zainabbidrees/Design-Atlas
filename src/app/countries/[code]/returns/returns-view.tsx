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
import { useReviewMode, useSkipIntro, ReadOnlyFieldset, ViewOnlyBanner } from "@/components/read-only";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FREQUENCIES, DEADLINES } from "@/lib/fixed-fields";
import { returnsForCountry, deadlineReading } from "@/lib/country-returns";
import { ReturnTypeCombobox } from "@/components/return-type-combobox";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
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
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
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
import { submitForApproval, EXPERT } from "@/lib/approvals";
import { Fin } from "@/components/brand/fin";
import { FinStatus } from "@/components/brand/fin-status";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import {
  ChevronRight,
  ChevronLeft,
  Check,
  CheckCheck,
  Plus,
  Paperclip,
  Trash2,
  Pencil,
  ArrowUpRight,
  MoreHorizontal,
  Search,
  X,
  ArrowRight,
  BookText,
  Globe,
  FileText,
  CircleAlert,
  PanelRight,
} from "lucide-react";

/* ───────────────────────────────────────────────────────────────────────────
   Step 2 — Return Types   ·   /countries/[code]/returns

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

/* Which single value a pencil edits — each pencil opens a popup scoped to its
   own field, not one combined form. */
type EditField = "freq" | "deadline" | "nwd";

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

type Row = {
  id: string;
  ret: string;
  local?: string;
  freq: string;
  freqNote?: string;
  isDefault: 0 | 1;
  deadline: string | null; // null → "Set deadline"
  deadlineNote?: string;
  nextDue?: string | null;
  nwd: number | null; // null → "—"
  nwdNote?: string;
  sources: SourceRef[];
  offsetStages: OffsetStages;
  status: RowStatus;
  concern?: string;
  selected: boolean;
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

  const rows: Row[] = canonical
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
  // Step 2's own "Add return type" produces.
  for (const nm of carried) {
    if (canonicalNames.has(nm)) continue;
    rows.push({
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
  return rows;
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
/* Step 2 — Return Types. Step 1 already named the returns; here the agent works
   out each one's filing detail — deadlines and the filing schedule — which is
   what the table below then shows, so those are the only tasks claimed. */
const RETURNS_PHASES: WorkPhase[] = [
  { state: "thinking", label: "Reading each return's filing rules…", to: 40 },
  { state: "working", label: "Drafting deadlines and filing schedules…", to: 85 },
  { state: "done", label: "Done — ready for your review.", to: 100 },
];
const RETURNS_SUBTASKS = ["Return types & deadlines", "Filing schedule"];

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
  const [offsetId, setOffsetId] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ id: string; field: EditField } | null>(null);
  const [openRow, setOpenRow] = useState<Row | null>(null);

  // Re-seed the table from the saved overlay once it has hydrated (before any
  // edits here), so return types added on Step 1 appear and the ones not carried
  // forward are absent. `country-returns` has no per-country split yet, so the
  // overlay is the only thing that varies the set today.
  const seeded = useRef(false);
  useEffect(() => {
    if (!hydrated || seeded.current) return;
    seeded.current = true;
    setRows(makeRows(code, overlay));
  }, [hydrated, overlay, code]);

  // The agent researches as the step opens — the shared AgentWorking view (same
  // as Step 1) drives itself and calls onDone, then "done" holds the result a
  // beat, then the table reveals: search → working → done → result.
  const review = useReviewMode();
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


  const counts = useMemo(() => {
    const confirmed = rows.filter((r) => r.status === "confirmed").length;
    return { all: rows.length, "to-confirm": rows.length - confirmed, confirmed } as Record<
      FilterKey,
      number
    >;
  }, [rows]);

  const clearedCount = counts.confirmed;
  const allCleared = counts["to-confirm"] === 0 && rows.length > 0;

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

  const selectedCount = rows.filter((r) => r.selected).length;
  const allSelected = selectedCount === rows.length && rows.length > 0;

  const toggleSelect = (id: string) =>
    setRows((p) => p.map((r) => (r.id === id ? { ...r, selected: !r.selected } : r)));
  const selectAll = (v: boolean) => setRows((p) => p.map((r) => ({ ...r, selected: v })));

  const confirmOne = (id: string) =>
    setRows((p) => p.map((r) => (r.id === id ? { ...r, status: "confirmed" } : r)));
  const reopen = (id: string) =>
    setRows((p) => p.map((r) => (r.id === id ? { ...r, status: "cross-checked" } : r)));

  function confirmAll() {
    const n = counts["to-confirm"];
    if (!n) return;
    setRows((p) => p.map((r) => (r.status !== "confirmed" ? { ...r, status: "confirmed" } : r)));
    toast.success(`Confirmed ${n} row${n > 1 ? "s" : ""}`, {
      description: "Recorded as one audit entry.",
      icon: doneIcon,
    });
  }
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
  function addRow(name: string) {
    const id = `new-${Date.now()}`;
    setRows((p) => [
      ...p,
      {
        id,
        ret: name,
        freq: "Not set",
        isDefault: 0,
        deadline: null,
        nwd: null,
        sources: [{ label: "Added by hand", kind: "note" }],
        offsetStages: { ...ZERO_OFFSET },
        status: "requires-review",
        selected: true,
      },
    ]);
    // Carry the new return type forward to Steps 3–6 (and un-remove it if it had
    // been removed before).
    const canonical = new Set(returnsForCountry(code).map((r) => r.ret));
    updateOverlay((o) => ({
      ...o,
      removedReturnTypes: o.removedReturnTypes.filter((n) => n !== name),
      addedReturnTypes:
        canonical.has(name) || o.addedReturnTypes.some((a) => a.name === name)
          ? o.addedReturnTypes
          : [...o.addedReturnTypes, { name }],
    }));
    setEdit({ id, field: "freq" });
    toast("Return type added", { description: `${name} — set its frequency and deadline.` });
  }
  function attach(r: Row) {
    toast.success("Attachment added", { description: `${r.ret} · ${r.freq}`, icon: doneIcon });
  }
  function saveOffset(
    id: string,
    stages: OffsetStages,
    opts: { isDefault: boolean; applyToOthers: boolean },
  ) {
    setRows((p) =>
      p.map((r) => {
        if (r.id === id) return { ...r, offsetStages: stages, isDefault: opts.isDefault ? 1 : 0 };
        if (opts.applyToOthers && offsetTotal(r.offsetStages) === 0)
          return { ...r, offsetStages: { ...stages } };
        return r;
      }),
    );
    toast.success("Offset saved", {
      description:
        offsetTotal(stages) === 0 ? "Set to no offset." : `${offsetTotal(stages)} days across the stages.`,
      icon: doneIcon,
    });
  }
  function saveEdit(id: string, patch: Partial<Row>) {
    setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    toast.success("Row updated", { icon: doneIcon });
  }

  const offsetting = rows.find((r) => r.id === offsetId) ?? null;
  const editing = edit ? rows.find((r) => r.id === edit.id) ?? null : null;
  const otherZeroCount = rows.filter(
    (r) => r.id !== offsetId && offsetTotal(r.offsetStages) === 0,
  ).length;

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset className="bg-background">
        <Toaster />

        {/* Header — breadcrumb · title · Discard / Save draft · stepper */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-4 px-4 py-4 sm:px-8">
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
        <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 py-8 sm:px-8">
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
            {review && <ViewOnlyBanner code={country.code} />}
            <ReadOnlyFieldset active={review} className="flex flex-col gap-5">
            {/* Section head */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-1.5">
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
              </div>
              <Button onClick={confirmAll} disabled={allCleared}>
                <CheckCheck /> Confirm all
              </Button>
            </div>

            {/* Search + add row */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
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
                    className="h-10 pl-8 pr-8"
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
                <ReturnTypeCombobox
                  existing={rows.map((r) => r.ret)}
                  onSelect={addRow}
                  align="end"
                  trigger={
                    <Button variant="outline" className="h-10 shrink-0 px-4">
                      <Plus /> Add return type
                    </Button>
                  }
                />
              </div>
            </div>

            {/* Table */}
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              {/* Dashboard-style listing: clean 14px row rhythm, no hard row
                  dividers, white card with alternating gray rows. */}
              <Table className="w-full min-w-[1800px] table-fixed [&_td]:whitespace-normal [&_td]:px-4 [&_td]:py-3.5 [&_td]:align-middle [&_th]:px-4 [&_th]:py-3.5 [&_th]:align-bottom [&_th]:text-xs [&_tbody_tr]:border-0 [&_tbody_tr:nth-child(even)]:bg-muted/50 [&_tbody_tr:hover]:bg-muted">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[3%]">
                      <Checkbox
                        checked={allSelected ? true : selectedCount > 0 ? "indeterminate" : false}
                        onCheckedChange={(v) => selectAll(v === true)}
                        aria-label="Select all"
                      />
                    </TableHead>
                    <TableHead className="w-[11%]">Return type</TableHead>
                    <TableHead className="w-[11%] !px-2">Filing frequency</TableHead>
                    <TableHead className="w-[12%]">Filing deadline</TableHead>
                    <TableHead className="w-[11%] text-center">Non-working days</TableHead>
                    <TableHead className="w-[10%]">Sources</TableHead>
                    <TableHead className="w-[10%]">
                      <span className="inline-flex items-center gap-1.5">
                        Offset
                        <span className="rounded border border-border px-1 text-[10px] font-normal text-muted-foreground">
                          Manual
                        </span>
                      </span>
                    </TableHead>
                    <TableHead className="w-[8%]">Attachments</TableHead>
                    <TableHead className="w-[8%]">
                      <ConfidenceFilterHeader
                        active={confLevels}
                        onChange={setConfLevels}
                        counts={confCounts}
                      />
                    </TableHead>
                    <TableHead className="w-[9%] text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.length === 0 ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={10} className="p-0">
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
                      </TableCell>
                    </TableRow>
                  ) : (
                    visible.map((r, i) => (
                      <Fragment key={r.id}>
                      <TableRow
                        className={`rise${r.concern ? " !bg-attention-quiet/50 hover:!bg-attention-quiet/50" : ""}`}
                        style={{ "--index": i } as React.CSSProperties}
                      >
                        {/* select */}
                        <TableCell>
                          <Checkbox
                            checked={r.selected}
                            onCheckedChange={() => toggleSelect(r.id)}
                            aria-label={`Select ${r.ret} ${r.freq}`}
                          />
                        </TableCell>

                        {/* return type */}
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-[15px] font-medium text-foreground">{r.ret}</span>
                            {r.local && <span className="text-sm text-muted-foreground">{r.local}</span>}
                          </div>
                        </TableCell>

                        {/* filing frequency (editable) */}
                        <TableCell className="!px-2">
                          <div className="flex flex-col gap-0.5">
                            <span className="flex items-center gap-1.5 text-foreground">
                              {r.freq}
                              <EditPencil onClick={() => setEdit({ id: r.id, field: "freq" })} label={`Edit ${r.ret} frequency`} />
                            </span>
                            {r.freqNote && (
                              <span className="text-[13px] text-muted-foreground">{r.freqNote}</span>
                            )}
                          </div>
                        </TableCell>

                        {/* filing deadline (editable / set) */}
                        <TableCell>
                          {r.deadline ? (
                            <DeadlineCell
                              deadline={r.deadline}
                              deadlineNote={r.deadlineNote}
                              nextDue={r.nextDue}
                              onEdit={() => setEdit({ id: r.id, field: "deadline" })}
                              editLabel={`Edit ${r.ret} deadline`}
                            />
                          ) : (
                            <Button variant="link" size="xs" className="h-auto p-0" onClick={() => setEdit({ id: r.id, field: "deadline" })}>
                              <Pencil /> Set deadline
                            </Button>
                          )}
                        </TableCell>

                        {/* non-working days (editable) */}
                        <TableCell className="text-center">
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="inline-flex items-center gap-1.5">
                              {r.nwd === null ? (
                                <span className="text-muted-foreground">—</span>
                              ) : (
                                <span className="text-foreground" data-numeric>
                                  {r.nwd}
                                </span>
                              )}
                              <EditPencil
                                onClick={() => setEdit({ id: r.id, field: "nwd" })}
                                label={`Edit ${r.ret} non-working days`}
                              />
                            </span>
                            {r.nwdNote && <span className="text-[13px] text-muted-foreground">{r.nwdNote}</span>}
                          </div>
                        </TableCell>

                        {/* sources — the labels and working links live in the evidence drawer */}
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => setOpenRow(r)}
                            className="inline-flex w-fit items-center gap-1.5 rounded-sm text-left text-sm font-medium text-primary underline-offset-4 outline-none underline focus-visible:ring-2 focus-visible:ring-ring/50"
                          >
                            <PanelRight className="size-3.5" aria-hidden />
                            View evidence
                          </button>
                        </TableCell>

                        {/* offset */}
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-sm text-muted-foreground">
                              {offsetTotal(r.offsetStages) === 0 ? (
                                "No offset"
                              ) : (
                                <span className="text-foreground" data-numeric>
                                  {offsetTotal(r.offsetStages)} days
                                </span>
                              )}
                            </span>
                            <Button variant="link" size="xs" className="h-auto p-0" onClick={() => setOffsetId(r.id)}>
                              <Pencil /> Set offset
                            </Button>
                          </div>
                        </TableCell>

                        {/* attachments */}
                        <TableCell>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="outline">
                                <Paperclip /> Attach
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent align="end" className="w-80 p-2">
                              <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border p-4">
                                <p className="text-sm text-muted-foreground">
                                  Add a file for this return type.
                                </p>
                                <Button variant="outline" size="sm" className="w-fit" onClick={() => attach(r)}>
                                  <Paperclip /> Attach a file
                                </Button>
                              </div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>

                        {/* confidence — how sure Fin is of this row's filled values */}
                        <TableCell>
                          {(() => {
                            const sc = rowConfidence(r);
                            return sc ? (
                              <ConfidenceBadge level={sc.level} reason={sc.reason} />
                            ) : (
                              <span className="text-sm text-muted-foreground">—</span>
                            );
                          })()}
                        </TableCell>

                        {/* status — Confirm is the primary action, so it is the
                            filled brand button, not a blank outline */}
                        <TableCell>
                          <div className="flex flex-col items-end gap-2">
                            <StatusTag status={r.status} />
                            <div className="flex items-center gap-1.5">
                              {r.status === "confirmed" ? (
                                <Button variant="ghost" size="sm" onClick={() => reopen(r.id)}>
                                  Reopen
                                </Button>
                              ) : (
                                <Button onClick={() => confirmOne(r.id)}>
                                  <Check /> Confirm
                                </Button>
                              )}
                              <DeleteReturnDialog
                                ret={r.ret}
                                freq={r.freq}
                                onConfirm={(reason) => remove(r.id, reason)}
                              />
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                      {r.concern && (
                        <TableRow className="!bg-attention-quiet/50 hover:!bg-attention-quiet/50">
                          <TableCell colSpan={10} className="pt-0 pb-4">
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
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
              <Button variant="ghost" size="sm" disabled>
                <ChevronLeft /> Previous
              </Button>
              <span data-numeric>Page 1 of 1</span>
              <Button variant="ghost" size="sm" disabled>
                Next <ChevronRight />
              </Button>
            </div>
          </ReadOnlyFieldset>
          </div>
          )}
        </main>

        {/* Footer */}
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <Button variant="ghost" asChild>
              <Link href="/countries/new">
                <ChevronLeft /> Back
              </Link>
            </Button>
            <ReadOnlyFieldset active={review} className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-muted-foreground" aria-live="polite">
                <span data-numeric className="font-medium text-foreground">
                  {clearedCount} of {rows.length}
                </span>{" "}
                rows cleared
              </span>
              <Button
                variant="outline"
                onClick={() => toast.success("Changes saved", { icon: doneIcon })}
              >
                Save changes
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button>
                    Continue <ArrowRight />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
                  <AlertDialogHeader className="gap-3">
                    <div className="flex items-center gap-3">
                      <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
                      <AlertDialogTitle className="text-xl">
                        Send {country.name}&rsquo;s return types for approval?
                      </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="text-[15px] leading-relaxed">
                      I&rsquo;ll send all {rows.length} return type{rows.length === 1 ? "" : "s"} to
                      your reviewer for approval now, then take you on to Tax Form Retrieval. Are you
                      sure you want to confirm?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="-mx-6 -mb-6 p-6">
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      asChild
                      onClick={() => {
                        // Actually record the submission so it reaches the Tax
                        // Expert queue and the consultant's progress tracker — the
                        // pop-up promised it's sent, so it must really be sent.
                        submitForApproval({
                          id: `${country.code}:step2`,
                          code: country.code,
                          country: country.name,
                          step: 2,
                          stepLabel: "Return Types",
                          submittedBy: EXPERT,
                          returnTypesCount: rows.length,
                          summary: `${rows.length} return type${rows.length === 1 ? "" : "s"} for ${country.name}`,
                          viewHref: `/countries/${country.code}/returns?view`,
                          returnHref: `/countries/${country.code}/returns`,
                        });
                        toast.success("Sent for approval", {
                          description: `${rows.length} return type${rows.length === 1 ? "" : "s"} · ${country.name}`,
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

      <OffsetDialog
        key={offsetting?.id ?? "none-offset"}
        row={offsetting}
        otherZeroCount={otherZeroCount}
        onClose={() => setOffsetId(null)}
        onSave={(stages, opts) => {
          if (offsetting) saveOffset(offsetting.id, stages, opts);
          setOffsetId(null);
        }}
      />
      <EditFieldDialog
        key={edit ? `${edit.id}-${edit.field}` : "none-edit"}
        row={editing}
        field={edit?.field ?? null}
        onClose={() => setEdit(null)}
        onSave={(patch) => {
          if (editing) saveEdit(editing.id, patch);
          setEdit(null);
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
                  each sits in the document, and the exact wording I relied on.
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
                  No source evidence has been recorded for this return type yet.
                </p>
              )}
            </div>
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
  const [showContext, setShowContext] = useState(false);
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

      {ev.source.locator && (
        <p className="inline-flex w-fit items-center gap-1.5 rounded-md bg-muted/70 px-2 py-1 text-[12px] font-medium text-muted-foreground">
          <FileText className="size-3.5 shrink-0" aria-hidden />
          {ev.source.locator}
        </p>
      )}

      <div className="mt-1 rounded-lg bg-muted/50 p-4 ring-1 ring-inset ring-border/60">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Quoted from the source
        </p>
        <p className="mt-2 text-[15px] font-medium leading-relaxed text-foreground">
          {highlightQuote(ev.quote, ev.highlights)}
        </p>
      </div>

      <button
        type="button"
        onClick={() => setShowContext((v) => !v)}
        aria-expanded={showContext}
        className="inline-flex w-fit items-center gap-2 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <MoreHorizontal className="size-4" aria-hidden />
        {showContext ? "Hide context" : "Show in context"}
      </button>
      {showContext && (
        <p className="rounded-lg bg-muted/40 p-3 text-[13px] leading-relaxed text-muted-foreground">
          {ev.context}
        </p>
      )}
    </section>
  );
}

/* ── Small parts ────────────────────────────────────────────────────────────── */
function EditPencil({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="rounded-sm text-muted-foreground outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <Pencil className="size-3.5" aria-hidden />
    </button>
  );
}

/* Removing a researched return type is an audit event, so Fin asks for the
   reason before it goes — the note rides along to the audit trail. */
function DeleteReturnDialog({
  ret,
  freq,
  onConfirm,
}: {
  ret: string;
  freq: string;
  onConfirm: (reason: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const valid = reason.trim().length > 0;
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remove ${ret} ${freq}`}
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
            <AlertDialogTitle className="text-xl">Why remove {ret}?</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-[15px] leading-relaxed">
            Fin records why a researched return type was removed, so a reviewer can
            see the reasoning in the audit trail.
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
              onConfirm(reason.trim());
              setReason("");
            }}
          >
            Remove return type
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* The filing-deadline note is long, so it hides behind a chevron beside the
   value — the value and next-due stay visible, the detail expands on demand. */
function DeadlineCell({
  deadline,
  deadlineNote,
  nextDue,
  onEdit,
  editLabel,
}: {
  deadline: string;
  deadlineNote?: string;
  nextDue?: string | null;
  onEdit: () => void;
  editLabel: string;
}) {
  const [showNote, setShowNote] = useState(false);
  return (
    <div className="flex flex-col gap-0.5">
      <span className="flex items-center gap-2">
        {deadlineNote ? (
          <button
            type="button"
            onClick={() => setShowNote((v) => !v)}
            aria-expanded={showNote}
            aria-label={showNote ? `Hide deadline detail` : `Show deadline detail`}
            className="group -mx-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <span className="whitespace-nowrap" data-numeric>{deadline}</span>
            <ChevronRight
              className={`size-4 shrink-0 text-muted-foreground transition-transform group-hover:text-primary ${showNote ? "rotate-90" : ""}`}
              aria-hidden
            />
          </button>
        ) : (
          <span className="whitespace-nowrap text-foreground" data-numeric>
            {deadline}
          </span>
        )}
        <EditPencil onClick={onEdit} label={editLabel} />
      </span>
      {deadlineNote && showNote && (
        <span className="text-[13px] text-muted-foreground">{deadlineNote}</span>
      )}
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

/* ── Edit field dialog — one value at a time ─────────────────────────────────
   Each pencil opens a popup scoped to the value it sits beside: frequency,
   deadline (with its detail + next due), or non-working days — never one
   combined form. Larger type and inputs for an easy, readable edit. */
function EditFieldDialog({
  row,
  field,
  onClose,
  onSave,
}: {
  row: Row | null;
  field: EditField | null;
  onClose: () => void;
  onSave: (patch: Partial<Row>) => void;
}) {
  const [freq, setFreq] = useState(row?.freq ?? "");
  const [deadline, setDeadline] = useState(row?.deadline ?? "");
  const [nextDue, setNextDue] = useState(row?.nextDue ?? "");
  const [note, setNote] = useState(row?.deadlineNote ?? "");
  const [nwd, setNwd] = useState(row?.nwd != null ? String(row.nwd) : "");

  if (!row || !field) return null;

  const title =
    field === "freq"
      ? "Edit filing frequency"
      : field === "deadline"
        ? "Edit filing deadline"
        : "Edit non-working days";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (field === "freq") {
      onSave({ freq: freq.trim() || row!.freq });
    } else if (field === "deadline") {
      onSave({
        deadline: deadline.trim() || null,
        deadlineNote: note.trim() || undefined,
        nextDue: nextDue.trim() || null,
      });
    } else {
      onSave({ nwd: nwd.trim() === "" ? null : Number(nwd) });
    }
  }

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-6 p-7 data-[size=default]:sm:max-w-xl">
        <DialogHeader className="gap-3">
          <div className="flex items-center gap-3">
            <Fin state="listening" size={36} className="shrink-0 text-primary" decorative />
            <DialogTitle className="text-xl">{title}</DialogTitle>
          </div>
          <DialogDescription className="text-[15px]">
            <span className="font-medium text-foreground">{row.ret}</span> — changes are kept in the audit trail.
          </DialogDescription>
        </DialogHeader>
        <form id="edit-field-form" className="py-1" onSubmit={submit}>
          <FieldGroup>
            {field === "freq" && (
              <Field>
                <FieldLabel htmlFor="e-freq" className="text-[15px]">
                  Filing frequency
                </FieldLabel>
                <Select value={freq} onValueChange={setFreq}>
                  <SelectTrigger id="e-freq" className="h-11 w-full text-[15px]">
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
              </Field>
            )}

            {field === "deadline" && (
              <>
                <Field>
                  <FieldLabel htmlFor="e-deadline" className="text-[15px]">
                    Filing deadline
                  </FieldLabel>
                  <Select value={deadline} onValueChange={setDeadline}>
                    <SelectTrigger id="e-deadline" className="h-11 w-full text-[15px]">
                      <SelectValue placeholder="Select a deadline" />
                    </SelectTrigger>
                    <SelectContent>
                      {DEADLINES.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="e-note" className="text-[15px]">
                    Deadline detail
                  </FieldLabel>
                  <Textarea
                    id="e-note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="text-[15px]"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="e-next" className="text-[15px]">
                    Next due
                  </FieldLabel>
                  <Input
                    id="e-next"
                    value={nextDue}
                    placeholder="e.g. 20 Dec 2026"
                    onChange={(e) => setNextDue(e.target.value)}
                    className="h-11 text-[15px]"
                  />
                </Field>
              </>
            )}

            {field === "nwd" && (
              <Field>
                <FieldLabel htmlFor="e-nwd" className="text-[15px]">
                  Non-working days
                </FieldLabel>
                <Input
                  id="e-nwd"
                  inputMode="numeric"
                  value={nwd}
                  placeholder="e.g. 3"
                  onChange={(e) => setNwd(e.target.value.replace(/[^0-9]/g, ""))}
                  className="h-11 w-28 text-[15px]"
                  autoFocus
                />
                <p className="text-[13px] text-muted-foreground">
                  How many non-working days fall inside this filing window. Leave blank for none.
                </p>
              </Field>
            )}
          </FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button type="submit" form="edit-field-form">
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Offset editor ──────────────────────────────────────────────────────────── */
function OffsetDialog({
  row,
  otherZeroCount,
  onClose,
  onSave,
}: {
  row: Row | null;
  otherZeroCount: number;
  onClose: () => void;
  onSave: (stages: OffsetStages, opts: { isDefault: boolean; applyToOthers: boolean }) => void;
}) {
  const seed = row?.offsetStages ?? ZERO_OFFSET;
  const [vals, setVals] = useState<Record<keyof OffsetStages, string>>({
    dataDue: String(seed.dataDue),
    prepare: String(seed.prepare),
    review: String(seed.review),
    approve: String(seed.approve),
    submit: String(seed.submit),
  });
  const [isDefault, setIsDefault] = useState(row?.isDefault === 1);
  const [applyOthers, setApplyOthers] = useState(false);

  if (!row) return null;
  const num = (s: string) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <Fin state="listening" size={28} className="shrink-0 text-primary" decorative />
            <DialogTitle>Offset</DialogTitle>
          </div>
          <p className="text-sm font-medium text-foreground">
            {row.ret} · {row.freq}
          </p>
          <DialogDescription>
            The number of days each stage takes before submission is due. Leave a stage blank
            for zero days.
          </DialogDescription>
        </DialogHeader>
        <form
          id="offset-form"
          className="py-1"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(
              {
                dataDue: num(vals.dataDue),
                prepare: num(vals.prepare),
                review: num(vals.review),
                approve: num(vals.approve),
                submit: num(vals.submit),
              },
              { isDefault, applyToOthers: applyOthers },
            );
          }}
        >
          <div className="relative flex flex-col pl-7">
            <span className="absolute bottom-4 left-[9px] top-1.5 w-px bg-border" aria-hidden />
            {OFFSET_STAGES.map((s) => (
              <div key={s.key} className="relative pb-4">
                <span className="absolute -left-7 top-0.5 size-3.5 rounded-full border-2 border-border bg-background" aria-hidden />
                <label htmlFor={`off-${s.key}`} className="text-sm font-medium text-foreground">
                  {s.label}
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <Input
                    id={`off-${s.key}`}
                    inputMode="numeric"
                    value={vals[s.key]}
                    onChange={(e) => setVals((p) => ({ ...p, [s.key]: e.target.value.replace(/[^0-9]/g, "") }))}
                    className="w-16 text-center"
                  />
                  <span className="text-sm text-muted-foreground">days</span>
                </div>
              </div>
            ))}
            <div className="relative">
              <span className="absolute -left-7 top-0.5 size-3.5 rounded-full bg-primary" aria-hidden />
              <span className="text-sm font-medium text-primary">Submission due</span>
            </div>
          </div>

          <div className="my-4 h-px bg-border" />

          <div className="flex flex-col gap-3">
            <label className="flex items-start gap-2.5">
              <Checkbox checked={isDefault} onCheckedChange={(v) => setIsDefault(v === true)} className="mt-0.5" />
              <span className="flex flex-col">
                <span className="text-sm font-medium text-foreground">Default frequency for {row.ret}</span>
                <span className="text-xs text-muted-foreground">Used for a client whose frequency is not set.</span>
              </span>
            </label>
            {otherZeroCount > 0 && (
              <label className="flex items-center gap-2.5">
                <Checkbox checked={applyOthers} onCheckedChange={(v) => setApplyOthers(v === true)} />
                <span className="text-sm text-foreground">
                  Use this offset for the {otherZeroCount} other row{otherZeroCount > 1 ? "s" : ""} still at zero
                </span>
              </label>
            )}
          </div>
        </form>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button type="submit" form="offset-form">
            Save offset
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
