"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronLeft,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Download,
  Replace,
  RotateCcw,
  Paperclip,
  TriangleAlert,
  Maximize2,
  Undo2,
  FileText,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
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
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { AppSidebar } from "@/components/app-sidebar";
import { OnboardStepper } from "@/components/onboard-stepper";
import { Fin } from "@/components/brand/fin";
import { FinStatus } from "@/components/brand/fin-status";
import {
  makeInitialForms,
  COUNT_WORDS,
  type ReturnForm,
  type FormCard,
  type FormMeta,
  type FormPage,
  type DocSection,
  type DeSection,
  type SchemaNode,
  type Country,
} from "./forms-data";
import { makeGermanyForms } from "./germany-data";

/* The retrieved return set for a country. Germany carries the real German forms
   and the Intrastat schema; every other code falls back to the reference set. */
function formsForCountry(code: string): ReturnForm[] {
  return code === "de" ? makeGermanyForms() : makeInitialForms();
}

/* Step 3 — Tax Form Retrieval. For each confirmed return type the official form
   is retrieved from its publisher; the expert opens each page, reads it, and
   decides which pages carry into the specs. A return can be ready (a form with
   pages), have more than one edition to choose from, or have no form at all.
   Fixture data only — no persistence. */

const countWord = (n: number) => COUNT_WORDS[n] ?? String(n);
const selectedOf = (c: FormCard) => c.pages.filter((p) => p.selected).length;

/* Fin carries every status it hands back — a done mark on success, an error
   state on failure — so the agent is always the voice of the toast. */
const finDone = <Fin state="done" size={18} decorative className="text-settled" />;
const finError = <Fin state="error" size={18} decorative className="text-risk" />;

/* ── The screen ────────────────────────────────────────────────────────────── */

