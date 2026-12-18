"use client";

import * as React from "react";
import { returnTypeNamesForCountry } from "@/lib/country-returns";

/* ── Wizard overlay store ──────────────────────────────────────────────────────
   One country-keyed overlay on the canonical onboarding data, so anything the
   expert adds by hand at ANY step (a return type, a source, a supporting
   document, a box) becomes part of that country's working data and flows forward
   to every later step — instead of dying as local UI state on one screen.

   It is the user's EDITS on top of the researched data, not a copy of it: the
   canonical return types still come from country-returns; this records what was
   added, removed, or de-selected on top. Persisted to sessionStorage (same place
   Step 3's form drafts live), keyed `atlas:wizard:${code}`, with the same
   parse-guard pattern so a stale or malformed draft is discarded, not crashed on.

   Keyed by return-type NAME — the identity Steps 1, 4 and 6 already use. */

/* A source the agent (or the expert) points at — same shape Step 1 uses. */
export type WizardSource = {
  label: string;
  url: string;
  authority: string;
  updated: string;
  byHand?: boolean;
};

/* An uploaded supporting file — same shape Step 1's "Supporting documents" uses.
   `tag` is "general" or the return type it belongs to. */
export type WizardDoc = {
  id: string;
  name: string;
  size: number;
  tag: string;
  tagName: string;
};

/* A return type the expert added by hand (not in the researched set). `source` is
   the optional reference they attached when adding it, kept so it survives a
   reload and carries forward with the return type. */
export type AddedReturnType = {
  name: string;
  rationale?: string;
  localName?: string;
  source?: WizardSource;
};

/* A return box the expert added by hand on Step 4. */
export type OverlayBox = { name: string; description: string };

export type WizardOverlay = {
  addedReturnTypes: AddedReturnType[];
  removedReturnTypes: string[]; // canonical names the expert removed
  removalReasons: Record<string, string>; // why a return type was removed/discarded, by name
  deselected: string[]; // names NOT carried forward (unchecked on Step 1)
  sources: WizardSource[]; // sources added by hand
  documents: WizardDoc[]; // supporting files uploaded
  boxesByReturn: Record<string, OverlayBox[]>; // Step 4 hand-added boxes, per return type
};

export const EMPTY_OVERLAY: WizardOverlay = {
  addedReturnTypes: [],
  removedReturnTypes: [],
  removalReasons: {},
  deselected: [],
  sources: [],
  documents: [],
  boxesByReturn: {},
};

const keyFor = (code: string) => `atlas:wizard:${code}`;

/* Read the overlay for a country, defaulting every field so an older draft that
   predates a field still loads. Returns EMPTY_OVERLAY on the server, when nothing
   is stored, or when the stored value is malformed (which it then clears). */
export function loadOverlay(code: string): WizardOverlay {
  if (typeof window === "undefined") return EMPTY_OVERLAY;
  try {
    const raw = sessionStorage.getItem(keyFor(code));
    if (!raw) return EMPTY_OVERLAY;
    const o = JSON.parse(raw);
    if (!o || typeof o !== "object") {
      sessionStorage.removeItem(keyFor(code));
      return EMPTY_OVERLAY;
    }
    return { ...EMPTY_OVERLAY, ...(o as Partial<WizardOverlay>) };
  } catch {
    try {
      sessionStorage.removeItem(keyFor(code));
    } catch {
      /* ignore */
    }
    return EMPTY_OVERLAY;
  }
}

/* Discard a country's overlay entirely. Used when an onboarding is abandoned from
   Step 1 (Back to Countries), so re-onboarding that country later starts clean
   rather than silently resuming the abandoned draft. No-op on the server or when
   storage is unavailable. */
export function clearOverlay(code: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(keyFor(code));
  } catch {
    /* ignore — nothing persisted, nothing to clear */
  }
}

/* The wizard overlay as React state for a country: hydrates from sessionStorage
   after mount (so SSR and first paint show the canonical data, then additions
   appear), and writes back on every change. `update` takes a reducer over the
   current overlay. `hydrated` is false until the stored draft has loaded. */
