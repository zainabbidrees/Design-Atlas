"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import Link from "next/link";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { useApprovals, onboardedCountries } from "@/lib/approvals";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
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
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { AgentWorking } from "@/components/agent-working";
import { rationaleForReturnType } from "@/lib/return-types";
import { returnTypeNamesForCountry } from "@/lib/country-returns";
import { ReturnTypeCombobox } from "@/components/return-type-combobox";
import { OnboardStepper } from "@/components/onboard-stepper";
import { ReadOnlyFieldset, ViewOnlyBanner } from "@/components/read-only";
import { useSearchParams } from "next/navigation";
import { Fin, type FinState } from "@/components/brand/fin";
import {
  ConfidenceBadge,
  ConfidenceFilterHeader,
  matchesConfidence,
  tallyConfidence,
  type Scored,
  type Confidence,
} from "@/components/confidence";
import { useWizardData, loadOverlay } from "@/lib/wizard-data";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  Globe,
  ExternalLink,
  Trash2,
  Plus,
  Search,
  Link2,
  UploadCloud,
  FileText,
  X,
} from "lucide-react";

/* Step 1 — Select Country. Pick a jurisdiction; the agent researches it (the
   AgentWorking run), then hands back what it found: the sources it consulted,
   and under them the return types it identified — review, select, continue.
   A full screen — the "Onboard country" action lands here, not a dialog. */

type Source = {
  label: string;
  url: string;
  authority: string;
  updated: string;
  byHand?: boolean;
};
type ReturnRow = {
  id: string;
  name: string;
  localName?: string;
  rationale: string;
  source: Source | null;
};
type Material = {
  id: string;
  name: string;
  size: number;
  /* "general", or the id of the return type this file belongs to. */
  tag: string;
  tagName: string;
};

const JURISDICTIONS = [
  { code: "fi", name: "Finland" },
  { code: "no", name: "Norway" },
  { code: "ch", name: "Switzerland" },
  { code: "gr", name: "Greece" },
  { code: "lu", name: "Luxembourg" },
  { code: "sk", name: "Slovakia" },
  { code: "si", name: "Slovenia" },
  { code: "hr", name: "Croatia" },
  { code: "bg", name: "Bulgaria" },
  { code: "ee", name: "Estonia" },
  { code: "lt", name: "Lithuania" },
  { code: "lv", name: "Latvia" },
];

/* The sources the agent reports, general to the country — and the return types
   it identified, each pointing at the source that supports it. */
function nationalSource(name: string): Source {
  return {
    label: "National tax authority portal",
    url: `https://www.google.com/search?q=${encodeURIComponent(name + " VAT return")}`,
    authority: "Tax authority",
    updated: "1 Jan 2026",
  };
}
function sourcesFor(name: string): Source[] {
  return [
    nationalSource(name),
    {
      label: "EUR-Lex — VAT Directive 2006/112/EC",
      url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32006L0112",
      authority: "European Union",
      updated: "1 Jan 2026",
    },
  ];
}
const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function returnTypesFor(code: string, name: string): ReturnRow[] {
  const s = nationalSource(name);
  // Same real dataset Step 2 reads, so the identified list matches the returns table.
  return returnTypeNamesForCountry(code).map((rt, i) => ({
    id: slugify(rt) || `rt-${i}`,
    name: rt,
    rationale: rationaleForReturnType(rt),
    source: s,
  }));
}

function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/* How sure Fin is of a return type it identified, read from what the research
   actually resolved — never an invented number. A row Fin surfaced with a clear
   filing rationale reads high; one taken from the return-type catalogue with no
   specific rationale yet reads medium; a return type the expert added by hand
   (no source) carries no score — Fin didn't identify it. */
function identifiedConfidence(r: ReturnRow): Scored {
  if (!r.source) return null;
  return r.rationale.trim() !== ""
    ? { level: "high", reason: "identified with a clear filing rationale from the research." }
    : { level: "medium", reason: "surfaced from the return-type catalogue — I don't have its specific rationale yet." };
}

