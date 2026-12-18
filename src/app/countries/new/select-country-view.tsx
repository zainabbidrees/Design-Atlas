"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { useApprovals, onboardedCountries } from "@/lib/approvals";
import { WizardStepper, type WizardStep } from "@/components/wizard-stepper";
import { PAGE_FRAME } from "@/lib/page-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { Fin } from "@/components/brand/fin";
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
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Field,
  FieldLabel,
  FieldError,
} from "@/components/ui/field";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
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
import {
  ChevronRight,
  ChevronDown,
  Check,
  Globe,
  ExternalLink,
  Trash2,
  ArrowRight,
  Search,
  Link2,
} from "lucide-react";

/* ───────────────────────────────────────────────────────────────────────────
   Step 1 — Return Types   ·   /countries/new

   The deployed flow, restyled onto the ATLAS system.

   • Top: the country search + a Search button — you run the agent yourself.
   • Search runs the agent on the selected country; the built Fin "working" state
     plays while it researches in the background.
   • Then the result lands in two parts, the way the real flow shows it:
       1. SOURCES — the official pages the agent consulted for this country
          (general, not tied to any one return type).
       2. RETURN TYPES — the obligations it identified, as a selectable table
          (checkbox · return type · rationale · delete). Checked rows carry
          forward. A name search + Add + Search again sit beneath.

   Black-and-white chrome; purple #38125f only for the primary action, the
   selected state and the focus ring. Width + padding match Step 3. Belgium
   carries the real sources + return-type set; other countries demonstrate it.
   ─────────────────────────────────────────────────────────────────────────── */

type Source = {
  label: string;
  url: string;
  authority: string;
  updated: string;
  byHand?: boolean;
};

type ReturnType = {
  id: string;
  name: string;
  localName?: string;
  rationale: string;
};

type Jurisdiction = {
  code: string;
  name: string;
  flag: string;
  sources: Source[];
  returnTypes: ReturnType[];
};

/* Only jurisdictions NOT already onboarded (those live on the Countries index).
   A country can't be onboarded twice, so the picker never offers the ones that
   already have a record. */
const JURISDICTIONS: { code: string; name: string; flag: string }[] = [
  { code: "fi", name: "Finland", flag: "🇫🇮" },
  { code: "no", name: "Norway", flag: "🇳🇴" },
  { code: "ch", name: "Switzerland", flag: "🇨🇭" },
  { code: "gr", name: "Greece", flag: "🇬🇷" },
  { code: "lu", name: "Luxembourg", flag: "🇱🇺" },
  { code: "sk", name: "Slovakia", flag: "🇸🇰" },
  { code: "si", name: "Slovenia", flag: "🇸🇮" },
  { code: "hr", name: "Croatia", flag: "🇭🇷" },
  { code: "bg", name: "Bulgaria", flag: "🇧🇬" },
  { code: "ee", name: "Estonia", flag: "🇪🇪" },
  { code: "lt", name: "Lithuania", flag: "🇱🇹" },
  { code: "lv", name: "Latvia", flag: "🇱🇻" },
];

/* Belgium — the real sources the agent consults, and the real return-type set
   (the same obligations Steps 2–3 then work). Sources are general to the
   country; they are not pinned to any single return type. */
const BE_SOURCES: Source[] = [
  {
    label: "FPS Finance — VAT",
    url: "https://finance.belgium.be/en/vat",
    authority: "FPS Finance",
    updated: "1 Jan 2026",
  },
  {
    label: "Fisconet+ — administrative guidance",
    url: "https://www.fisconetplus.be",
    authority: "FPS Finance",
    updated: "1 Jan 2026",
  },
  {
    label: "National Bank of Belgium — Intrastat",
    url: "https://www.nbb.be/en/statistics/foreign-trade",
    authority: "National Bank of Belgium",
    updated: "1 Jan 2026",
  },
  {
    label: "EUR-Lex — VAT Directive 2006/112/EC",
    url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32006L0112",
    authority: "European Union",
    updated: "1 Jan 2026",
  },
];

