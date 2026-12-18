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
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Field, FieldLabel, FieldError, FieldDescription } from "@/components/ui/field";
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
import { Pager } from "@/components/pager";
import { toast } from "sonner";
import { NoticeBanner } from "@/components/states/notice-banner";
import { AgentWorking, type WorkPhase } from "@/components/agent-working";
import { rationaleForReturnType } from "@/lib/return-types";
import { PAGE_FRAME } from "@/lib/page-frame";
import { returnTypeNamesForCountry } from "@/lib/country-returns";
import { OnboardStepper } from "@/components/onboard-stepper";
import { ReadOnlyFieldset, ViewOnlyBanner } from "@/components/read-only";
import { useSearchParams, useRouter } from "next/navigation";
import { Fin, type FinState } from "@/components/brand/fin";
import { useWizardData, loadOverlay, clearOverlay } from "@/lib/wizard-data";
import { StableHeight } from "@/components/stable-height";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  Globe,
  ExternalLink,
  Trash2,
  Plus,
  Pencil,
  Link2,
  Lock,
  UploadCloud,
  FileText,
  X,
  Check,
  Search,
  TriangleAlert,
} from "lucide-react";
import { countryMeta } from "@/lib/countries";
import { ALL_COUNTRIES } from "@/lib/countries-data";

/* Step 1 — Return Types. Pick a jurisdiction; the agent researches it (the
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
  /* The references behind this return type. A return type can rest on more than
     one page (the national authority and the EU directive, say), so the Sources
     cell shows the first and tucks the rest behind a chevron. */
  sources: Source[];
};
type Material = {
  id: string;
  name: string;
  size: number;
  /* "general", or the id of the return type this file belongs to. */
  tag: string;
  tagName: string;
};

/* Every jurisdiction from the countries-table export (sorted A–Z). The picker is
   searchable and drops the ones already onboarded, so the full list is fine. */
const JURISDICTIONS = ALL_COUNTRIES.map((c) => ({ code: c.code, name: c.name }));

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
  // The pages Fin consulted for this country stand behind each return type it
  // identified — the national authority portal and the EU VAT Directive. (The
  // exact per-return mapping is the expert's to refine.)
  const s = sourcesFor(name);
  // Same real dataset Step 2 reads, so the identified list matches the returns table.
  return returnTypeNamesForCountry(code).map((rt, i) => ({
    id: slugify(rt) || `rt-${i}`,
    name: rt,
    rationale: rationaleForReturnType(rt),
    sources: s,
  }));
}

function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/* Canonical form for comparing two source URLs, so the same page added twice
   (http vs https, with/without www or a trailing slash, different casing) counts
   as a duplicate and is rejected. */
function normalizeUrl(url: string): string {
  return url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
}

/* Return types page through the identified set so a long list (e.g. 17 for an EU
   country) stays scannable instead of one tall scroll. */
const RETURNS_PAGE_SIZE = 8;

/* The run now hands results back in two passes: first the sources it consulted
   (phase "sources"), which the expert reviews and selects; then, on Continue, a
   second pass (phase "returns") that identifies the return types under them. */
type Phase = "pick" | "working" | "sources" | "returns" | "done";

/* Each pass shows only the task it is actually doing. Pass 1 just finds the
   sources; pass 2 (after Continue) only identifies the return types. */
const SOURCES_PHASES: WorkPhase[] = [
  { state: "thinking", label: "Reading the jurisdiction's tax sources…", to: 45 },
  { state: "working", label: "Gathering the official references…", to: 90 },
  { state: "done", label: "Done — ready for your review.", to: 100 },
];
const RETURNS_PHASES: WorkPhase[] = [
  { state: "thinking", label: "Reviewing the confirmed sources…", to: 40 },
  { state: "working", label: "Drafting the return types and deadlines…", to: 85 },
  { state: "done", label: "Done — ready for your review.", to: 100 },
];

/* Supporting documents are real files the expert picks, so a pick is screened on
   type, size and count before it lands — a bad file is rejected with the reason,
   not silently accepted. The caps are deliberately generous for a prototype. */
const ACCEPT_EXTS = [
  ".pdf", ".xlsx", ".xls", ".csv", ".xml", ".doc", ".docx", ".txt", ".png", ".jpg", ".jpeg",
];
const ACCEPT_ATTR = ACCEPT_EXTS.join(",");
const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB
const MAX_DOCS_PER_LIST = 10;