export function useWizardData(code: string) {
  // The overlay is held together with the country it belongs to, so a country
  // switch never persists one country's overlay under another's key (which would
  // wipe it): the effects below act only when `state.code === code`.
  const [state, setState] = React.useState<{ code: string; data: WizardOverlay }>(() => ({
    code,
    data: EMPTY_OVERLAY,
  }));
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    setState({ code, data: loadOverlay(code) });
    setLoaded(true);
  }, [code]);

  React.useEffect(() => {
    // Never persist under an empty code — before a country is picked there is
    // nothing to save, and writing `atlas:wizard:` would leave a stray key behind.
    if (!loaded || state.code !== code || !code) return;
    try {
      sessionStorage.setItem(keyFor(code), JSON.stringify(state.data));
    } catch {
      /* storage can be unavailable (private mode) — the overlay still works in-memory */
    }
  }, [code, state, loaded]);

  const update = React.useCallback(
    (fn: (o: WizardOverlay) => WizardOverlay) =>
      setState((s) => ({ code: s.code, data: fn(s.data) })),
    [],
  );

  // `hydrated` is true only once the overlay for THIS country has loaded, so a
  // consumer never seeds its state from a stale or empty overlay mid-switch.
  return { overlay: state.data, hydrated: loaded && state.code === code, update };
}

/* ── Pure accessors — the single source every step reads instead of the raw
   static list, so the user's edits are reflected everywhere. ──────────────────── */

const dedupe = (names: string[]): string[] => [...new Set(names)];

/* Every return type for a country after the expert's edits: the researched set,
   plus the ones they added, minus the ones they removed. */
export function effectiveReturnTypes(code: string, o: WizardOverlay): string[] {
  const removed = new Set(o.removedReturnTypes);
  const added = o.addedReturnTypes.map((a) => a.name);
  return dedupe([...returnTypeNamesForCountry(code), ...added]).filter((n) => !removed.has(n));
}

/* What Steps 2–6 actually work on: the effective return types the expert chose to
   carry forward (Step 1 de-selections drop out here, not from the set itself).
   Safety net: a de-selection that would carry NOTHING forward is ignored. An empty
   working set traps the wizard — the Step-2 table, and every later step, go blank
   with no row left to re-select — which is never what the expert meant. */
export function carriedForward(code: string, o: WizardOverlay): string[] {
  const de = new Set(o.deselected);
  const eff = effectiveReturnTypes(code, o);
  const kept = eff.filter((n) => !de.has(n));
  return kept.length > 0 ? kept : eff;
}

/* Merge a step's own researched return-type list with the overlay: add the ones
   the expert added by hand, and drop the ones removed or not carried forward. A
   step passes its existing base list (the forms it has fixtures for, the mapped
   boxes, etc.) and keeps its researched set — this only threads the hand-added
   items through and honours removals, so Steps 3–6 stay in step with Steps 1–2
   without surfacing canonical types a step never showed. */
export function applyOverlay(base: string[], o: WizardOverlay): string[] {
  const added = o.addedReturnTypes.map((a) => a.name);
  const all = dedupe([...base, ...added]);
  const dropped = new Set([...o.removedReturnTypes, ...o.deselected]);
  const kept = all.filter((n) => !dropped.has(n));
  // Same safety net as carriedForward: never let a carry-forward de-selection
  // empty a non-empty set (which would blank the step). Explicit removals are
  // still honoured in the fall-back; only the fragile de-selection is ignored.
  if (kept.length > 0) return kept;
  const removed = new Set(o.removedReturnTypes);
  return all.filter((n) => !removed.has(n));
}

/* Whether a return type was added by hand (no researched data behind it), so a
   step can show it in its empty-but-workable state. */
export function isHandAdded(name: string, o: WizardOverlay): boolean {
  return o.addedReturnTypes.some((a) => a.name === name);
}

/* The boxes the expert added by hand for a return type on Step 4. */
export function addedBoxesFor(name: string, o: WizardOverlay): OverlayBox[] {
  return o.boxesByReturn[name] ?? [];
}

/* The supporting documents attached to a return type (or "general"). */
export function documentsForReturn(name: string, o: WizardOverlay): WizardDoc[] {
  return o.documents.filter((d) => d.tag === name);
}