const BE_RETURN_TYPES: ReturnType[] = [
  {
    id: "vat",
    name: "VAT Return",
    localName: "Periodieke btw-aangifte",
    rationale: "Mandatory for all VAT-registered taxable persons.",
  },
  {
    id: "esl",
    name: "VIES Return",
    localName: "Intracommunautaire opgave (ICL)",
    rationale: "Required for intra-Community B2B supplies.",
  },
  {
    id: "listing",
    name: "Annual Client Listing",
    localName: "Jaarlijkse btw-klantenlisting",
    rationale: "Yearly listing of VAT-registered customers supplied over €250.",
  },
  {
    id: "intrastat",
    name: "Intrastat",
    localName: "Intrastataangifte",
    rationale: "Statistical declaration of intra-EU goods movements, above threshold.",
  },
];

/* Other jurisdictions — a generic source + return set so the flow is exercised. */
function genericSources(j: { name: string }): Source[] {
  return [
    {
      label: `${j.name} tax authority — VAT`,
      url: `https://www.google.com/search?q=${encodeURIComponent(j.name + " VAT authority")}`,
      authority: "Tax authority",
      updated: "1 Jan 2026",
    },
    {
      label: "EUR-Lex — VAT Directive 2006/112/EC",
      url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32006L0112",
      authority: "European Union",
      updated: "1 Jan 2026",
    },
  ];
}
function genericReturnTypes(): ReturnType[] {
  return [
    {
      id: "vat",
      name: "VAT Return",
      rationale: "Mandatory for all VAT-registered taxable persons.",
    },
    {
      id: "esl",
      name: "VIES Return",
      rationale: "Required for intra-Community B2B supplies.",
    },
  ];
}

function jurisdictionData(code: string): Jurisdiction {
  const meta = JURISDICTIONS.find((j) => j.code === code)!;
  if (code === "be")
    return { ...meta, sources: BE_SOURCES, returnTypes: BE_RETURN_TYPES };
  return { ...meta, sources: genericSources(meta), returnTypes: genericReturnTypes() };
}

/* The live research trail — hostnames of the sources as they are consulted. */
function trailFor(sources: Source[]): string[] {
  return sources.map((s) => `${hostOf(s.url)} — ${s.authority}`);
}
function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function stepsFor(code: string | null): WizardStep[] {
  return [
    { label: "Return Types", state: "current" },
    {
      label: "Frequencies & Deadlines",
      href: code ? `/countries/${code}/returns` : undefined,
      state: "locked",
    },
    { label: "Tax Form Retrieval", state: "locked" },
    { label: "Form Annotations & Return Boxes", state: "locked" },
    { label: "Tax Rules Generation", state: "locked" },
  ];
}

/* ════════════════════════════════════════════════════════════════════════════ */

type Phase = "idle" | "researching" | "ready";