function screenFiles(
  files: FileList | null,
  currentCount: number,
): { accepted: File[]; reason?: string } {
  const all = files ? Array.from(files) : [];
  if (all.length === 0) return { accepted: [] };
  const ok: File[] = [];
  const rejected: string[] = [];
  for (const f of all) {
    const dot = f.name.lastIndexOf(".");
    const ext = dot >= 0 ? f.name.slice(dot).toLowerCase() : "";
    if (!ACCEPT_EXTS.includes(ext)) rejected.push(`${f.name} — unsupported type`);
    else if (f.size > MAX_FILE_BYTES) rejected.push(`${f.name} — over 20 MB`);
    else ok.push(f);
  }
  const room = Math.max(0, MAX_DOCS_PER_LIST - currentCount);
  let accepted = ok;
  if (ok.length > room) {
    accepted = ok.slice(0, room);
    rejected.push(`only ${MAX_DOCS_PER_LIST} files allowed here`);
  }
  return { accepted, reason: rejected.length ? rejected.join(" · ") : undefined };
}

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
  // Reached Step 1 again from a later step — the stepper carries `?resume=<code>`.
  // The expert has already moved past this step, so it opens as a read-only
  // snapshot (locked): they can look but not edit, and this applies to Step 1 only.
  // Reached Step 1 again from a later step — the stepper's Return Types pill and
  // Step 2's Back button both carry `?resume=<code>`. The expert has moved past
  // this step, so it opens as a read-only snapshot (locked): look but don't edit.
  const resumeCode = params.get("resume") ?? "";
  const locked = !review && resumeCode !== "";
  const readOnly = review || locked;
  const router = useRouter();

  const [code, setCode] = useState(review ? reviewCode : resumeCode || "");
  const [phase, setPhase] = useState<Phase>(review || resumeCode ? "done" : "pick");
  // "You've already started this country" — shown when Start research is pressed on
  // a jurisdiction that already has an unfinished draft (resume vs start over).
  const [resumePrompt, setResumePrompt] = useState(false);

  // Results, populated when a run finishes.
  const [extraSources, setExtraSources] = useState<Source[]>([]);
  const [extra, setExtra] = useState<ReturnRow[]>([]);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [removedSources, setRemovedSources] = useState<Set<string>>(new Set());
  // Sources unchecked in the first-pass review. Absence = checked, so every
  // source starts included; this only drives the row's checkbox state for now.
  const [sourceOff, setSourceOff] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [returnsPage, setReturnsPage] = useState(1);
  // Custom display names the expert sets per return type (keyed by row id). The
  // agent's original name then reads as a subtitle beneath it.
  const [renames, setRenames] = useState<Record<string, string>>({});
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
        sources: a.source ? [a.source] : [],
      })),
    );
    setExtraSources(o.sources);
    setRemoved(new Set(o.removedReturnTypes));
    setMaterials(o.documents);
    // Restore which return types carry forward (everything except the overlay's
    // de-selected set), so a resumed or reviewed step shows the right checks
    // instead of defaulting to none. In the normal flow the overlay is empty, so
    // this just marks them all selected, and onReturnsDone keeps that.
    const deselectedSet = new Set(o.deselected);
    const sel: Record<string, boolean> = {};
    returnTypeNamesForCountry(code).forEach((rt, i) => {
      sel[slugify(rt) || `rt-${i}`] = !deselectedSet.has(rt);
    });
    o.addedReturnTypes.forEach((a, i) => {
      sel[`hand-saved-${i}`] = !deselectedSet.has(a.name);
    });
    setSelected(sel);
    setLocalReady(true);
  }, [code]);

  // Sources and Return types are collapsible — both open by default.
  const [openSources, setOpenSources] = useState(true);
  const [openReturns, setOpenReturns] = useState(true);
  // Return-type rows whose extra sources are expanded (by row id).
  const [openRowSources, setOpenRowSources] = useState<Set<string>>(new Set());
  function toggleRowSources(id: string) {
    setOpenRowSources((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Fin cycles through a few friendly expressions in the result summary, so the
  // mascot feels alive rather than a static icon.
  const [finFace, setFinFace] = useState<FinState>("done");
  useEffect(() => {
    if (phase !== "done" && phase !== "sources") return;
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

  // Sources are available as soon as the first pass finishes; return types only
  // after the expert hits Continue and the second pass runs.
  const showResults = phase === "sources" || phase === "returns" || phase === "done";
  const baseSources = showResults ? sourcesFor(name) : [];
  // Hand-added sources lead (newest first), so what the expert just added is at
  // the top of the list rather than below the researched ones.
  const sources = [...extraSources, ...baseSources].filter((s) => !removedSources.has(s.url));
  const baseRows = phase === "done" ? returnTypesFor(code, name) : [];
  // `removed` holds return-type NAMES (the cross-step identity), so a removal here
  // maps straight onto the overlay the later steps read. Hand-added types lead the
  // list (newest first) so whatever the expert just added sits at the very top,
  // on page 1, ready to review — not buried at the end.
  const identified = [...extra, ...baseRows].filter((r) => !removed.has(r.name));
  const selectedCount = identified.filter((r) => selected[r.id]).length;
  const allSelected = identified.length > 0 && selectedCount === identified.length;

  // Paginate the identified list; safePage clamps a stale page after the set shrinks.
  const returnsPageCount = Math.max(1, Math.ceil(identified.length / RETURNS_PAGE_SIZE));
  const returnsSafePage = Math.min(returnsPage, returnsPageCount);
  const pageRows = identified.slice(
    (returnsSafePage - 1) * RETURNS_PAGE_SIZE,
    returnsSafePage * RETURNS_PAGE_SIZE,
  );

  // Mirror the curated return-type set back to the overlay so Steps 2–6 read it:
  // the ones added by hand, the canonical ones removed, and the ones not carried
  // forward (de-selected). Gated on `localReady` so it never overwrites a saved
  // draft before this step has hydrated from it.
  useEffect(() => {
    // Never write back in a read-only snapshot (review or locked) — the expert
    // is only looking, so the curated set must stay exactly as they left it.
    if (!localReady || !code || readOnly) return;
    const canonical = new Set(returnTypeNamesForCountry(code));
    updateOverlay((o) => ({
      ...o,
      addedReturnTypes: extra.map((r) => ({
        name: r.name,
        rationale: r.rationale,
        localName: r.localName,
        source: r.sources[0] ?? undefined,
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
  }, [localReady, code, extra, removed, selected, extraSources, materials, phase, readOnly]);

  // Leaving Step 1 abandons this onboarding. In the editable step (not a locked
  // resume or an approver's review), discard this country's overlay so a later
  // re-onboard — even of the same country — starts clean rather than silently
  // resuming the abandoned draft. A locked/review visit keeps the real progress.
  function backToCountries() {
    if (!readOnly) clearOverlay(code);
    router.push("/countries");
  }

  function beginResearch() {
    setPhase("working");
  }
  // Wipe this country's in-progress draft (local state + saved overlay) so a fresh
  // research run starts clean. The write-back effect then persists the cleared set.
  function resetDraft() {
    clearOverlay(code);
    setExtra([]);
    setExtraSources([]);
    setRemoved(new Set());
    setRemovedSources(new Set());
    setMaterials([]);
    setSelected({});
    setRenames({});
  }
  function startResearch() {
    if (!code) return;
    // If there's already a saved, unfinished draft for this country, offer to
    // resume it rather than silently overwriting it with a fresh research run.
    const draft = loadOverlay(code);
    const hasDraft =
      draft.addedReturnTypes.length > 0 ||
      draft.removedReturnTypes.length > 0 ||
      draft.deselected.length > 0 ||
      draft.sources.length > 0 ||
      draft.documents.length > 0 ||
      Object.keys(draft.boxesByReturn).length > 0;
    if (hasDraft) {
      setResumePrompt(true);
      return;
    }
    beginResearch();
  }
  // First pass done: hand back the sources for review before identifying returns.
  function onSourcesDone() {
    setPhase("sources");
  }
  // Expert reviewed the sources and hit Continue — run the second pass that
  // identifies the return types under them.
  function continueToReturns() {
    setPhase("returns");
  }
  // Second pass done: newly found return types start selected; anything you
  // already chose (or un-chose, or added by hand) keeps its state across a re-run.
  function onReturnsDone() {
    setSelected((prev) => {
      const next = { ...prev };
      for (const r of returnTypesFor(code, name)) {
        if (!(r.id in next)) next[r.id] = true;
      }
      return next;
    });
    setPhase("done");
  }
  function toggleSource(url: string, on: boolean) {
    setSourceOff((p) => {
      const next = new Set(p);
      if (on) next.delete(url);
      else next.add(url);
      return next;
    });
    invalidateOnSelectionChange();
  }
  // Header checkbox for the sources list: check or clear every source at once.
  function toggleAllSources(on: boolean) {
    setSourceOff((p) => {
      const next = new Set(p);
      for (const s of sources) {
        if (on) next.delete(s.url);
        else next.add(s.url);
      }
      return next;
    });
    invalidateOnSelectionChange();
  }
  // Checking or unchecking a source changes the set the return types were drawn
  // from, so the identified list is now stale: drop back to the sources pass (the
  // return types clear) and nudge the expert to re-run Continue against the new
  // selection. Only fires once per change — after it reverts, we're back in the
  // sources pass where further toggles just adjust the selection.
  function invalidateOnSelectionChange() {
    if (phase === "done" || phase === "returns") {
      invalidateReturns();
      toast("Sources changed", {
        description: "Press Continue to re-identify the return types from the new selection.",
      });
    }
  }

  function toggle(id: string, on: boolean) {
    setSelected((p) => ({ ...p, [id]: on }));
  }
  function selectAll() {
    setSelected(Object.fromEntries(identified.map((r) => [r.id, true])));
  }
  function clearAll() {
    setSelected({});
  }
  // Set (or, with an empty value, clear) a row's display-name override.
  function setRename(id: string, name: string) {
    const v = name.trim();
    setRenames((p) => {
      const next = { ...p };
      if (v === "") delete next[id];
      else next[id] = v;
      return next;
    });
  }
  // A display name you already set on a SIMILAR return type — offered as a
  // Tab-to-fill hint, so e.g. after naming "VAT Return" you can reuse it on
  // "Annual VAT Return" with one keystroke. Similar = sharing two or more words
  // (so "VAT Return" ↔ "Annual VAT Return" matches, but not "VAT IOSS"); the
  // closest renamed one (most shared words) wins.
  function renameHintFor(r: ReturnRow): string {
    if (renames[r.id]) return ""; // this row already has its own display name
    const wordsOf = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9]+/g) ?? []);
    const mine = wordsOf(r.name);
    let best = "";
    let bestOverlap = 1; // need 2+ shared words to count as similar
    for (const o of identified) {
      const display = renames[o.id];
      if (o.id === r.id || !display) continue;
      let overlap = 0;
      for (const w of wordsOf(o.name)) if (mine.has(w)) overlap++;
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        best = display;
      }
    }
    return best;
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
  // Changing the sources makes any return types Fin drew from them stale, so drop
  // back to the sources pass — the return types clear, and the expert re-runs
  // Continue to identify them fresh from the new set of sources.
  function invalidateReturns() {
    if (phase === "done" || phase === "returns") setPhase("sources");
  }
  function removeSource(url: string) {
    setExtraSources((p) => p.filter((s) => s.url !== url));
    setRemovedSources((p) => new Set(p).add(url));
    invalidateReturns();
    toast.success("Source removed", {
      description: "Press Continue to re-identify the return types.",
    });
  }
  // Add a return type by hand from the modal: name is required, rationale and a
  // source URL are optional. It lands selected (so it carries forward), and its
  // source, if given, fills the row's Sources cell and is kept in the overlay.
  function addReturnType({ name, rationale }: { name: string; rationale: string }) {
    const nm = name.trim();
    if (!nm) return;
    const id = `hand-${Date.now()}`;
    // Prepend so the newest addition is first in the list…
    setExtra((p) => [
      { id, name: nm, rationale: rationale.trim() || "Added by hand.", sources: [] },
      ...p,
    ]);
    setSelected((p) => ({ ...p, [id]: true }));
    // …and jump to page 1 so it's on screen to review right away.
    setReturnsPage(1);
    toast.success(`Added “${nm}”`, { description: "Carried forward to every step." });
  }
  function addSourceUrl(url: string) {
    // Guard against adding the same page twice — the dialog blocks this inline,
    // but keep the check here so the list can't hold duplicate sources.
    if (sources.some((s) => normalizeUrl(s.url) === normalizeUrl(url))) {
      toast.error("That source is already in the list.");
      return;
    }
    // Prepend so a just-added source sits at the top of the list, ready to see.
    setExtraSources((p) => [
      { label: hostOf(url), url, authority: "Added by you", updated: "today", byHand: true },
      ...p,
    ]);
    invalidateReturns();
    toast.success("Source added", {
      description: "Press Continue to re-identify the return types.",
    });
  }
  // Attachments on a return type live in the same supporting-documents store, so
  // they persist and carry forward — tagged to the return type by its NAME.
  function addAttachments(returnName: string, displayName: string, files: FileList | null) {
    const current = materials.filter((m) => m.tag === returnName).length;
    const { accepted, reason } = screenFiles(files, current);
    if (reason) toast.error("Some files weren't added", { description: reason });
    if (accepted.length === 0) return;
    const next: Material[] = accepted.map((f, i) => ({
      id: `att-${Date.now()}-${i}`,
      name: f.name,
      size: f.size,
      tag: returnName,
      tagName: displayName,
    }));
    setMaterials((p) => [...next, ...p]);
    toast.success(accepted.length === 1 ? "Attachment added" : `${accepted.length} attachments added`);
  }
  function removeAttachment(id: string) {
    setMaterials((p) => p.filter((m) => m.id !== id));
    toast.success("Attachment removed");
  }

  return (
    <SidebarProvider>
      <AppSidebar active="countries" />
      {/* min-w-0 lets this flex pane shrink below its content's intrinsic width,
          so a wide table scrolls inside its own card instead of pushing the whole
          page wider than the viewport on smaller laptops. */}
      <SidebarInset className="min-w-0">
        <Toaster />

        {/* Already-started guard — picking a country that has an unfinished draft
            offers to resume it or start over (which clears the saved progress). */}
        <AlertDialog open={resumePrompt} onOpenChange={setResumePrompt}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Resume {name}?</AlertDialogTitle>
              <AlertDialogDescription>
                You already have an in-progress onboarding for {name}. Resume where
                you left off, or start over — starting over clears the saved progress
                for {name}.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                onClick={() => {
                  resetDraft();
                  setResumePrompt(false);
                  beginResearch();
                }}
              >
                Start over
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => router.push(`/countries/${code.toLowerCase()}/returns`)}
              >
                Resume
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <div className="flex-1 py-6">
          <div className={`${PAGE_FRAME} flex flex-col gap-6`}>
            {/* Header */}
            <div className="flex items-start gap-2">
              <div className="flex flex-col gap-2">
                {/* Back to Countries lives in the bottom bar now. */}
                <h1 className="text-2xl">Onboard a country</h1>
              </div>
            </div>

            {/* Stepper — pass the code when reviewing or locked so the expert can
                still step forward from here (Step 1 stays read-only, the rest don't). */}
            <OnboardStepper
              current={0}
              code={review ? reviewCode : locked ? resumeCode : undefined}
              review={review}
            />

            {review && <ViewOnlyBanner code={reviewCode} />}
            {locked && (
              <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                <Lock className="size-4 shrink-0" aria-hidden />
                <span>
                  You&rsquo;ve moved on to Frequencies & Deadlines, so this step is locked and read-only.
                </span>
              </div>
            )}
            <ReadOnlyFieldset active={readOnly} mode="explore" className="flex flex-col gap-6">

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
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Label htmlFor="jur">Jurisdiction</Label>
                    {/* Searchable combobox — the list can run long, so you type to
                        filter rather than scroll. Start research lives in the
                        sticky bottom bar, consistent with every other step. */}
                    <JurisdictionPicker value={code} options={available} onChange={setCode} />
                    {/* The reference data the countries table carries for the
                        picked jurisdiction — values to confirm. */}
                    <CountryMetaStrip code={code} />
                  </div>
                </div>
              </div>
            )}

            {/* Researching — first pass finds the sources */}
            {phase === "working" && (
              <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
                <AgentWorking
                  title={`Finding sources for ${name}`}
                  onDone={onSourcesDone}
                  subtasks={["Sources"]}
                  phases={SOURCES_PHASES}
                />
              </div>
            )}

            {/* Done — what the agent found, as one settings-style sheet: a header,
                then each area (Sources, Return types, Upload material) as a labeled
                row — title and note on the left, its content on the right. */}
            {showResults && (
              <div className="flex flex-col gap-6">
                {/* Research turned up nothing automatically — say so and point the
                    expert at the manual "Add source URL" path, rather than a bare
                    empty list that looks broken. */}
                {sources.length === 0 && (
                  <NoticeBanner tone="warning" icon={<TriangleAlert aria-hidden />}>
                    I couldn&rsquo;t pull any sources for {name} automatically. Add them
                    by hand with a URL below, then continue.
                  </NoticeBanner>
                )}
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                  {/* Header — what Fin found. Before the return types are
                      identified, it speaks only to the sources. */}
                  <div className="flex items-start gap-4 p-6 sm:p-8">
                    <Fin state={finFace} size={60} decorative className="shrink-0 text-primary" />
                    <div>
                      <h2 className="text-2xl font-semibold text-foreground">Fin researched {name}</h2>
                      {phase === "done" ? (
                        <p className="mt-1.5 text-base text-muted-foreground">
                          I found{" "}
                          <span className="font-medium text-foreground" data-numeric>{sources.length}</span> source
                          {sources.length === 1 ? "" : "s"} and{" "}
                          <span className="font-medium text-foreground" data-numeric>{identified.length}</span> return type
                          {identified.length === 1 ? "" : "s"}. Review each below, then carry the return types forward.
                        </p>
                      ) : (
                        <p className="mt-1.5 text-base text-muted-foreground">
                          I found{" "}
                          <span className="font-medium text-foreground" data-numeric>{sources.length}</span> source
                          {sources.length === 1 ? "" : "s"}. Review them below, then continue and I&rsquo;ll identify the
                          return types.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Sources — collapsible, open by default */}
                  <section className="border-t border-border" aria-labelledby="sources-heading">
                    <div className="flex items-start gap-3 p-6 sm:p-8">
                      <button
                        type="button"
                        onClick={() => setOpenSources((v) => !v)}
                        aria-expanded={openSources}
                        aria-controls="sources-panel"
                        aria-label={openSources ? "Collapse sources" : "Expand sources"}
                        className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <ChevronDown
                          className={`size-5 transition-transform ${openSources ? "" : "-rotate-90"}`}
                          aria-hidden
                        />
                      </button>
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
                    </div>
                    {openSources && (
                    <div id="sources-panel" className="flex flex-col gap-3 px-6 pb-6 sm:px-8 sm:pb-8">
                      <ul className="divide-y divide-border border-y border-border">
                        {/* Select-all header, matching the Return types table. */}
                        {(() => {
                          const allOn =
                            sources.length > 0 && sources.every((s) => !sourceOff.has(s.url));
                          const someOn = sources.some((s) => !sourceOff.has(s.url));
                          return (
                            <li className="flex items-center gap-3 py-2 text-xs font-medium text-muted-foreground">
                              <Checkbox
                                data-edit=""
                                checked={allOn ? true : someOn ? "indeterminate" : false}
                                onCheckedChange={() => toggleAllSources(!allOn)}
                                disabled={sources.length === 0}
                                aria-label={allOn ? "Clear all sources" : "Include all sources"}
                                className="shrink-0"
                              />
                              <span className="ml-1 w-9 shrink-0" aria-hidden />
                              <span className="min-w-0 flex-1">Source</span>
                              <span className="hidden w-40 shrink-0 text-right sm:block">Authority</span>
                              <span className="w-7 shrink-0" aria-hidden />
                            </li>
                          );
                        })()}
                        {sources.map((s) => (
                          <li key={s.url} className="flex items-center gap-3 py-3.5">
                            {/* Select at the start, globe right beside it; delete at the end. */}
                            <Checkbox
                              data-edit=""
                              checked={!sourceOff.has(s.url)}
                              onCheckedChange={(v) => toggleSource(s.url, v === true)}
                              aria-label={`Include ${s.label}`}
                              className="shrink-0"
                            />
                            <span className="ml-1 flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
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
                            <div className="hidden w-40 shrink-0 flex-col items-end text-right sm:flex">
                              <span className="text-sm text-foreground">{s.authority}</span>
                              <span className="text-xs text-muted-foreground">Last updated {s.updated}</span>
                            </div>
                            <DeleteButton
                              name={s.label}
                              iconOnly
                              onDelete={() => removeSource(s.url)}
                            />
                          </li>
                        ))}
                      </ul>
                      {/* Add URL and Continue now live in the sticky bottom bar,
                          alongside every other step's CTAs. */}
                    </div>
                    )}
                  </section>

                  {/* Second pass — once the sources are confirmed, Fin identifies
                      the return types under them, in place below the sources. */}
                  {phase === "returns" && (
                    <div className="border-t border-border p-6 sm:p-8">
                      <AgentWorking
                        title={`Identifying return types for ${name}`}
                        onDone={onReturnsDone}
                        subtasks={["Return types & deadlines"]}
                        phases={RETURNS_PHASES}
                      />
                    </div>
                  )}

                  {/* Return types + supporting documents — only after the second
                      pass identifies the returns (phase "done"). */}
                  {phase === "done" && (
                  <>
                  {/* Return types — collapsible, open by default */}
                  <section className="border-t border-border" aria-labelledby="returns-heading">
                    <div className="flex items-start justify-between gap-4 p-6 sm:p-8">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => setOpenReturns((v) => !v)}
                          aria-expanded={openReturns}
                          aria-controls="returns-panel"
                          aria-label={openReturns ? "Collapse return types" : "Expand return types"}
                          className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                        >
                          <ChevronDown
                            className={`size-5 transition-transform ${openReturns ? "" : "-rotate-90"}`}
                            aria-hidden
                          />
                        </button>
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
                      </div>
                      {/* Aligned with the heading row, not in a separate strip below. */}
                      <AddReturnTypeDialog
                        existing={identified.map((r) => r.name)}
                        onAdd={addReturnType}
                      />
                    </div>
                    {openReturns && (
                    <div id="returns-panel" className="flex flex-col gap-3 px-6 pb-6 sm:px-8 sm:pb-8">
                      {/* Scroll container, like the shadcn tables on the other steps:
                          on a tight viewport the columns keep their layout and scroll
                          within the card, rather than inflating the page and cutting
                          content off at the edge. */}
                      <div className="-mx-6 overflow-x-auto px-6 sm:-mx-8 sm:px-8">
                      <StableHeight>
                      <ul className="min-w-[820px] divide-y divide-border border-y border-border">
                        <li className="flex items-center gap-6 py-2 text-xs font-medium text-muted-foreground">
                          {/* The header checkbox selects or clears every row. */}
                          <Checkbox
                            data-edit=""
                            checked={
                              allSelected ? true : selectedCount > 0 ? "indeterminate" : false
                            }
                            onCheckedChange={() => (allSelected ? clearAll() : selectAll())}
                            disabled={identified.length === 0}
                            aria-label={allSelected ? "Clear all" : "Select all"}
                            className="shrink-0"
                          />
                          <span className="w-60 shrink-0">Return type</span>
                          <span className="min-w-0 flex-1 max-w-lg">Rationale</span>
                          <span className="w-44 shrink-0">Sources</span>
                          {/* Spacer over the rename + delete actions, pushed flush
                              right so they line up with the Sources-table delete. */}
                          <span className="ml-auto w-[62px] shrink-0" aria-hidden />
                        </li>
                        {pageRows.map((r) => (
                          <li key={r.id} className="flex items-start gap-6 py-3.5">
                            {/* Select leads the row; rename + delete sit at the end. */}
                            <Checkbox
                              data-edit=""
                              checked={!!selected[r.id]}
                              onCheckedChange={(v) => toggle(r.id, v === true)}
                              aria-label={`Carry ${renames[r.id] ?? r.name} forward`}
                              className="mt-0.5 shrink-0"
                            />
                            <div className="w-60 shrink-0">
                              <span className="text-foreground">{renames[r.id] ?? r.name}</span>
                              {renames[r.id] ? (
                                <div className="text-sm text-muted-foreground">{r.name}</div>
                              ) : r.localName ? (
                                <div className="text-sm text-muted-foreground">{r.localName}</div>
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1 max-w-lg text-sm text-muted-foreground">
                              {r.rationale}
                            </div>
                            <div className="w-44 shrink-0 text-sm">
                              {r.sources.length === 0 ? (
                                <span className="text-muted-foreground">—</span>
                              ) : (
                                (() => {
                                  const open = openRowSources.has(r.id);
                                  const more = r.sources.length - 1;
                                  // Collapsed: show the first source. A chevron on
                                  // its left (shown only when there are more) reveals
                                  // the rest in place below it.
                                  const shown = open ? r.sources : r.sources.slice(0, 1);
                                  return (
                                    <div className="flex items-start gap-2">
                                      {more > 0 ? (
                                        <button
                                          type="button"
                                          onClick={() => toggleRowSources(r.id)}
                                          aria-expanded={open}
                                          aria-label={
                                            open
                                              ? "Hide extra sources"
                                              : `Show ${more} more source${more === 1 ? "" : "s"}`
                                          }
                                          className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                                        >
                                          <ChevronDown
                                            className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
                                            aria-hidden
                                          />
                                        </button>
                                      ) : (
                                        // Keep single-source rows aligned with the rest.
                                        <span className="mt-0.5 size-5 shrink-0" aria-hidden />
                                      )}
                                      <div className="flex min-w-0 flex-col gap-1.5">
                                        {shown.map((s) => (
                                          <a
                                            key={s.url}
                                            href={s.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            title={s.label}
                                            className="flex min-w-0 items-center gap-1 rounded-sm text-primary underline-offset-2 outline-none underline focus-visible:ring-2 focus-visible:ring-ring/50"
                                          >
                                            <span className="truncate">{s.label}</span>
                                            <ExternalLink className="size-3 shrink-0" aria-hidden />
                                          </a>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })()
                              )}
                            </div>
                            {/* Rename + delete flush right, aligned with the Sources table. */}
                            <div className="ml-auto flex shrink-0 items-start gap-2.5">
                              <RenameReturnTypeDialog
                                original={r.name}
                                current={renames[r.id] ?? r.name}
                                renamed={!!renames[r.id]}
                                suggestion={renameHintFor(r)}
                                onSave={(nm) => setRename(r.id, nm)}
                                attachments={materials.filter((m) => m.tag === r.name)}
                                onAddFiles={(files) =>
                                  addAttachments(r.name, renames[r.id] ?? r.name, files)
                                }
                                onRemoveAttachment={removeAttachment}
                              />
                              <DeleteButton
                                name={renames[r.id] ?? r.name}
                                iconOnly
                                onDelete={() => remove(r.id)}
                              />
                            </div>
                          </li>
                        ))}
                        {identified.length === 0 && (
                          <li className="py-8 text-center text-sm text-muted-foreground">
                            No return types yet — use “Add return type” above.
                          </li>
                        )}
                      </ul>
                      </StableHeight>
                      </div>
                      {/* Pagination — only once the list runs past a page. */}
                      {returnsPageCount > 1 && (
                        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                          <Pager
                            page={returnsSafePage}
                            pageCount={returnsPageCount}
                            onPageChange={setReturnsPage}
                          />
                        </div>
                      )}
                    </div>
                    )}
                  </section>

                  {/* Supporting documents — attach your own files */}
                  <UploadMaterial materials={materials} setMaterials={setMaterials} />
                  </>
                  )}
                </div>

              </div>
            )}
            </ReadOnlyFieldset>
          </div>
        </div>

        {/* Footer — sticky, consistent with every other onboarding step so the
            action bar stays pinned at the bottom through scroll and paging. Every
            CTA lives here: Add URL and Continue on the sources pass, and Continue
            to Frequencies & Deadlines once the returns are in. */}
        {/* The action bar is on every phase, so it never appears or disappears as
            the step moves — only its CTAs change for what you can do right now. */}
        <footer className="sticky bottom-0 z-20 border-t border-border bg-background/85 backdrop-blur">
            {/* py-4 matches the sidebar's user footer height, so the two bottom
                bars sit on exactly the same line. */}
            <div className={`${PAGE_FRAME} flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between`}>
              <Button variant="ghost" onClick={backToCountries}>
                <ChevronLeft /> Back to Countries
              </Button>
              <div className="flex flex-wrap items-center gap-3">
                {phase === "pick" || phase === "working" ? (
                  // Entry: pick a jurisdiction, then kick off the research (disabled
                  // until a country is chosen, and while the first pass runs).
                  <Button
                    onClick={startResearch}
                    disabled={!code || phase === "working"}
                  >
                    Start research <ArrowRight />
                  </Button>
                ) : phase === "sources" || phase === "returns" ? (
                  // First-pass review: add a source, or continue to identify returns.
                  // The bar stays put while the second pass runs; Continue just
                  // waits (disabled) until the return types are in.
                  <>
                    <AddUrlDialog onAdd={addSourceUrl} existingUrls={sources.map((s) => s.url)} />
                    <Button onClick={continueToReturns} disabled={phase === "returns"}>
                      Continue <ArrowRight />
                    </Button>
                  </>
                ) : locked ? (
                  // Locked = already moved on to Step 2. Keep Continue enabled and
                  // carry `jump` so Step 2 opens straight to its table.
                  <Button asChild>
                    <Link href={`/countries/${code}/returns?jump=1`}>
                      Continue to Frequencies & Deadlines <ArrowRight />
                    </Link>
                  </Button>
                ) : (
                  // Editable done: add a source, then continue (a selection is
                  // required, and the genuine first arrival runs Step 2's research).
                  // Review (approver) stays read-only.
                  <>
                    {!review && <AddUrlDialog onAdd={addSourceUrl} existingUrls={sources.map((s) => s.url)} />}
                    <ReadOnlyFieldset active={review} className="flex">
                      {selectedCount > 0 ? (
                        // Confirm before leaving — Step 1 locks once you move on,
                        // so the sources + return-type selection can't be edited after.
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button>
                              Continue to Frequencies & Deadlines <ArrowRight />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="gap-6 p-6 data-[size=default]:max-w-lg data-[size=default]:sm:max-w-2xl">
                            <AlertDialogHeader>
                              <div className="flex items-center gap-3">
                                <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
                                <AlertDialogTitle className="text-xl">Continue to Frequencies & Deadlines?</AlertDialogTitle>
                              </div>
                              <AlertDialogDescription className="text-[15px] leading-relaxed">
                                Please make sure you&rsquo;ve picked the correct sources and return
                                types. Once you continue to the next step, this step locks and these
                                selections can&rsquo;t be edited.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter className="-mx-6 -mb-6 border-t bg-muted/50 p-6">
                              <AlertDialogCancel>Keep editing</AlertDialogCancel>
                              <AlertDialogAction asChild>
                                <Link href={`/countries/${code}/returns`}>
                                  Continue <ArrowRight />
                                </Link>
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      ) : (
                        <Button disabled>
                          Continue to Frequencies & Deadlines <ArrowRight />
                        </Button>
                      )}
                    </ReadOnlyFieldset>
                  </>
                )}
              </div>
            </div>
          </footer>
      </SidebarInset>
    </SidebarProvider>
  );
}

/* ── Jurisdiction picker — a searchable combobox (cmdk) so a long country list is
      typed-to-filter, not scrolled. Each row carries its ISO code, and non-EU
      jurisdictions are flagged inline. ─────────────────────────────────────────── */
function JurisdictionPicker({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { code: string; name: string }[];
  onChange: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((j) => j.code === value) ?? null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id="jur"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Search jurisdictions"
          className="w-full justify-between font-normal sm:w-[28rem]"
        >
          {current ? (
            <span className="truncate">{current.name}</span>
          ) : (
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              <Search className="size-4" /> Select a country…
            </span>
          )}
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          <CommandInput placeholder="Search countries…" />
          <CommandList>
            <CommandEmpty>No country matches.</CommandEmpty>
            <CommandGroup>
              {options.map((j) => (
                <CommandItem
                  key={j.code}
                  value={`${j.name} ${j.code}`}
                  onSelect={() => {
                    onChange(j.code);
                    setOpen(false);
                  }}
                >
                  {j.name}
                  {value === j.code && <Check className="ml-auto size-4" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ── Country reference strip — the standing data the countries table carries for
      the picked jurisdiction (ISO code · currency · VAT prefix · EU status), laid
      out so each value reads cleanly for review. ───────────────────────────────── */
function CountryMetaStrip({ code }: { code: string }) {
  const m = code ? countryMeta(code) : null;
  if (!m) return null;
  const items = [
    { label: "ISO code", value: code.toUpperCase() },
    { label: "Currency", value: m.currency ?? "—" },
    { label: "VAT prefix", value: m.vatPrefix },
    { label: "EU", value: m.euMember ? "Member state" : "Non-EU" },
  ];
  return (
    <dl className="mt-1 flex w-full items-start gap-x-8 rounded-lg border border-border bg-muted/40 px-4 py-3 sm:w-[28rem]">
      {items.map((it) => (
        <div key={it.label} className="flex shrink-0 flex-col gap-0.5">
          <dt className="whitespace-nowrap text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {it.label}
          </dt>
          <dd className="whitespace-nowrap text-sm font-medium text-foreground" data-numeric>
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ── Delete — a light confirm before dropping a row ─────────────────────────── */
function DeleteButton({
  name,
  onDelete,
  description,
  iconOnly,
  className,
}: {
  name: string;
  onDelete: () => void;
  description?: React.ReactNode;
  /* A compact trash-icon button (used where the control leads the row) instead
     of the default icon-plus-"Delete" button. */
  iconOnly?: boolean;
  className?: string;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        {iconOnly ? (
          <Button
            size="icon-sm"
            variant="ghost"
            data-edit=""
            aria-label={`Delete ${name}`}
            className={`shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive ${className ?? ""}`}
          >
            <Trash2 />
          </Button>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            data-edit=""
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 /> Delete
          </Button>
        )}
      </AlertDialogTrigger>
      {/* Matches the delete confirmation used on the other steps. */}
      <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
            <AlertDialogTitle className="text-xl">Delete “{name}”?</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-[15px] leading-relaxed">
            {description ?? "Are you sure you want to delete this?"}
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

/* ── Add URL — hand the agent a source of your own ──────────────────────────── */
function AddUrlDialog({
  onAdd,
  existingUrls = [],
}: {
  onAdd: (url: string) => void;
  existingUrls?: string[];
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [touched, setTouched] = useState(false);
  const bad = !/^https?:\/\/\S+\.\S+/.test(url.trim());
  // A page already in the sources list can't be added again.
  const duplicate =
    !bad && existingUrls.some((u) => normalizeUrl(u) === normalizeUrl(url));
  const error = touched
    ? bad
      ? "Enter a valid URL."
      : duplicate
        ? "That source is already in the list."
        : undefined
    : undefined;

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
            Point the agent at an official page. It&rsquo;s added to the sources and
            carried forward.
          </DialogDescription>
        </DialogHeader>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="add-url">URL</FieldLabel>
          <Input
            id="add-url"
            inputMode="url"
            value={url}
            placeholder="https://vero.fi/…"
            aria-invalid={!!error}
            onChange={(e) => setUrl(e.target.value)}
          />
          <FieldError>{error}</FieldError>
        </Field>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            onClick={() => {
              setTouched(true);
              if (bad || duplicate) return;
              onAdd(url.trim());
              setUrl("");
              setTouched(false);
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

/* ── Add a return type by hand ───────────────────────────────────────────────────
   Replaces the old catalogue dropdown: the expert names the return type and gives
   a rationale. On confirm it joins the Return types list (selected, so it carries
   forward to every later step). Name is required and can't duplicate one already
   identified; a rationale is required too. */
function AddReturnTypeDialog({
  existing,
  onAdd,
}: {
  existing: string[];
  onAdd: (v: { name: string; rationale: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [rationale, setRationale] = useState("");
  const [touched, setTouched] = useState(false);

  const taken = new Set(existing.map((n) => n.trim().toLowerCase()));
  const trimmed = name.trim();
  const dupe = trimmed !== "" && taken.has(trimmed.toLowerCase());
  const nameError = trimmed === "" ? "Enter a return type name." : dupe ? "That return type is already listed." : "";
  const rationaleError = rationale.trim() === "" ? "Enter a rationale." : "";

  function reset() {
    setName("");
    setRationale("");
    setTouched(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" data-edit="">
          <Plus /> Add return type
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-6 p-6 sm:max-w-2xl sm:p-8">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <Fin state="listening" size={32} className="shrink-0 text-primary" decorative />
            <DialogTitle className="text-xl">Add a return type</DialogTitle>
          </div>
          <DialogDescription>
            Add one the agent missed. It carries forward to every step.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          <Field data-invalid={touched && nameError !== ""}>
            <FieldLabel htmlFor="art-name">Return type name</FieldLabel>
            <Input
              id="art-name"
              value={name}
              placeholder="e.g. Local Sales Tax Return"
              aria-invalid={touched && nameError !== ""}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
            <FieldError>{touched && nameError ? nameError : undefined}</FieldError>
          </Field>
          <Field data-invalid={touched && rationaleError !== ""}>
            <FieldLabel htmlFor="art-rationale">Rationale</FieldLabel>
            <Textarea
              id="art-rationale"
              value={rationale}
              placeholder="Why this return applies."
              rows={4}
              aria-invalid={touched && rationaleError !== ""}
              onChange={(e) => setRationale(e.target.value)}
            />
            <FieldError>{touched && rationaleError ? rationaleError : undefined}</FieldError>
          </Field>
        </div>
        {/* Flush white footer — drop the shared gray bar and divider so it reads
            as one surface with the form above it. */}
        <DialogFooter className="mx-0 mb-0 rounded-none border-t-0 bg-transparent p-0">
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            onClick={() => {
              setTouched(true);
              if (nameError !== "" || rationaleError !== "") return;
              onAdd({ name: trimmed, rationale });
              setOpen(false);
            }}
          >
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Rename — give a return type your own display name ───────────────────────────
   The agent's name for a return type isn't always the label the team uses. Set a
   display name here; the original stays as a subtitle so the mapping is never
   lost. Clearing the field (or Reset) drops back to the original. */
function RenameReturnTypeDialog({
  original,
  current,
  renamed,
  suggestion,
  onSave,
  className,
  attachments,
  onAddFiles,
  onRemoveAttachment,
}: {
  original: string;
  current: string;
  renamed: boolean;
  suggestion?: string;
  onSave: (name: string) => void;
  className?: string;
  attachments: Material[];
  onAddFiles: (files: FileList | null) => void;
  onRemoveAttachment: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // When another return type with this same name already carries a display name,
  // offer it as a gray, Tab-to-fill hint instead of pre-filling the original — so
  // the second time round you press Tab to reuse what you set before.
  const hint = !renamed && suggestion ? suggestion : "";
  const [value, setValue] = useState(hint ? "" : current);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setValue(hint ? "" : current);
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="icon-xs"
          variant="ghost"
          data-edit=""
          aria-label={`Rename ${original}`}
          className={`mt-0.5 shrink-0 text-muted-foreground hover:text-foreground ${className ?? ""}`}
        >
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-6 p-6 sm:max-w-2xl sm:p-8">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <Fin state="listening" size={32} className="shrink-0 text-primary" decorative />
            <DialogTitle className="text-xl">Rename return type</DialogTitle>
          </div>
          <DialogDescription>
            Set a display name. The original — {original} — stays as a subtitle.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          <Field>
            <FieldLabel htmlFor="rename-input">Display name</FieldLabel>
            <Input
              id="rename-input"
              value={value}
              placeholder={hint || original}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                // Tab accepts the gray hint (the name set on the same-named return
                // type) while the field is still empty; otherwise Tab moves on.
                if (e.key === "Tab" && hint && value.trim() === "") {
                  e.preventDefault();
                  setValue(hint);
                  return;
                }
                if (e.key === "Enter") {
                  e.preventDefault();
                  onSave(value.trim() === original ? "" : value);
                  setOpen(false);
                }
              }}
            />
          </Field>
          {/* Attachments — optional, and you can add several. They're stored with
              this return type's supporting documents and carry forward. */}
          <Field>
            <FieldLabel>Attachments</FieldLabel>
            {attachments.length > 0 && (
              <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
                {attachments.map((m) => (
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
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => onRemoveAttachment(m.id)}
                      aria-label={`Remove ${m.name}`}
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex">
              <Button
                type="button"
                variant="outline"
                onClick={() => fileRef.current?.click()}
              >
                <UploadCloud /> Add attachment
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={ACCEPT_ATTR}
              className="sr-only"
              onChange={(e) => {
                onAddFiles(e.target.files);
                if (fileRef.current) fileRef.current.value = "";
              }}
            />
            <FieldDescription>Optional — attach one or more supporting files.</FieldDescription>
          </Field>
        </div>
        <DialogFooter>
          {renamed && (
            <Button
              variant="ghost"
              className="sm:mr-auto"
              onClick={() => {
                onSave("");
                setOpen(false);
              }}
            >
              Reset to original
            </Button>
          )}
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            onClick={() => {
              onSave(value.trim() === original ? "" : value);
              setOpen(false);
            }}
          >
            Save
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
  materials,
  setMaterials,
}: {
  materials: Material[];
  setMaterials: Dispatch<SetStateAction<Material[]>>;
}) {
  const [dragOver, setDragOver] = useState(false);
  // Collapsible like the other cards (Sources, Return types) — open by default.
  const [open, setOpen] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  function addFiles(files: FileList | null) {
    const current = materials.filter((m) => m.tag === "general").length;
    const { accepted, reason } = screenFiles(files, current);
    if (inputRef.current) inputRef.current.value = "";
    if (reason) toast.error("Some files weren't added", { description: reason });
    if (accepted.length === 0) return;
    const next: Material[] = accepted.map((f, i) => ({
      id: `mat-${Date.now()}-${i}`,
      name: f.name,
      size: f.size,
      tag: "general",
      tagName: "General",
    }));
    setMaterials((p) => [...next, ...p]);
    toast.success(
      accepted.length === 1 ? "Material uploaded" : `${accepted.length} files uploaded`,
    );
  }

  function removeMaterial(id: string) {
    setMaterials((p) => p.filter((m) => m.id !== id));
    toast.success("Material removed");
  }

  return (
    <section className="border-t border-border p-6 sm:p-8" aria-labelledby="supporting-docs-heading">
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="supporting-docs-panel"
            aria-label={open ? "Collapse supporting documents" : "Expand supporting documents"}
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ChevronDown
              className={`size-5 transition-transform ${open ? "" : "-rotate-90"}`}
              aria-hidden
            />
          </button>
          <div className="flex flex-col gap-1.5">
            <h3 id="supporting-docs-heading" className="text-lg font-semibold tracking-tight text-foreground">
              Supporting documents
            </h3>
            <p className="text-sm text-muted-foreground">
              Attach anything that helps — a filing you already have, a worked example, or
              guidance. They&rsquo;re kept with this country and carried forward.
            </p>
          </div>
        </div>
        {open && (
        <div id="supporting-docs-panel" className="flex flex-col gap-4">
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
            accept={ACCEPT_ATTR}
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
        )}
      </div>
    </section>
  );
}