export function TaxFormRetrieval({ country }: { country: Country }) {
  const [forms, setForms] = React.useState<ReturnForm[]>(() => formsForCountry(country.code));
  const [retrying, setRetrying] = React.useState<string | null>(null);

  // the open page viewer: which return, which edition (for an unchosen one), which page index
  const [viewer, setViewer] = React.useState<{ id: string; editionId?: string; index: number } | null>(null);
  // the "use this edition" reason dialog
  const [useEdition, setUseEdition] = React.useState<{ id: string; editionId: string } | null>(null);
  // the "continue without a form" reason dialog
  const [skipForm, setSkipForm] = React.useState<{ id: string; name: string } | null>(null);

  // Real (session-scoped) persistence so the Save control tells the truth and
  // returning to this step restores the work rather than re-deriving fixtures
  // (audit 1.2 / X.1). Hydrated after mount to avoid an SSR/client mismatch.
  const storageKey = `atlas:forms:${country.code}`;
  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) setForms(JSON.parse(raw) as ReturnForm[]);
    } catch {
      /* storage unavailable — fall back to the retrieved fixtures */
    }
  }, [storageKey]);

  // Persist this step's choices for the session; the header "Save draft" and the
  // footer "Save changes" both really save (so the confirmation is true), while
  // matching the control layout of Steps 1–2.
  function persist() {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(forms));
      return true;
    } catch {
      toast.error("Couldn’t save", {
        description: "I couldn’t save — this browser blocked local storage, so nothing was kept.",
        icon: finError,
      });
      return false;
    }
  }
  function saveChanges() {
    if (persist())
      toast.success("Changes saved", {
        description: "Your selections on this step are kept, and restored if you return.",
        icon: finDone,
      });
  }

  const readyForms = forms.filter((f) => f.card && f.included !== false);
  const pagesSelected = readyForms.reduce((n, f) => n + selectedOf(f.card!), 0);
  const reviewCount = forms.filter((f) => f.status === "editions" || f.status === "not-found").length;
  const allReady = reviewCount === 0;

  function updateCard(id: string, fn: (c: FormCard) => FormCard) {
    setForms((prev) => prev.map((f) => (f.id === id && f.card ? { ...f, card: fn(f.card) } : f)));
  }

  function togglePage(id: string, n: number, next: boolean) {
    updateCard(id, (c) => ({
      ...c,
      pages: c.pages.map((p) => (p.n === n ? { ...p, selected: next } : p)),
    }));
  }

  function toggleSelectAll(id: string) {
    setForms((prev) =>
      prev.map((f) => {
        if (f.id !== id || !f.card) return f;
        const all = f.card.pages.every((p) => p.selected);
        return { ...f, card: { ...f.card, pages: f.card.pages.map((p) => ({ ...p, selected: !all })) } };
      }),
    );
  }

  function toggleInclude(id: string, next: boolean) {
    setForms((prev) => prev.map((f) => (f.id === id ? { ...f, included: next } : f)));
  }

  function chooseEdition(id: string, editionId: string, reason: string) {
    setForms((prev) =>
      prev.map((f) => {
        if (f.id !== id || !f.editions) return f;
        const ed = f.editions.find((e) => e.id === editionId)!;
        return {
          ...f,
          status: "ready",
          included: true,
          chosenEditionId: editionId,
          editionReason: reason.trim() || "No reason given",
          card: {
            code: ed.code,
            title: ed.title,
            edition: ed.edition,
            publisher: ed.publisher,
            sourceUrl: ed.sourceUrl,
            meta: ed.meta,
            pages: ed.pages.map((p) => ({ ...p })),
          },
        };
      }),
    );
    setUseEdition(null);
    setViewer(null);
    toast.success("Edition set", {
      description: "I’ve set this edition and kept your reason on the record.",
      icon: finDone,
    });
  }

  function retry(id: string) {
    setRetrying(id);
    window.setTimeout(() => {
      setRetrying(null);
      toast.error("Still no form", {
        description: "I searched again but no published form came back. I’d attach one, or continue without it.",
        icon: finError,
      });
    }, 1400);
  }

  function continueWithout(id: string, reason: string) {
    setForms((prev) =>
      prev.map((f) =>
        f.id === id
          ? {
              ...f,
              status: "ready",
              included: false,
              card: undefined,
              noFormReason: reason.trim() || "No reason given",
            }
          : f,
      ),
    );
    setSkipForm(null);
    toast("Continuing without a form", {
      description: "Your reason is kept with the record. You can attach a form later.",
    });
  }

  // Reverse a skip: back to the not-found panel, where retry/attach live again.
  function resumeRetrieval(id: string) {
    setForms((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, status: "not-found", included: undefined, noFormReason: undefined } : f,
      ),
    );
  }

  // Reverse an edition choice: the other editions are set aside, not deleted, so
  // bring the chooser back (audit 2.2 — a reversible override).
  function reopenEditions(id: string) {
    setForms((prev) =>
      prev.map((f) =>
        f.id === id && f.editions
          ? { ...f, status: "editions", card: undefined, chosenEditionId: undefined, editionReason: undefined }
          : f,
      ),
    );
  }

  function discardAll() {
    setForms(formsForCountry(country.code));
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      /* nothing kept to clear */
    }
    toast("Changes discarded", { description: "The screen is back to the retrieved state." });
  }

  function jumpToReview() {
    const first = forms.find((f) => f.status === "editions" || f.status === "not-found");
    if (!first) return;
    const el = document.getElementById(`return-${first.id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    el?.focus({ preventScroll: true });
  }

  /* resolve the open viewer to a concrete page list + metadata */
  const viewerData = React.useMemo(() => {
    if (!viewer) return null;
    const f = forms.find((x) => x.id === viewer.id);
    if (!f) return null;
    if (viewer.editionId) {
      const ed = f.editions?.find((e) => e.id === viewer.editionId);
      if (!ed) return null;
      return { name: f.name, code: ed.code, edition: ed.edition, meta: ed.meta, pages: ed.pages, canCarry: false, id: f.id };
    }
    if (f.card) {
      return { name: f.name, code: f.card.code, edition: f.card.edition, meta: f.card.meta, pages: f.card.pages, canCarry: f.included !== false, id: f.id };
    }
    return null;
  }, [viewer, forms]);

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      <SidebarInset className="scroll-pt-28 scroll-pb-24 bg-background">
        <Toaster />

        {/* Header */}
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

            <OnboardStepper current={2} />
          </div>
        </header>

        {/* Body */}
        <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 py-8 sm:px-8">
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex max-w-[65ch] flex-col gap-1.5">
                <h2 className="text-xl font-semibold text-foreground">Tax return forms</h2>
                <p className="text-sm text-muted-foreground">
                  The official form for each return type, retrieved from its publisher. Untick any
                  page that should not carry into the specs — explanatory notes usually don&apos;t.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3" aria-live="polite">
                {reviewCount > 0 && (
                  <button
                    type="button"
                    onClick={jumpToReview}
                    aria-label={`Jump to the next of ${reviewCount} items I flagged for you to review`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-attention-edge bg-attention-quiet py-1 pl-1.5 pr-3 text-sm font-medium text-attention-foreground transition-colors hover:bg-attention-quiet/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Fin state="needs-input" size={18} decorative className="shrink-0 text-primary" />
                    <span data-numeric>{reviewCount}</span> to review
                    <span className="text-attention-foreground/70">· next</span>
                    <ChevronDown className="size-4" aria-hidden />
                  </button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Download /> Export PDF <ChevronDown />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-56">
                    <DropdownMenuItem
                      className="justify-between gap-6"
                      onClick={() => toast("Exporting selected pages…")}
                    >
                      All selected pages
                      <span className="text-xs text-muted-foreground" data-numeric>
                        {pagesSelected} pages
                      </span>
                    </DropdownMenuItem>
                    {readyForms.map((f) => (
                      <DropdownMenuItem
                        key={f.id}
                        className="justify-between gap-6"
                        onClick={() => toast(`Exporting ${f.name}…`)}
                      >
                        {f.name}
                        <span className="text-xs text-muted-foreground" data-numeric>
                          {selectedOf(f.card!)} pages
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className="flex flex-col gap-5">
              {forms.map((f, i) => (
                <ReturnCard
                  key={f.id}
                  index={i}
                  f={f}
                  retrying={retrying === f.id}
                  onToggleInclude={(next) => toggleInclude(f.id, next)}
                  onToggleSelectAll={() => toggleSelectAll(f.id)}
                  onTogglePage={(n, next) => togglePage(f.id, n, next)}
                  onOpenPage={(index, editionId) => setViewer({ id: f.id, editionId, index })}
                  onUseEdition={(editionId) => setUseEdition({ id: f.id, editionId })}
                  onRetry={() => retry(f.id)}
                  onContinueWithout={() => setSkipForm({ id: f.id, name: f.name })}
                  onResume={() => resumeRetrieval(f.id)}
                  onReopenEditions={() => reopenEditions(f.id)}
                />
              ))}
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex w-full max-w-[1500px] items-center justify-between gap-4 px-4 py-3 sm:px-8">
            <Button variant="ghost" asChild>
              <Link href={`/countries/${country.code}/returns`}>
                <ChevronLeft /> Back
              </Link>
            </Button>
            <div className="flex items-center gap-3">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost">
                    <Undo2 /> Discard
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <div className="flex items-center gap-2.5">
                      <Fin state="needs-input" size={30} decorative className="shrink-0 text-primary" />
                      <AlertDialogTitle>Discard changes on this step?</AlertDialogTitle>
                    </div>
                    <AlertDialogDescription>
                      Your page selections, edition choices, and attached forms on this screen
                      return to the retrieved state. This cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep working</AlertDialogCancel>
                    <AlertDialogAction onClick={discardAll}>Discard changes</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button variant="outline" onClick={saveChanges}>
                Save changes
              </Button>
              {allReady ? (
                <Button asChild>
                  <Link href={`/countries/${country.code}/rules`}>
                    Continue <ArrowRight />
                  </Link>
                </Button>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span tabIndex={0}>
                      <Button disabled>
                        Continue <ArrowRight />
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>Resolve the {reviewCount} return types still to review</TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>
        </footer>
      </SidebarInset>

      {/* Page viewer */}
      {viewerData && viewer && (
        <PageViewer
          name={viewerData.name}
          code={viewerData.code}
          edition={viewerData.edition}
          meta={viewerData.meta}
          pages={viewerData.pages}
          index={viewer.index}
          canCarry={viewerData.canCarry}
          onIndex={(index) => setViewer((v) => (v ? { ...v, index } : v))}
          onToggleCarry={(n, next) => togglePage(viewerData.id, n, next)}
          onClose={() => setViewer(null)}
        />
      )}

      {/* Use this edition — reason dialog */}
      <UseEditionDialog
        state={useEdition}
        forms={forms}
        onClose={() => setUseEdition(null)}
        onConfirm={(reason) => useEdition && chooseEdition(useEdition.id, useEdition.editionId, reason)}
      />

      {/* Continue without a form — reason dialog */}
      <SkipFormDialog
        state={skipForm}
        onClose={() => setSkipForm(null)}
        onConfirm={(reason) => skipForm && continueWithout(skipForm.id, reason)}
      />
    </SidebarProvider>
  );
}

/* ── A single return type ──────────────────────────────────────────────────── */

function ReturnCard({
  f,
  index,
  retrying,
  onToggleInclude,
  onToggleSelectAll,
  onTogglePage,
  onOpenPage,
  onUseEdition,
  onRetry,
  onContinueWithout,
  onResume,
  onReopenEditions,
}: {
  f: ReturnForm;
  index: number;
  retrying: boolean;
  onToggleInclude: (next: boolean) => void;
  onToggleSelectAll: () => void;
  onTogglePage: (n: number, next: boolean) => void;
  onOpenPage: (index: number, editionId?: string) => void;
  onUseEdition: (editionId: string) => void;
  onRetry: () => void;
  onContinueWithout: () => void;
  onResume: () => void;
  onReopenEditions: () => void;
}) {
  const included = f.included !== false;

  return (
    <section
      id={`return-${f.id}`}
      tabIndex={-1}
      style={{ ["--index" as string]: index }}
      className="rise scroll-mt-24 rounded-xl border border-border bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {f.status === "ready" && f.card && (
        <ReadyBody
          f={f}
          card={f.card}
          included={included}
          onToggleInclude={onToggleInclude}
          onToggleSelectAll={onToggleSelectAll}
          onTogglePage={onTogglePage}
          onOpenPage={(i) => onOpenPage(i)}
          onReopenEditions={onReopenEditions}
        />
      )}

      {f.status === "ready" && !f.card && (
        <SkippedBody name={f.name} reason={f.noFormReason} onResume={onResume} />
      )}

      {f.status === "editions" && f.editions && (
        <EditionsBody
          name={f.name}
          editions={f.editions}
          onOpenPage={(editionId, i) => onOpenPage(i, editionId)}
          onUseEdition={onUseEdition}
        />
      )}

      {f.status === "not-found" && f.notFound && (
        <NotFoundBody
          name={f.name}
          message={f.notFound.message}
          retrying={retrying}
          onRetry={onRetry}
          onContinueWithout={onContinueWithout}
        />
      )}
    </section>
  );
}

/* ── Ready: a form with pages to curate ────────────────────────────────────── */

function ReadyBody({
  f,
  card,
  included,
  onToggleInclude,
  onToggleSelectAll,
  onTogglePage,
  onOpenPage,
  onReopenEditions,
}: {
  f: ReturnForm;
  card: FormCard;
  included: boolean;
  onToggleInclude: (next: boolean) => void;
  onToggleSelectAll: () => void;
  onTogglePage: (n: number, next: boolean) => void;
  onOpenPage: (index: number) => void;
  onReopenEditions: () => void;
}) {
  const selected = selectedOf(card);
  const allSel = card.pages.every((p) => p.selected);
  const someSel = card.pages.some((p) => p.selected);
  const headState: boolean | "indeterminate" = allSel ? true : someSel ? "indeterminate" : false;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-5">
        <div className="flex min-w-0 items-start gap-3">
          <Checkbox
            checked={included ? headState : false}
            onCheckedChange={() => {
              if (!included) {
                onToggleInclude(true);
              } else {
                onToggleSelectAll();
              }
            }}
            aria-label={`Select every page of ${f.name}`}
            className="mt-0.5"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className="text-base font-semibold text-foreground">{f.name}</h3>
              {!included && <Badge variant="neutral">Not carried into specs</Badge>}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span className="truncate">{card.title}</span>
              <FormDetails card={card} />
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
            <span className="text-sm text-muted-foreground" data-numeric>
              {selected} of {card.pages.length} pages selected
            </span>
            {f.editions && (
              <Button variant="ghost" size="sm" onClick={onReopenEditions}>
                <RotateCcw /> Change edition
              </Button>
            )}
            <ReplaceButton name={f.name} />
          </div>
          <a
            href={card.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary underline underline-offset-2"
          >
            Open source <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>
      </div>

      <div
        className={[
          "grid grid-cols-2 gap-4 p-5 transition-opacity sm:grid-cols-3 lg:grid-cols-6",
          included ? "opacity-100" : "opacity-45",
        ].join(" ")}
      >
        {card.pages.map((p, i) => (
          <PageTile
            key={p.n}
            name={f.name}
            meta={card.meta}
            page={p}
            total={card.pages.length}
            carryable
            onToggle={(next) => onTogglePage(p.n, next)}
            onOpen={() => onOpenPage(i)}
          />
        ))}
      </div>
    </>
  );
}

/* ── Editions: choose one of several, and record why ───────────────────────── */

function EditionsBody({
  name,
  editions,
  onOpenPage,
  onUseEdition,
}: {
  name: string;
  editions: NonNullable<ReturnForm["editions"]>;
  onOpenPage: (editionId: string, index: number) => void;
  onUseEdition: (editionId: string) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="text-base font-semibold text-foreground">{name}</h3>
          <Badge variant="attention">
            <TriangleAlert /> {countWord(editions.length)} editions found
          </Badge>
        </div>
        <ReplaceButton name={name} />
      </div>

      <div className="flex flex-col gap-5 p-5">
        <div className="flex items-start gap-2.5 rounded-lg border border-attention-edge bg-attention-quiet px-4 py-3">
          <Fin state="needs-input" size={22} decorative className="mt-0.5 shrink-0 text-primary" />
          <p className="text-sm text-attention-foreground">
            I found {countWord(editions.length).toLowerCase()} editions of this form — the
            publisher&apos;s portal and its own guide don&apos;t match. I suggest you pick the one to
            use and record why, so the choice is on the record.
          </p>
        </div>

        {/* The editions sit side by side so the two can be compared directly. */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {editions.map((ed) => (
            <div key={ed.id} className="flex h-full flex-col gap-3 rounded-lg border border-border p-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-foreground">{ed.edition}</span>
                <span className="text-xs text-muted-foreground">{ed.subtitle}</span>
                <p className="mt-1 text-sm text-muted-foreground">{ed.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {ed.pages.map((p, i) => (
                  <PageTile
                    key={p.n}
                    name={name}
                    meta={ed.meta}
                    page={p}
                    total={ed.pages.length}
                    carryable={false}
                    onOpen={() => onOpenPage(ed.id, i)}
                  />
                ))}
              </div>

              <div className="mt-auto flex items-center justify-between gap-3 pt-1">
                <a
                  href={ed.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary underline underline-offset-2"
                >
                  Open source <ExternalLink className="size-3.5" aria-hidden />
                </a>
                <Button onClick={() => onUseEdition(ed.id)}>Use this edition</Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

/* ── Not found: retry, attach, or continue without ─────────────────────────── */

function NotFoundBody({
  name,
  message,
  retrying,
  onRetry,
  onContinueWithout,
}: {
  name: string;
  message: string;
  retrying: boolean;
  onRetry: () => void;
  onContinueWithout: () => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-border p-5">
        <h3 className="text-base font-semibold text-foreground">{name}</h3>
        <Badge variant="risk">
          <TriangleAlert /> No form found
        </Badge>
      </div>
      <div className="flex flex-col items-center gap-4 p-8 text-center">
        <FinStatus
          variant="panel"
          state="error"
          size={48}
          title={`I couldn’t find a published form for ${name}.`}
          description={message}
        />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="outline" onClick={onRetry} disabled={retrying}>
            <RotateCcw className={retrying ? "animate-spin" : undefined} />
            {retrying ? "Retrying…" : "Retry retrieval"}
          </Button>
          <AttachButton name={name} />
          <Button variant="ghost" onClick={onContinueWithout}>
            Continue without a form
          </Button>
        </div>
        <span className="text-xs text-muted-foreground">PDF only, up to 20 MB.</span>
      </div>
    </>
  );
}

/* ── Skipped: carried forward with no form, with its reason and a way back ──── */

function SkippedBody({
  name,
  reason,
  onResume,
}: {
  name: string;
  reason?: string;
  onResume: () => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-border p-5">
        <h3 className="text-base font-semibold text-foreground">{name}</h3>
        <Badge variant="neutral">No form carried</Badge>
      </div>
      <div className="flex flex-col gap-4 p-5">
        <p className="text-sm text-muted-foreground">
          This return carries no form into the specs. It can still be mapped by hand in the next
          step, or you can bring a form back below.
        </p>
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Reason kept with the record
          </span>
          <p className="text-sm text-foreground">{reason || "No reason given"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={onResume}>
            <RotateCcw /> Bring a form back
          </Button>
        </div>
      </div>
    </>
  );
}

/* ── A page thumbnail: renders the real page, is the open control + carry toggle */

function PageTile({
  name,
  meta,
  page,
  total,
  carryable,
  onToggle,
  onOpen,
}: {
  name: string;
  meta: FormMeta;
  page: FormPage;
  total: number;
  carryable: boolean;
  onToggle?: (next: boolean) => void;
  onOpen: () => void;
}) {
  const selected = page.selected;
  return (
    <div className="flex flex-col gap-2">
      <div
        className={[
          "group relative aspect-[3/4] overflow-hidden rounded-lg border bg-white transition-all",
          carryable && selected
            ? "border-primary ring-1 ring-primary/40"
            : "border-dashed border-input hover:border-muted-foreground/50",
        ].join(" ")}
      >
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Open page ${page.n} of ${name}`}
          className="absolute inset-0 cursor-zoom-in overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0">
            <PaperPage meta={meta} page={page} total={total} base={4.4} />
          </div>
        </button>

        {carryable && onToggle && (
          <span className="absolute left-2 top-2 z-10 grid size-7 place-items-center rounded-md bg-background/90 shadow-sm">
            <Checkbox
              checked={selected}
              onCheckedChange={(v) => onToggle(v === true)}
              aria-label={`Carry page ${page.n} of ${name} forward`}
              className="size-5"
            />
          </span>
        )}

        <span
          className="pointer-events-none absolute right-2 top-2 z-10 grid size-7 place-items-center rounded-md border border-border bg-background/90 text-muted-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
          aria-hidden
        >
          <Maximize2 className="size-3.5" />
        </span>
      </div>

      <div className="flex flex-col gap-0.5 px-0.5">
        <span className="text-xs">
          <span className="font-medium text-foreground" data-numeric>
            Page {page.n}
          </span>{" "}
          <span className="text-muted-foreground">· {page.kind}</span>
        </span>
        <span className="text-[11px] leading-snug text-muted-foreground">
          {carryable && !selected ? "Not carried forward" : page.label}
        </span>
      </div>
    </div>
  );
}