export function SelectCountryView() {
  const [code, setCode] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [trailStep, setTrailStep] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);

  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [extraSources, setExtraSources] = useState<Source[]>([]);

  const jd = code ? jurisdictionData(code) : null;
  const all = useMemo(() => (jd ? jd.returnTypes : []), [jd]);
  const sources = useMemo(
    () => (jd ? [...jd.sources, ...extraSources] : []),
    [jd, extraSources]
  );
  const trail = useMemo(() => trailFor(sources), [sources]);

  const identified = all.filter((r) => !removed.has(r.id));
  const selectedCount = identified.filter((r) => selected[r.id]).length;
  const allSelected = identified.length > 0 && selectedCount === identified.length;

  // Picking a country only selects it — you run the agent with Search.
  function selectCountry(next: string) {
    setCode(next);
    setSelected({});
    setRemoved(new Set());
    setExtraSources([]);
    setHasSearched(false);
    setPhase("idle");
  }

  function runSearch() {
    if (!code) return;
    setHasSearched(true);
    setPhase("researching");
  }

  // The trail advances, then the results reveal; found rows start selected.
  useEffect(() => {
    if (phase !== "researching") return;
    setTrailStep(0);
    const total = trail.length;
    const iv = setInterval(() => setTrailStep((s) => Math.min(s + 1, total)), 460);
    const done = setTimeout(() => {
      clearInterval(iv);
      setPhase("ready");
      if (jd)
        setSelected((p) => ({
          ...Object.fromEntries(jd.returnTypes.map((r) => [r.id, true])),
          ...p,
        }));
    }, total * 460 + 350);
    return () => {
      clearInterval(iv);
      clearTimeout(done);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, trail.length]);

  function toggle(id: string, on: boolean) {
    setSelected((p) => ({ ...p, [id]: on }));
  }
  function toggleAll() {
    if (allSelected) setSelected({});
    else setSelected(Object.fromEntries(identified.map((r) => [r.id, true])));
  }
  function remove(id: string) {
    setSelected((p) => {
      const n = { ...p };
      delete n[id];
      return n;
    });
    setRemoved((p) => new Set(p).add(id));
    toast.success("Return type removed");
  }

  // Add URL — fold your own source into the list; it's read on the next re-run.
  function addSourceUrl(url: string) {
    setExtraSources((p) => [
      ...p,
      { label: hostOf(url), url, authority: "Added by you", updated: "today", byHand: true },
    ]);
    toast.success("Source added", {
      description: hasSearched
        ? "Hit Search again to re-run with it."
        : "Read into the research when you hit Search.",
    });
  }

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset className="bg-background">
        <Toaster />

        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
          <div className={`${PAGE_FRAME} flex flex-col gap-4 py-4`}>
            <div className="flex min-w-0 items-center gap-2">
              <nav aria-label="Breadcrumb" className="min-w-0">
                <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <li>
                    <Link
                      href="/countries"
                      className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      Countries
                    </Link>
                  </li>
                  <ChevronRight className="size-3.5 shrink-0" aria-hidden />
                  <li className="truncate font-medium text-foreground">
                    {jd ? jd.name : "Onboard country"}
                  </li>
                </ol>
              </nav>
            </div>

            <div className="flex items-baseline gap-3">
              <h1 className="text-2xl sm:text-3xl">
                {jd ? (
                  <span className="inline-flex items-center gap-2.5">
                    <span aria-hidden>{jd.flag}</span>
                    {jd.name}
                  </span>
                ) : (
                  "Onboard country"
                )}
              </h1>
              <span className="text-sm text-muted-foreground" data-numeric>
                Step 1 of 5
              </span>
            </div>

            <WizardStepper steps={stepsFor(code)} />
          </div>
        </header>

        {/* Body */}
        <main className={`${PAGE_FRAME} flex flex-1 flex-col gap-6 py-6`}>
          {/* Top toolbar — country search + Search */}
          <section
            aria-labelledby="country-label"
            className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:p-6"
          >
            <div className="flex flex-col gap-2">
              <label id="country-label" className="text-sm font-medium text-foreground">
                Country
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <CountryPicker
                  code={code}
                  busy={phase === "researching"}
                  confirmSwitch={hasSearched}
                  onPick={selectCountry}
                />
                <Button
                  size="lg"
                  onClick={runSearch}
                  disabled={!code || phase === "researching"}
                >
                  <Search />
                  {phase === "researching"
                    ? "Searching…"
                    : hasSearched
                      ? "Search again"
                      : "Search"}
                </Button>
              </div>
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {!jd
                ? "Search for a country, then run the agent to find its return types."
                : phase === "researching"
                  ? `Researching ${jd.name}’s return types…`
                  : !hasSearched
                    ? `Hit Search to research ${jd.name}’s sources and return types.`
                    : `${jd.name} — review the sources and select the return types to carry forward.`}
            </p>
          </section>

          {/* Researching — the built Fin "working" state */}
          {phase === "researching" && jd && (
            <ResearchTrail name={jd.name} lines={trail} step={trailStep} />
          )}

          {/* Ready — sources first, then the return types */}
          {phase === "ready" && jd && (
            <>
              {/* 1 · Sources — general to the country, not per return type */}
              <section className="flex flex-col gap-3" aria-labelledby="sources-heading">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="flex flex-col">
                    <h2 id="sources-heading" className="text-lg font-semibold text-foreground">
                      Sources
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      <span data-numeric>{sources.length}</span> page
                      {sources.length === 1 ? "" : "s"} the agent consulted for {jd.name}
                    </p>
                  </div>
                  <AddUrlDialog onAdd={addSourceUrl} />
                </div>
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                  <ul className="divide-y divide-border">
                    {sources.map((s) => (
                      <li key={s.url} className="flex items-start gap-3 p-4">
                        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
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
                          <span className="truncate text-xs text-muted-foreground">
                            {hostOf(s.url)}
                          </span>
                        </div>
                        <div className="hidden shrink-0 flex-col items-end text-right sm:flex">
                          <span className="inline-flex items-center gap-1.5 text-sm text-foreground">
                            {s.byHand && (
                              <span className="rounded-full border border-brand-edge bg-brand-quiet px-2 py-0.5 text-[11px] font-medium text-primary">
                                Added
                              </span>
                            )}
                            {s.authority}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            Last updated {s.updated}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* 2 · Return types — the selectable table */}
              <section className="flex flex-col gap-4" aria-labelledby="returns-heading">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <h2
                    id="returns-heading"
                    className="text-lg font-semibold text-foreground"
                    aria-live="polite"
                  >
                    <span data-numeric>{identified.length}</span> return type
                    {identified.length === 1 ? "" : "s"} identified
                  </h2>
                  {identified.length > 0 && (
                    <div className="flex items-center gap-3 text-sm">
                      <span className="text-muted-foreground" data-numeric>
                        {selectedCount} selected
                      </span>
                      <button
                        type="button"
                        onClick={toggleAll}
                        className="rounded-sm font-medium text-primary outline-none underline focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        {allSelected ? "Clear all" : "Select all"}
                      </button>
                    </div>
                  )}
                </div>

                {identified.length === 0 ? (
                  <NothingFound name={jd.name} onRetry={runSearch} />
                ) : (
                  <div className="overflow-x-auto">
                    <Table className="border-separate border-spacing-x-0 border-spacing-y-2 [&_tr]:border-0 [&_th]:px-4 [&_th]:pb-1 [&_th]:font-medium [&_td]:border-y [&_td]:border-border [&_td]:bg-card [&_td]:px-4 [&_td]:py-4 [&_td:first-child]:rounded-l-xl [&_td:first-child]:border-l [&_td:last-child]:rounded-r-xl [&_td:last-child]:border-r [&_tr[data-state=selected]_td]:border-brand-edge [&_tr[data-state=selected]_td]:bg-brand-quiet/50">
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-10" />
                          <TableHead className="min-w-44">Return type</TableHead>
                          <TableHead className="min-w-72">Rationale</TableHead>
                          <TableHead className="w-24 text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {identified.map((r) => (
                          <TableRow
                            key={r.id}
                            data-state={selected[r.id] ? "selected" : undefined}
                          >
                            <TableCell className="align-top">
                              <Checkbox
                                checked={!!selected[r.id]}
                                onCheckedChange={(v) => toggle(r.id, v === true)}
                                aria-label={`Carry ${r.name} forward`}
                              />
                            </TableCell>
                            <TableCell className="align-top">
                              <div className="font-medium text-foreground">{r.name}</div>
                              <div className="text-sm text-muted-foreground">
                                {r.localName ?? "—"}
                              </div>
                            </TableCell>
                            <TableCell className="align-top text-sm text-muted-foreground">
                              {r.rationale}
                            </TableCell>
                            <TableCell className="align-top text-right">
                              <DeleteButton name={r.name} onDelete={() => remove(r.id)} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </section>
            </>
          )}
        </main>

        {/* Footer — selected count + Continue */}
        <footer className="sticky bottom-0 z-10 mt-auto border-t border-border bg-card/90 backdrop-blur">
          <div className={`${PAGE_FRAME} flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between`}>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {phase !== "ready" || !jd
                ? "Select a country and run the agent to begin."
                : selectedCount === 0
                  ? "Select at least one return type to continue."
                  : `${selectedCount} return type${selectedCount === 1 ? "" : "s"} selected to carry forward`}
            </p>
            {selectedCount > 0 && code ? (
              <Button size="lg" asChild>
                <Link href={`/countries/${code}/returns`}>
                  Continue to Frequencies & Deadlines <ArrowRight />
                </Link>
              </Button>
            ) : (
              <Button size="lg" disabled>
                Continue to Frequencies & Deadlines <ArrowRight />
              </Button>
            )}
          </div>
        </footer>
      </SidebarInset>
    </SidebarProvider>
  );
}

/* ── Research trail — the built Fin "working" state (src/app/states) ─────────── */
function ResearchTrail({
  name,
  lines,
  step,
}: {
  name: string;
  lines: string[];
  step: number;
}) {
  return (
    <div className="rounded-xl border border-brand-edge bg-brand-quiet/50 p-6 sm:p-8">
      <div className="flex flex-col items-center text-center">
        <Fin state="working" size={96} className="text-primary" title="Fin is researching" />
        <h2 className="mt-4 text-[15px] font-medium text-heading">
          Researching {name}&rsquo;s return types
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Findings populate as they are retrieved. You can keep working.
        </p>
      </div>
      <ul className="mx-auto mt-6 flex max-w-md flex-col gap-2.5" aria-live="polite">
        {lines.map((s, i) => {
          if (i > step) return null;
          const running = i === step;
          return (
            <li key={s} className="flex items-center gap-2 text-[13px] text-muted-foreground">
              {running ? (
                <Spinner className="size-3.5 shrink-0 text-primary" />
              ) : (
                <Check className="size-3.5 shrink-0 text-settled" />
              )}
              {s}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ── Nothing-found — honest, with retry kept live ───────────────────────────── */
function NothingFound({ name, onRetry }: { name: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card px-6 py-12 text-center">
      <Fin state="error" size={48} title="No return types found" />
      <div className="flex max-w-md flex-col gap-1">
        <p className="text-base font-medium text-foreground">
          No return types identified for {name}
        </p>
        <p className="text-sm text-muted-foreground">
          Run the agent again, or add the return types you know by hand below.
        </p>
      </div>
      <Button variant="outline" onClick={onRetry}>
        <Search /> Search again
      </Button>
    </div>
  );
}

/* ── Delete — a light confirm before dropping a row ─────────────────────────── */
function DeleteButton({ name, onDelete }: { name: string; onDelete: () => void }) {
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
      <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
            <AlertDialogTitle className="text-xl">Delete “{name}”?</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-[15px] leading-relaxed">
            Are you sure you want to delete this?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="-mx-6 -mb-6 p-6">
          <AlertDialogCancel>Keep</AlertDialogCancel>
          <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* ── Add URL — hand the agent a source of your own (a URL, not a typed doc) ──── */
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
          <Link2 /> Add URL
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <Fin state="listening" size={28} className="shrink-0 text-primary" decorative />
            <DialogTitle>Add a source URL</DialogTitle>
          </div>
          <DialogDescription>
            Point the agent at an official page. It&rsquo;s added to the sources and read
            in when you re-run.
          </DialogDescription>
        </DialogHeader>
        <Field data-invalid={touched && bad}>
          <FieldLabel htmlFor="add-url">URL</FieldLabel>
          <Input
            id="add-url"
            inputMode="url"
            value={url}
            placeholder="https://finance.belgium.be/…"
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

/* ── Country picker — a real combobox (cmdk): arrow-key listbox navigation ───── */
function CountryPicker({
  code,
  busy,
  confirmSwitch,
  onPick,
}: {
  code: string | null;
  busy: boolean;
  confirmSwitch: boolean;
  onPick: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  // A country that's fully onboarded (every screen approved) can't be onboarded
  // again, so it leaves the picker.
  const { requests } = useApprovals();
  const onboarded = new Set(onboardedCountries(requests).map((c) => c.code));
  const available = JURISDICTIONS.filter((j) => !onboarded.has(j.code));
  const current = code ? JURISDICTIONS.find((j) => j.code === code) : null;

  function choose(next: string) {
    setOpen(false);
    if (next === code) return;
    if (code && confirmSwitch) {
      setPending(next);
      return;
    }
    onPick(next);
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="lg"
            role="combobox"
            aria-expanded={open}
            aria-label="Search countries"
            disabled={busy}
            className="w-full justify-between font-normal sm:w-80"
          >
            {current ? (
              <span className="inline-flex items-center gap-2">
                <span aria-hidden>{current.flag}</span>
                {current.name}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <Search className="size-4" /> Search countries…
              </span>
            )}
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command>
            <CommandInput placeholder="Search countries…" />
            <CommandList>
              <CommandEmpty>No country matches.</CommandEmpty>
              <CommandGroup>
                {available.map((j) => (
                  <CommandItem key={j.code} value={`${j.name} ${j.code}`} onSelect={() => choose(j.code)}>
                    <span aria-hidden className="mr-0.5">
                      {j.flag}
                    </span>
                    {j.name}
                    <span className="ml-auto text-xs uppercase text-muted-foreground" data-numeric>
                      {j.code}
                    </span>
                    {code === j.code && <Check className="ml-2 size-4" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">Change country?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              Switching to{" "}
              <span className="font-medium text-foreground">
                {pending && JURISDICTIONS.find((j) => j.code === pending)?.name}
              </span>{" "}
              restarts the research and discards your return types and selections.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Keep current</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pending) onPick(pending);
                setPending(null);
              }}
            >
              Switch and re-research
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