/* A settings-style row inside the result card: a label column (title + note) on
   the left, its content on the right, with a hairline separating it from the row
   above. Stacks to one column on narrow screens. */
const SETTINGS_ROW =
  "grid gap-x-8 gap-y-5 border-t border-border p-6 sm:p-8 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]";

type Phase = "pick" | "working" | "done";

/* useSearchParams needs a Suspense boundary on a client page, so the body lives
   in an inner component and the page wraps it. */
export default function OnboardCountryPage() {
  return (
    <Suspense>
      <OnboardCountryInner />
    </Suspense>
  );
}

function OnboardCountryInner() {
  // Review mode: reached from the Query Builder's stepper, which passes the
  // country in `review` and `view` to open this step read-only.
  const params = useSearchParams();
  const reviewCode = params.get("review") ?? "";
  const review = params.has("view") && reviewCode !== "";

  const [code, setCode] = useState(review ? reviewCode : "");
  const [phase, setPhase] = useState<Phase>(review ? "done" : "pick");

  // Results, populated when a run finishes.
  const [extraSources, setExtraSources] = useState<Source[]>([]);
  const [extra, setExtra] = useState<ReturnRow[]>([]);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [removedSources, setRemovedSources] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [confLevels, setConfLevels] = useState<Set<Confidence>>(new Set());
  // Supporting documents live here (lifted out of UploadMaterial) so they share
  // the one overlay — a second useWizardData instance would clobber its writes.
  const [materials, setMaterials] = useState<Material[]>([]);

  // Cross-step overlay — what the expert adds / removes / de-selects here flows
  // forward to every later step (sessionStorage, keyed by country; see
  // lib/wizard-data). We seed this step's own local state from the saved overlay
  // once per country, then mirror the curated set back to it below.
  const { update: updateOverlay } = useWizardData(code);
  const [localReady, setLocalReady] = useState(false);
  const seededFor = useRef<string | null>(null);
  useEffect(() => {
    if (!code || seededFor.current === code) return;
    seededFor.current = code;
    const o = loadOverlay(code);
    setExtra(
      o.addedReturnTypes.map((a, i) => ({
        id: `hand-saved-${i}`,
        name: a.name,
        localName: a.localName,
        rationale: a.rationale ?? "Added by hand.",
        source: null,
      })),
    );
    setExtraSources(o.sources);
    setRemoved(new Set(o.removedReturnTypes));
    setMaterials(o.documents);
    setLocalReady(true);
  }, [code]);

  // Sources and Return types are collapsible — both open by default.
  const [openSources, setOpenSources] = useState(true);
  const [openReturns, setOpenReturns] = useState(true);

  // Fin cycles through a few friendly expressions in the result summary, so the
  // mascot feels alive rather than a static icon.
  const [finFace, setFinFace] = useState<FinState>("done");
  useEffect(() => {
    if (phase !== "done") return;
    const faces: FinState[] = ["done", "idle", "listening", "thinking"];
    let i = 0;
    setFinFace("done");
    const iv = setInterval(() => {
      i = (i + 1) % faces.length;
      setFinFace(faces[i]);
    }, 2200);
    return () => clearInterval(iv);
  }, [phase]);

  const name = JURISDICTIONS.find((j) => j.code === code)?.name ?? "";

  // A fully-onboarded country (every screen approved) can't be onboarded again,
  // so it drops out of the picker.
  const { requests } = useApprovals();
  const onboarded = new Set(onboardedCountries(requests).map((c) => c.code));
  const available = JURISDICTIONS.filter((j) => !onboarded.has(j.code));

  const baseSources = phase === "done" ? sourcesFor(name) : [];
  const sources = [...baseSources, ...extraSources].filter((s) => !removedSources.has(s.url));
  const baseRows = phase === "done" ? returnTypesFor(code, name) : [];
  // `removed` holds return-type NAMES (the cross-step identity), so a removal here
  // maps straight onto the overlay the later steps read.
  const identified = [...baseRows, ...extra].filter((r) => !removed.has(r.name));
  const selectedCount = identified.filter((r) => selected[r.id]).length;
  const allSelected = identified.length > 0 && selectedCount === identified.length;

  /* Confidence-column filter: the levels the user narrowed to (empty = all). */
  const confCounts = tallyConfidence(identified.map(identifiedConfidence));
  const visibleIdentified = identified.filter((r) =>
    matchesConfidence(identifiedConfidence(r), confLevels),
  );

  // Mirror the curated return-type set back to the overlay so Steps 2–6 read it:
  // the ones added by hand, the canonical ones removed, and the ones not carried
  // forward (de-selected). Gated on `localReady` so it never overwrites a saved
  // draft before this step has hydrated from it.
  useEffect(() => {
    if (!localReady || !code) return;
    const canonical = new Set(returnTypeNamesForCountry(code));
    updateOverlay((o) => ({
      ...o,
      addedReturnTypes: extra.map((r) => ({
        name: r.name,
        rationale: r.rationale,
        localName: r.localName,
      })),
      removedReturnTypes: [...removed].filter((nm) => canonical.has(nm)),
      deselected:
        phase === "done"
          ? identified.filter((r) => !selected[r.id]).map((r) => r.name)
          : o.deselected,
      sources: extraSources,
      documents: materials,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localReady, code, extra, removed, selected, extraSources, materials, phase]);

  function startResearch() {
    if (!code) return;
    // Re-running keeps what you've curated — sources and return types you added
    // by hand, and the ones you removed — and just replays the research.
    setPhase("working");
  }
  function onResearchDone() {
    // Newly found return types start selected; anything you already chose (or
    // un-chose, or added by hand) keeps its state across a re-search.
    setSelected((prev) => {
      const next = { ...prev };
      for (const r of returnTypesFor(code, name)) {
        if (!(r.id in next)) next[r.id] = true;
      }
      return next;
    });
    setPhase("done");
  }

  function toggle(id: string, on: boolean) {
    setSelected((p) => ({ ...p, [id]: on }));
  }
  function toggleAll() {
    if (allSelected) setSelected({});
    else setSelected(Object.fromEntries(identified.map((r) => [r.id, true])));
  }
  function remove(id: string) {
    // Record the removal by NAME, the identity the overlay and later steps use.
    const nm = identified.find((r) => r.id === id)?.name;
    setExtra((p) => p.filter((r) => r.id !== id));
    setSelected((p) => {
      const n = { ...p };
      delete n[id];
      return n;
    });
    if (nm) setRemoved((p) => new Set(p).add(nm));
    toast.success("Return type removed");
  }
  function removeSource(url: string) {
    setExtraSources((p) => p.filter((s) => s.url !== url));
    setRemovedSources((p) => new Set(p).add(url));
    toast.success("Source removed");
  }
  function addByName(nm: string) {
    const id = `hand-${Date.now()}`;
    setExtra((p) => [...p, { id, name: nm, rationale: "Added by hand.", source: null }]);
    setSelected((p) => ({ ...p, [id]: true }));
    toast.success(`Added “${nm}”`);
  }
  function addSourceUrl(url: string) {
    setExtraSources((p) => [
      ...p,
      { label: hostOf(url), url, authority: "Added by you", updated: "today", byHand: true },
    ]);
    toast.success("Source added", { description: "Hit Search again to re-run with it." });
  }

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset>
        <Toaster />
        <div className="px-5 py-6 sm:px-8 lg:px-10">
          <div className="mx-auto flex w-full max-w-[1500px] flex-col gap-6">
            {/* Header */}
            <div className="flex items-start gap-2">
              <div className="flex flex-col gap-2">
                <Link
                  href="/countries"
                  className="inline-flex w-fit items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <ChevronLeft className="size-3.5" /> Countries
                </Link>
                <h1 className="text-2xl">Onboard a country</h1>
              </div>
            </div>

            {/* Stepper */}
            <OnboardStepper current={0} code={review ? reviewCode : undefined} review={review} />

            {review && <ViewOnlyBanner code={reviewCode} />}
            <ReadOnlyFieldset active={review} className="flex flex-col gap-6">

            {/* Pick a jurisdiction */}
            {phase === "pick" && (
              <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
                <div className="flex flex-col gap-6">
                  <div className="flex items-start gap-3">
                    <Fin state="idle" size={40} decorative className="shrink-0 text-primary" />
                    <div>
                      <h2 className="text-base font-medium text-foreground">
                        Which jurisdiction are you onboarding?
                      </h2>
                      <p className="mt-1 max-w-[56ch] text-sm text-muted-foreground">
                        Pick a country and the agent will gather its sources and
                        return types — then hand them to you to confirm.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="jur">Jurisdiction</Label>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Select value={code} onValueChange={setCode}>
                        <SelectTrigger id="jur" className="w-full sm:w-80">
                          <SelectValue placeholder="Select a country…" />
                        </SelectTrigger>
                        <SelectContent>
                          {available.map((j) => (
                            <SelectItem key={j.code} value={j.code}>
                              {j.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button disabled={!code} onClick={startResearch} className="shrink-0">
                        Start research <ArrowRight />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Researching */}
            {phase === "working" && (
              <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
                <AgentWorking title={`Researching ${name}`} onDone={onResearchDone} />
              </div>
            )}

            {/* Done — what the agent found, as one settings-style sheet: a header,
                then each area (Sources, Return types, Upload material) as a labeled
                row — title and note on the left, its content on the right. */}
            {phase === "done" && (
              <div className="flex flex-col gap-6">
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                  {/* Header — what Fin found */}
                  <div className="flex items-start gap-4 p-6 sm:p-8">
                    <Fin state={finFace} size={60} decorative className="shrink-0 text-primary" />
                    <div>
                      <h2 className="text-2xl font-semibold text-foreground">Fin researched {name}</h2>
                      <p className="mt-1.5 text-base text-muted-foreground">
                        I found{" "}
                        <span className="font-medium text-foreground" data-numeric>{sources.length}</span> source
                        {sources.length === 1 ? "" : "s"} and{" "}
                        <span className="font-medium text-foreground" data-numeric>{identified.length}</span> return type
                        {identified.length === 1 ? "" : "s"}. Review each below, then carry the return types forward.
                      </p>
                    </div>
                  </div>

                  {/* Sources — collapsible, open by default */}
                  <section className="border-t border-border" aria-labelledby="sources-heading">
                    <div className="flex items-start justify-between gap-4 p-6 sm:p-8">
                      <div className="flex flex-col gap-1.5">
                        <h3 id="sources-heading" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
                          Sources
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 font-mono text-xs text-muted-foreground" data-numeric>
                            {sources.length}
                          </span>
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          The official pages Fin consulted. Add your own with a URL.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOpenSources((v) => !v)}
                        aria-expanded={openSources}
                        aria-controls="sources-panel"
                        aria-label={openSources ? "Collapse sources" : "Expand sources"}
                        className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <ChevronDown
                          className={`size-5 transition-transform ${openSources ? "" : "-rotate-90"}`}
                          aria-hidden
                        />
                      </button>
                    </div>
                    {openSources && (
                    <div id="sources-panel" className="flex flex-col gap-3 px-6 pb-6 sm:px-8 sm:pb-8">
                      <ul className="divide-y divide-border border-y border-border">
                        {sources.map((s) => (
                          <li key={s.url} className="flex items-center gap-3 py-3.5">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
                              <Globe className="size-4" aria-hidden />
                            </span>
                            <div className="flex min-w-0 flex-1 flex-col">
                              <a
                                href={s.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex w-fit items-center gap-1 rounded-sm font-medium text-primary underline-offset-2 outline-none underline focus-visible:ring-2 focus-visible:ring-ring/50"
                              >
                                {s.label}
                                <ExternalLink className="size-3.5" aria-hidden />
                                <span className="sr-only">(opens in a new tab)</span>
                              </a>
                              <span className="truncate text-xs text-muted-foreground">{hostOf(s.url)}</span>
                            </div>
                            <div className="hidden shrink-0 flex-col items-end text-right sm:flex">
                              <span className="text-sm text-foreground">{s.authority}</span>
                              <span className="text-xs text-muted-foreground">Last updated {s.updated}</span>
                            </div>
                            <DeleteButton
                              name={s.label}
                              onDelete={() => removeSource(s.url)}
                              description="It’s removed from the sources the agent consulted. You can add it back any time with Add URL."
                            />
                          </li>
                        ))}
                      </ul>
                      <div className="flex flex-wrap items-center justify-end gap-3">
                        <AddUrlDialog onAdd={addSourceUrl} />
                        <Button onClick={startResearch}>
                          <Search /> Search again
                        </Button>
                      </div>
                    </div>
                    )}
                  </section>

                  {/* Return types — collapsible, open by default */}
                  <section className="border-t border-border" aria-labelledby="returns-heading">
                    <div className="flex items-start justify-between gap-4 p-6 sm:p-8">
                      <div className="flex flex-col gap-1.5">
                      <h3 id="returns-heading" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
                        Return types
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 font-mono text-xs text-muted-foreground" data-numeric>
                          {identified.length}
                        </span>
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        The returns Fin identified. Select the ones to carry forward.
                      </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOpenReturns((v) => !v)}
                        aria-expanded={openReturns}
                        aria-controls="returns-panel"
                        aria-label={openReturns ? "Collapse return types" : "Expand return types"}
                        className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <ChevronDown
                          className={`size-5 transition-transform ${openReturns ? "" : "-rotate-90"}`}
                          aria-hidden
                        />
                      </button>
                    </div>
                    {openReturns && (
                    <div id="returns-panel" className="flex flex-col gap-3 px-6 pb-6 sm:px-8 sm:pb-8">
                      <ul className="divide-y divide-border border-y border-border">
                        <li className="flex items-center gap-6 py-2 text-xs font-medium text-muted-foreground">
                          <span className="size-4 shrink-0" aria-hidden />
                          <span className="w-60 shrink-0">Return type</span>
                          <span className="min-w-0 flex-1 max-w-2xl">Rationale</span>
                          <span className="w-24 shrink-0">
                            <ConfidenceFilterHeader
                              active={confLevels}
                              onChange={setConfLevels}
                              counts={confCounts}
                            />
                          </span>
                          <span className="ml-auto w-16 shrink-0" aria-hidden />
                        </li>
                        {visibleIdentified.map((r) => (
                          <li key={r.id} className="flex items-start gap-6 py-3.5">
                            <Checkbox
                              checked={!!selected[r.id]}
                              onCheckedChange={(v) => toggle(r.id, v === true)}
                              aria-label={`Carry ${r.name} forward`}
                              className="mt-0.5 shrink-0"
                            />
                            <div className="w-60 shrink-0">
                              <div className="text-foreground">{r.name}</div>
                              {r.localName && (
                                <div className="text-sm text-muted-foreground">{r.localName}</div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1 max-w-2xl text-sm text-muted-foreground">
                              {r.rationale}
                            </div>
                            <div className="w-24 shrink-0">
                              {(() => {
                                const sc = identifiedConfidence(r);
                                return sc ? (
                                  <ConfidenceBadge level={sc.level} reason={sc.reason} />
                                ) : (
                                  <span className="text-sm text-muted-foreground">—</span>
                                );
                              })()}
                            </div>
                            <div className="ml-auto shrink-0">
                              <DeleteButton name={r.name} onDelete={() => remove(r.id)} />
                            </div>
                          </li>
                        ))}
                        {identified.length === 0 && (
                          <li className="py-8 text-center text-sm text-muted-foreground">
                            No return types yet — use “Add return type” below.
                          </li>
                        )}
                        {identified.length > 0 && visibleIdentified.length === 0 && (
                          <li className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
                            No return types at this confidence level.
                            <button
                              type="button"
                              onClick={() => setConfLevels(new Set())}
                              className="rounded-sm font-medium text-primary outline-none underline focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                              Clear filter
                            </button>
                          </li>
                        )}
                      </ul>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        {identified.length > 0 ? (
                          <div className="flex items-center gap-3 text-sm">
                            <span className="text-muted-foreground">
                              <span className="font-medium text-foreground" data-numeric>{selectedCount}</span> of{" "}
                              <span data-numeric>{identified.length}</span> selected to carry forward
                            </span>
                            <button
                              type="button"
                              onClick={toggleAll}
                              className="rounded-sm font-medium text-primary outline-none underline focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                              {allSelected ? "Clear all" : "Select all"}
                            </button>
                          </div>
                        ) : (
                          <span />
                        )}
                        <ReturnTypeCombobox
                          existing={identified.map((r) => r.name)}
                          onSelect={addByName}
                          align="end"
                          trigger={
                            <Button variant="outline">
                              <Plus /> Add return type
                            </Button>
                          }
                        />
                      </div>
                    </div>
                    )}
                  </section>

                  {/* Upload material — attach your own files, to a return type or general */}
                  <UploadMaterial returns={identified} materials={materials} setMaterials={setMaterials} />
                </div>

                {/* Continue */}
                <div className="flex items-center justify-between border-t border-border pt-5">
                  <Button variant="ghost" asChild>
                    <Link href="/countries">
                      <ChevronLeft /> Back to Countries
                    </Link>
                  </Button>
                  <Button disabled={selectedCount === 0} asChild={selectedCount > 0}>
                    {selectedCount > 0 ? (
                      <Link href={`/countries/${code}/returns`}>
                        Continue to Return Types <ArrowRight />
                      </Link>
                    ) : (
                      <span>
                        Continue to Return Types <ArrowRight />
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            )}
            </ReadOnlyFieldset>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

/* ── Delete — a light confirm before dropping a row ─────────────────────────── */
function DeleteButton({
  name,
  onDelete,
  description,
}: {
  name: string;
  onDelete: () => void;
  description?: React.ReactNode;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 /> Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-2.5">
            <Fin state="needs-input" size={30} className="shrink-0 text-primary" decorative />
            <AlertDialogTitle>Delete “{name}”?</AlertDialogTitle>
          </div>
          <AlertDialogDescription>
            {description ?? (
              <>
                It&rsquo;s removed from the identified set. To keep it out of the
                onboarding without deleting, just un-check it instead.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep</AlertDialogCancel>
          <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* ── Add URL — hand the agent a source of your own ──────────────────────────── */
function AddUrlDialog({ onAdd }: { onAdd: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [touched, setTouched] = useState(false);
  const bad = !/^https?:\/\/\S+\.\S+/.test(url.trim());

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          setUrl("");
          setTouched(false);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Link2 /> Add URL manually
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <Fin state="listening" size={28} className="shrink-0 text-primary" decorative />
            <DialogTitle>Add a source URL</DialogTitle>
          </div>
          <DialogDescription>
            Point the agent at an official page or guidance. It&rsquo;s added to the sources
            and read into the research when you re-run.
          </DialogDescription>
        </DialogHeader>
        <Field data-invalid={touched && bad}>
          <FieldLabel htmlFor="add-url">URL</FieldLabel>
          <Input
            id="add-url"
            inputMode="url"
            value={url}
            placeholder="https://vero.fi/…"
            aria-invalid={touched && bad}
            onChange={(e) => setUrl(e.target.value)}
          />
          <FieldError>{touched && bad ? "Enter a valid URL." : undefined}</FieldError>
        </Field>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            onClick={() => {
              setTouched(true);
              if (bad) return;
              onAdd(url.trim());
              setOpen(false);
            }}
          >
            Add URL
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Upload material — attach your own files, tagged to a return type ──────────
   You hand the agent documents you already have — a filing, a worked example, a
   spec. Pick which return type it belongs to (or leave it general), then drop
   the files or browse for them. Each one lands in the list with its tag. */
function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function UploadMaterial({
  returns,
  materials,
  setMaterials,
}: {
  returns: ReturnRow[];
  materials: Material[];
  setMaterials: Dispatch<SetStateAction<Material[]>>;
}) {
  const [tag, setTag] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function tagNameOf(id: string) {
    return id === "general"
      ? "General"
      : returns.find((r) => r.id === id)?.name ?? "General";
  }

  function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const tagName = tagNameOf(tag);
    const next: Material[] = Array.from(files).map((f, i) => ({
      id: `mat-${Date.now()}-${i}`,
      name: f.name,
      size: f.size,
      tag,
      tagName,
    }));
    setMaterials((p) => [...p, ...next]);
    if (inputRef.current) inputRef.current.value = "";
    toast.success(
      next.length === 1 ? "Material uploaded" : `${next.length} files uploaded`,
      { description: `Tagged to ${tagName}.` },
    );
  }

  function removeMaterial(id: string) {
    setMaterials((p) => p.filter((m) => m.id !== id));
    toast.success("Material removed");
  }

  return (
    <section className={SETTINGS_ROW} aria-labelledby="material-heading">
      <div className="flex flex-col gap-1.5">
        <h3
          id="material-heading"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground"
        >
          Supporting documents
          {materials.length > 0 && (
            <span
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 font-mono text-xs text-muted-foreground"
              data-numeric
            >
              {materials.length}
            </span>
          )}
        </h3>
        <p className="text-sm text-muted-foreground">
          Add supporting files, optional.
        </p>
        {/* Which return type this material belongs to */}
        <div className="mt-2 flex flex-col gap-2">
          <Label htmlFor="material-tag">Attach to</Label>
          <Select value={tag} onValueChange={setTag}>
            <SelectTrigger id="material-tag" className="w-full">
              <SelectValue placeholder="Select return type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="general">None — keep it general</SelectItem>
              {returns.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 ${
            dragOver
              ? "border-brand-edge bg-brand-quiet"
              : "border-border bg-muted/40 hover:bg-muted"
          }`}
        >
          <span className="flex size-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
            <UploadCloud className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-medium text-foreground">
              Drag &amp; drop files here, or{" "}
              <span className="text-primary underline-offset-2 underline">browse</span>
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              PDF, spreadsheets, images or docs — up to a few at a time.
            </p>
          </div>
          <input
            ref={inputRef}
            type="file"
            multiple
            className="sr-only"
            onChange={(e) => addFiles(e.target.files)}
          />
        </div>

        {/* Uploaded files */}
        {materials.length > 0 && (
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
            {materials.map((m) => (
              <li key={m.id} className="flex items-center gap-3 bg-card p-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
                  <FileText className="size-4" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium text-foreground">{m.name}</span>
                  <span className="text-xs text-muted-foreground" data-numeric>
                    {formatBytes(m.size)}
                  </span>
                </div>
                <span
                  className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline-flex ${
                    m.tag === "general"
                      ? "bg-muted text-muted-foreground"
                      : "border border-brand-edge bg-brand-quiet text-primary"
                  }`}
                >
                  {m.tagName}
                </span>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => removeMaterial(m.id)}
                  aria-label={`Remove ${m.name}`}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