/* ── The full-page viewer (opens on click) ─────────────────────────────────── */

function PageViewer({
  name,
  code,
  edition,
  meta,
  pages,
  index,
  canCarry,
  onIndex,
  onToggleCarry,
  onClose,
}: {
  name: string;
  code: string;
  edition: string;
  meta: FormMeta;
  pages: FormPage[];
  index: number;
  canCarry: boolean;
  onIndex: (i: number) => void;
  onToggleCarry: (n: number, next: boolean) => void;
  onClose: () => void;
}) {
  const page = pages[index];
  const atStart = index === 0;
  const atEnd = index === pages.length - 1;
  const panelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && index < pages.length - 1) onIndex(index + 1);
      else if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, pages.length, onIndex, onClose]);

  // Move focus into the panel on open, keep Tab inside it, and restore focus to
  // the control that opened it on close (WCAG 2.4.3 / 2.1.2; the viewer is a
  // hand-rolled dialog rather than a Radix one).
  React.useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusables = () =>
      panel
        ? Array.from(
            panel.querySelectorAll<HTMLElement>(
              'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null)
        : [];
    (focusables()[0] ?? panel)?.focus();
    function onTab(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const f = focusables();
      if (f.length === 0) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onTab);
    return () => {
      document.removeEventListener("keydown", onTab);
      opener?.focus?.();
    };
  }, []);

  if (!page) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${name} — page ${page.n}`}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-foreground/40 backdrop-blur-sm"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative z-10 flex h-full max-h-[88vh] w-full max-w-[64rem] overflow-hidden rounded-xl border border-border bg-background shadow-2xl outline-none"
      >
        {/* document */}
        <div className="hidden flex-1 overflow-auto bg-muted/40 p-8 md:block">
          <div className="mx-auto w-full max-w-[34rem] rounded-md border border-border bg-white shadow-sm">
            <PaperPage meta={meta} page={page} total={pages.length} base={13} />
          </div>
        </div>

        {/* rail */}
        <aside className="flex w-full flex-col border-l border-border bg-background md:w-[21rem]">
          <div className="flex items-start justify-between gap-3 p-5">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-semibold text-foreground">{name}</h2>
              <span className="text-sm text-muted-foreground">
                {code} · {edition}
              </span>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
              <X />
            </Button>
          </div>

          <div className="flex flex-1 flex-col gap-5 overflow-auto px-5">
            {/* document on small screens */}
            <div className="rounded-md border border-border bg-white md:hidden">
              <PaperPage meta={meta} page={page} total={pages.length} base={10} />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-foreground" data-numeric>
                Page {page.n} of {pages.length} <span className="font-normal text-muted-foreground">· {page.kind}</span>
              </span>
              <span className="text-sm text-muted-foreground">{page.label}</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Agent&apos;s note
              </span>
              <p className="text-sm text-foreground">{page.agentNote}</p>
            </div>

            {canCarry ? (
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3">
                <Checkbox
                  checked={page.selected}
                  onCheckedChange={(v) => onToggleCarry(page.n, v === true)}
                  aria-label="Carry this page forward"
                />
                <span className="text-sm font-medium text-foreground">Carry this page forward</span>
              </label>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                Choose this edition to select its pages.
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-border p-5">
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" size="sm" disabled={atStart} onClick={() => onIndex(index - 1)}>
                <ArrowLeft /> Previous page
              </Button>
              <Button variant="outline" size="sm" disabled={atEnd} onClick={() => onIndex(index + 1)}>
                Next page <ArrowRight />
              </Button>
            </div>
            <span className="text-center text-xs text-muted-foreground">
              Use ← and → to move between pages.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ── The paper document renderer (thumbnail + viewer, one source of truth) ──── */

function PaperPage({
  meta,
  page,
  total,
  base,
}: {
  meta: FormMeta;
  page: FormPage;
  total: number;
  base: number;
}) {
  const doc = page.doc;
  const coverTag = doc.schema ? "Schema" : doc.deSections || doc.idFields ? "Formular" : "Formulaire";
  return (
    <div
      style={{ fontSize: `${base}px` }}
      className="flex w-full flex-col gap-[1em] bg-white px-[1.5em] py-[1.4em] font-sans text-[#1b1b1b]"
    >
      {/* header strip */}
      <div className="flex items-center justify-between text-[0.6em] font-semibold uppercase tracking-[0.12em] text-[#9a9a9a]">
        <span>{meta.authority}</span>
        <span data-numeric>
          {meta.formNo} · {page.n}/{total}
        </span>
      </div>

      {/* cover */}
      {doc.cover && (
        <div className="flex items-start justify-between gap-[1em] border-b border-[#e6e6e6] pb-[0.9em]">
          <div className="flex flex-col gap-[0.35em]">
            <span className="text-[1.3em] font-semibold leading-[1.1]">{meta.docTitle}</span>
            <span className="text-[0.62em] text-[#8a8a8a]">{meta.coverPublisher}</span>
          </div>
          <div className="flex shrink-0 flex-col items-center border border-[#1b1b1b] px-[0.9em] py-[0.45em] leading-none">
            <span className="text-[0.48em] uppercase tracking-[0.18em] text-[#8a8a8a]">{coverTag}</span>
            <span className="mt-[0.3em] text-[1.15em] font-bold" data-numeric>
              {meta.formNo}
            </span>
          </div>
        </div>
      )}

      {/* body */}
      {doc.schema ? (
        <SchemaView node={doc.schema} sub={doc.schemaSub} />
      ) : doc.notes ? (
        <div className="flex flex-col gap-[0.8em]">
          <SectionBar>{doc.notes.heading}</SectionBar>
          {doc.notes.paragraphs.map((p, i) => (
            <p key={i} className="text-[0.66em] leading-[1.6] text-[#555]">
              {p}
            </p>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-[0.9em]">
          {doc.idFields && <IdFieldsView rows={doc.idFields} />}
          {doc.deSections && doc.deColumns && <DeColumnsHeader cols={doc.deColumns} />}
          {doc.deSections?.map((s) => (
            <DeSectionView key={s.letter ?? s.heading} section={s} />
          ))}
          {doc.sections?.map((s) => <SectionView key={s.heading} section={s} />)}
          {doc.table && <LineTableView table={doc.table} />}
          {doc.signature && <SignatureView label={doc.signature} />}
        </div>
      )}

      {/* footer */}
      <div className="mt-[0.3em] flex items-center justify-between border-t border-[#e6e6e6] pt-[0.6em] text-[0.56em] text-[#9a9a9a]">
        <span>{meta.docTitle}</span>
        <span data-numeric>{meta.footerEdition}</span>
      </div>
    </div>
  );
}

function SectionBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-[#f1f1ef] px-[0.7em] py-[0.4em] text-[0.6em] font-semibold uppercase tracking-[0.06em] text-[#3a3a3a]">
      {children}
    </div>
  );
}

function SectionView({ section }: { section: DocSection }) {
  const isId = section.rows.every((r) => !r.grid);
  return (
    <div className="flex flex-col gap-[0.4em]">
      <SectionBar>{section.heading}</SectionBar>
      {isId ? (
        <div className="grid grid-cols-2 gap-[0.6em] pt-[0.2em]">
          {section.rows.map((r) => (
            <div
              key={r.label}
              className={["flex flex-col gap-[0.25em]", r.label === "Adresse" ? "col-span-2" : ""].join(" ")}
            >
              <span className="text-[0.56em] text-[#777]">{r.label}</span>
              <span className="h-[1.5em] rounded-[0.15em] border border-[#dadada] bg-[#fbfbfb]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col">
          {section.rows.map((r) => (
            <div key={r.grid ?? r.label} className="flex items-center gap-[0.6em] py-[0.22em]">
              <span className="flex-1 text-[0.6em] leading-[1.25] text-[#444]">{r.label}</span>
              <span
                className="grid h-[1.5em] w-[2em] shrink-0 place-items-center rounded-[0.15em] bg-[#1b1b1b] text-[0.56em] font-bold text-white"
                data-numeric
              >
                {r.grid}
              </span>
              <AmountCells />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AmountCells() {
  return (
    <span className="flex shrink-0 items-stretch gap-[0.12em]" aria-hidden>
      {Array.from({ length: 9 }).map((_, i) => (
        <span key={i} className="h-[1.5em] w-[0.72em] rounded-[0.08em] border border-[#d8d8d8] bg-white" />
      ))}
      <span className="px-[0.1em] text-[0.7em] font-semibold text-[#999]">,</span>
      {Array.from({ length: 2 }).map((_, i) => (
        <span key={i} className="h-[1.5em] w-[0.72em] rounded-[0.08em] border border-[#d8d8d8] bg-white" />
      ))}
    </span>
  );
}

function LineTableView({ table }: { table: { heading: string; columns: string[]; count: number } }) {
  return (
    <div className="flex flex-col gap-[0.35em]">
      <SectionBar>{table.heading}</SectionBar>
      <div className="flex items-center gap-[0.5em] px-[0.3em] text-[0.5em] font-semibold uppercase tracking-[0.05em] text-[#9a9a9a]">
        {table.columns.map((c, i) => (
          <span key={c} className={i === 0 ? "w-[1.6em]" : "flex-1"}>
            {c}
          </span>
        ))}
      </div>
      <div className="flex flex-col">
        {Array.from({ length: table.count }).map((_, i) => (
          <div key={i} className="flex items-center gap-[0.5em] border-b border-[#eee] py-[0.18em] px-[0.3em]">
            <span className="w-[1.6em] text-[0.52em] text-[#b0b0b0]" data-numeric>
              {i + 1}
            </span>
            {table.columns.slice(1).map((c) => (
              <span key={c} className="h-[0.95em] flex-1 rounded-[0.1em] bg-[#f4f4f4]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function SignatureView({ label }: { label: string }) {
  return (
    <div className="mt-[0.2em] flex items-end justify-between gap-[1em]">
      <span className="text-[0.6em] text-[#555]">{label}</span>
      <span className="h-[1.8em] w-[10em] rounded-[0.15em] border border-[#dadada] bg-[#fbfbfb]" />
    </div>
  );
}

/* ── German form rendering (identification block + Kennziffer sections) ─────── */

function KzChip({ n }: { n: string }) {
  return (
    <span
      className="grid h-[1.5em] min-w-[2em] shrink-0 place-items-center rounded-[0.15em] bg-[#1b1b1b] px-[0.3em] text-[0.56em] font-bold text-white"
      data-numeric
    >
      {n}
    </span>
  );
}

function IdFieldsView({ rows }: { rows: { label: string; grid?: string }[] }) {
  return (
    <div className="flex flex-col gap-[0.4em]">
      <SectionBar>Angaben zum Unternehmer</SectionBar>
      <div className="flex flex-col gap-[0.45em] pt-[0.1em]">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-[0.2em]">
            <span className="flex items-center gap-[0.35em] text-[0.56em] text-[#777]">
              {r.grid && <KzChip n={r.grid} />}
              {r.label}
            </span>
            <span className="h-[1.5em] rounded-[0.15em] border border-[#dadada] bg-[#fbfbfb]" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* The two right-hand amount columns ("Bemessungsgrundlage …" / "Steuer"). */
function DeColumnsHeader({ cols }: { cols: [string, string] }) {
  return (
    <div className="flex items-end gap-[0.5em] text-[0.5em] font-semibold uppercase tracking-[0.04em] text-[#9a9a9a]">
      <span className="flex-1" />
      <span className="w-[11.2em] shrink-0 text-right leading-[1.2]">{cols[0]}</span>
      <span className="w-[11.2em] shrink-0 text-right leading-[1.2]">{cols[1]}</span>
    </div>
  );
}

/* One amount column: a Kennziffer chip + the boxed digits, or an empty slot so
   the net and tax columns stay aligned when a row uses only one of them. */
function DeAmountCol({ kz, show }: { kz?: string; show: boolean }) {
  if (!show) return <span className="w-[11.2em] shrink-0" aria-hidden />;
  return (
    <span className="flex w-[11.2em] shrink-0 items-center justify-end gap-[0.3em]">
      {kz ? <KzChip n={kz} /> : <span className="w-[2em] shrink-0" />}
      <AmountCells />
    </span>
  );
}

function DeSectionView({ section }: { section: DeSection }) {
  return (
    <div className="flex flex-col gap-[0.35em]">
      <SectionBar>
        {section.letter ? `${section.letter} · ${section.heading}` : section.heading}
      </SectionBar>
      <div className="flex flex-col">
        {section.rows.map((r) => (
          <div key={r.label} className="flex items-center gap-[0.5em] py-[0.22em]">
            <span
              className={[
                "flex-1 text-[0.58em] leading-[1.25]",
                r.total ? "font-semibold text-[#1b1b1b]" : "text-[#444]",
              ].join(" ")}
            >
              {r.label}
            </span>
            {r.flag ? (
              <span className="flex w-[22.9em] shrink-0 items-center justify-end gap-[0.4em]">
                {r.netKz && <KzChip n={r.netKz} />}
                <span className="h-[1.5em] w-[1.5em] shrink-0 rounded-[0.1em] border border-[#bdbdbd] bg-white" />
                {r.hint && <span className="text-[0.5em] text-[#8a8a8a]">{r.hint}</span>}
              </span>
            ) : r.total && !r.netKz ? (
              <>
                <span className="w-[11.2em] shrink-0" aria-hidden />
                <DeAmountCol show kz={undefined} />
              </>
            ) : (
              <>
                <DeAmountCol show kz={r.netKz} />
                <DeAmountCol show={!!r.taxKz} kz={r.taxKz} />
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Schema (XSD) rendering — the Intrastat INSTAT/XML tree ─────────────────── */

function OccursBadge({ occurs }: { occurs?: string }) {
  if (!occurs) return null;
  const label =
    occurs === "required" ? "1" : occurs === "optional" ? "0 … 1" : occurs === "repeating" ? "0 … ∞" : occurs;
  const strong = occurs === "required";
  return (
    <span
      className={[
        "rounded-[0.2em] px-[0.3em] py-[0.05em] text-[0.46em] font-semibold uppercase tracking-[0.06em]",
        strong ? "bg-[#1b1b1b] text-white" : "bg-[#ededed] text-[#777]",
      ].join(" ")}
      data-numeric
    >
      {label}
    </span>
  );
}

function SchemaNodeView({ node }: { node: SchemaNode }) {
  return (
    <div className="flex flex-col gap-[0.18em]">
      <div className="flex flex-wrap items-baseline gap-x-[0.4em] gap-y-[0.1em]">
        <span
          className={[
            "font-mono text-[0.62em] font-semibold",
            node.attr ? "italic text-[#8a8a8a]" : "text-[#1b1b1b]",
          ].join(" ")}
        >
          {node.attr ? `@${node.name}` : node.name}
        </span>
        {node.type && <span className="text-[0.54em] text-[#8a8a8a]">{node.type}</span>}
        <OccursBadge occurs={node.occurs} />
      </div>
      {node.note && <p className="text-[0.52em] leading-[1.4] text-[#9a9a9a]">{node.note}</p>}
      {node.values && (
        <div className="flex flex-wrap gap-[0.25em]">
          {node.values.map((v) => (
            <span
              key={v}
              className="rounded-[0.2em] bg-[#f1f1ef] px-[0.35em] py-[0.08em] text-[0.5em] text-[#555]"
            >
              {v}
            </span>
          ))}
        </div>
      )}
      {node.children && (
        <div className="ml-[0.5em] mt-[0.1em] flex flex-col gap-[0.4em] border-l border-[#e6e6e6] pl-[0.7em]">
          {node.children.map((c) => (
            <SchemaNodeView key={(c.attr ? "@" : "") + c.name} node={c} />
          ))}
        </div>
      )}
    </div>
  );
}

function SchemaView({ node, sub }: { node: SchemaNode; sub?: string }) {
  return (
    <div className="flex flex-col gap-[0.6em]">
      {sub && (
        <div className="font-mono text-[0.54em] uppercase tracking-[0.08em] text-[#9a9a9a]">{sub}</div>
      )}
      <SchemaNodeView node={node} />
    </div>
  );
}

/* ── Use this edition — reason dialog ──────────────────────────────────────── */

function UseEditionDialog({
  state,
  forms,
  onClose,
  onConfirm,
}: {
  state: { id: string; editionId: string } | null;
  forms: ReturnForm[];
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState("");
  React.useEffect(() => {
    if (state) setReason("");
  }, [state]);

  const edition =
    state && forms.find((f) => f.id === state.id)?.editions?.find((e) => e.id === state.editionId);
  const editionLabel = edition?.edition.replace(/^Edition /, "") ?? "";

  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <Fin state="needs-input" size={30} decorative className="shrink-0 text-primary" />
            <DialogTitle>Use the {editionLabel} edition</DialogTitle>
          </div>
          <DialogDescription>
            The other edition is set aside, not deleted. Your reason is kept with the record for
            audit purposes.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="edition-reason" className="sr-only">
            Reason
          </Label>
          <Textarea
            id="edition-reason"
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-32"
            placeholder="e.g. the 2026 edition adds code T, which the 2020 one predates"
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onConfirm(reason)}>Use this edition</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Continue without a form — reason dialog ───────────────────────────────── */

function SkipFormDialog({
  state,
  onClose,
  onConfirm,
}: {
  state: { id: string; name: string } | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState("");
  React.useEffect(() => {
    if (state) setReason("");
  }, [state]);

  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <Fin state="needs-input" size={30} decorative className="shrink-0 text-primary" />
            <DialogTitle>Continue without a form for {state?.name}?</DialogTitle>
          </div>
          <DialogDescription>
            No form will carry into the specs for this return. Record why — your reason is kept with
            the record, and you can bring a form back later.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="skip-reason" className="sr-only">
            Reason
          </Label>
          <Textarea
            id="skip-reason"
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-32"
            placeholder="e.g. no official form is published; the return is mapped directly from the rules"
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onConfirm(reason)}>Continue without a form</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Buttons backed by a (prototype) file picker ───────────────────────────── */

function ReplaceButton({ name }: { name: string }) {
  const ref = React.useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length)
            toast.success("Form replaced", { description: `A new file was attached to ${name}.` });
          e.target.value = "";
        }}
      />
      <Button variant="outline" size="sm" onClick={() => ref.current?.click()}>
        <Replace /> Replace form
      </Button>
    </>
  );
}

function AttachButton({ name }: { name: string }) {
  const ref = React.useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length)
            toast.success("Form attached", { description: `A file was attached to ${name}.` });
          e.target.value = "";
        }}
      />
      <Button onClick={() => ref.current?.click()}>
        <Paperclip /> Attach the form
      </Button>
    </>
  );
}

/* One label→value row in the form-details card. */
function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 px-4 py-2.5">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="max-w-[60%] text-right text-sm font-medium text-balance text-foreground">
        {value}
      </dd>
    </div>
  );
}

/* The form's identity (code, document, edition, publisher) tucked behind a
   chevron: a small card with the document headlined and the rest as clean rows.
   The source link lives separately in the card's right-hand controls. */
function FormDetails({ card }: { card: FormCard }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Show form details"
          className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
        >
          <ChevronDown className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 overflow-hidden p-0">
        <div className="flex items-start gap-3 border-b border-border px-4 py-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/50 text-muted-foreground">
            <FileText className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug text-foreground">{card.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground" data-numeric>
              {card.code}
            </p>
          </div>
        </div>
        <dl className="flex flex-col divide-y divide-border">
          <DetailRow label="Edition" value={card.edition} />
          <DetailRow label="Publisher" value={card.publisher} />
        </dl>
      </PopoverContent>
    </Popover>
  );
}
