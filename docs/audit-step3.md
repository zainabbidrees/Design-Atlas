# Step 3 — Tax Form Retrieval — focused audit

**Scope:** the final `/countries/[code]/forms` screen (`tax-form-retrieval.tsx`,
`forms-data.ts`, `germany-data.ts`), as rebuilt. The original `docs/audit.md`
predates this screen (it covered the old 5-step "Specs & Datasets" Step 3), so
this is its first individual pass.
**Method:** `docs/ux-standards-base.md` — Nielsen's 10 heuristics + WCAG 2.2 AA,
run as one pass, checked live in the browser (DOM/computed styles, keyboard,
contrast, reflow) on the Germany set (5 returns) and the Belgium set (editions +
not-found states).

---

## Part 1 — Heuristics (violated · at-risk · good)

| # | Heuristic | Verdict | Notes |
|---|---|---|---|
| 1 | Visibility of status | **good** | Counts are live (`aria-live`); every save really persists (sessionStorage) so the confirmation is true; Fin voices findings and toasts; the stepper shows position. |
| 2 | Match real world | **good** | Real form language kept (Kennziffer, Vordruckmuster, USt 1 A, Einlagebogen); authentic return-type names from the Fixed Fields enum. |
| 3 | User control & freedom | **good** (was at-risk) | Discard confirms; skip is reversible ("Bring a form back"); **edition choice is now reversible** ("Change edition" reopens the chooser — matches the "set aside, not deleted" copy); Exclude⇄Include. |
| 4 | Consistency & standards | **good** | Header / `OnboardStepper` / footer now match Steps 1–2; one colour system; links underlined everywhere. |
| 5 | Error prevention | **good** | Continue gated until every return is resolved (tooltip says how many remain); reason required for edition choice and for continuing without a form. |
| 6 | Recognition over recall | **good** | Each page shows the real document + a per-page agent note; status in words + icon; form identity one click away (Details). |
| 7 | Flexibility & efficiency | **good** | ←/→ page nav + Esc in the viewer; select-all per form; jump-to-review; Export-PDF per form. |
| 8 | Aesthetic & minimalist | **good** (was at-risk) | The form metadata moved off the card into a Details popover; the redundant page/return-count summaries were removed. |
| 9 | Error recovery | **good** | Fin error states for not-found / failed retry, with Retry / Attach / Continue. |
| 10 | Help & documentation | **good** | In-context agent notes; the park (Exclude / untick) vs. skip distinction is explained in copy. |

**Park vs. delete (the Exclude-reason decision).** By the audit's own model a
reversible *park* needs no rationale, only a *delete* does. **Exclude** keeps the
form and its pages and is undone by **Include**, so it is a park — like unticking
a page or Step 1's carry-forward — and correctly captures **no** reason.
"Continue without a form" is different: it resolves a return that has *no* form,
so it records a why (and is reversible). This asymmetry is intentional and
audit-consistent.

---

## Part 2 — WCAG 2.2 AA

| Criterion | Status | Evidence |
|---|---|---|
| 1.3.1 Info & relationships | **pass** | Heading order H1→H2→H3 with no skips; **stepper now in a `nav` landmark**; `main`/`header`/`footer` present. |
| 1.4.1 Use of colour | **pass** (fixed) | Status via badge **icon + word**; selected pages via border + ring + checkbox; **links now always underlined** (were colour-only). |
| 1.4.3 Contrast (text) | **pass** | Muted text and the 11px field labels ≥ 4.5:1; the Fin attention alert measures **6.04:1**. |
| 1.4.10 Reflow | **pass** (fixed) | The card's right-hand controls now **wrap** — no horizontal scroll at 360 px (was overflowing). |
| 1.4.11 Non-text contrast | **pass** | Focus ring / selected-ring use the brand; status borders paired with text. |
| 2.1.1 / 2.1.2 Keyboard / no trap | **pass** | Viewer: focus moves in, Tab is trapped, Esc closes, focus restores to the opener; ←/→ paging; Details is a Radix popover. |
| 2.4.3 Focus order | **pass** | Viewer manages focus in/out; popover returns focus to its trigger. |
| 2.4.7 Focus visible | **pass** | Focus-visible outline/ring on controls (3px outline observed). |
| 2.4.11 Focus not obscured | **pass** | `scroll-pt`/`scroll-pb` on the scroll container keep the sticky header/footer off a focused control. |
| 2.5.8 Target size | **pass (via spacing exception)** | Carry checkboxes 20px, select-all 16px — below 24px, but each is isolated (nearest target > 24px away), so the WCAG 2.5.8 **spacing exception** applies. The Details control was raised 22→24 px. *Recommend* raising the checkboxes for comfort (not required). |
| 3.3.1–3.3.3 Labels / errors | **pass** | Every control has a visible label or `aria-label` (0 unnamed interactive elements); reason fields labelled; failures stated in plain Fin language. |
| 4.1.2 Name, role, value | **pass** | Custom controls (checkbox buttons, viewer dialog, popover) expose role/label/state. |
| 4.1.3 Status messages | **pass** | Dynamic counts in `aria-live="polite"`; toasts via the sonner live region. |

---

## Fixes applied in this pass

1. **1.4.1 / links** — all links always underlined (shared `link` variant + the Open source anchors).
2. **1.4.10 reflow** — the card's right-hand controls wrap instead of overflowing at ~320–360 px.
3. **H3 reversibility** — "Change edition" reopens the chooser after a choice (the other edition was only ever "set aside").
4. **1.3.1 landmark** — the stepper is wrapped in a `nav` with an accessible name.
5. **2.5.8** — the form-details control raised to 24 px.

## Remaining / by design

- **2.5.8 checkboxes** — pass via the spacing exception; could be raised to 24 px for comfort (cosmetic).
- **Exclude** — reason-free by design (it's a reversible park; see above).
- **The page viewer is a hand-rolled modal** with manual focus management rather than a Radix Dialog. It passes the keyboard/focus criteria as tested, but a library dialog would be more robust against edge cases — a candidate refactor, not a defect.

**Verdict:** against the applicable heuristics and the WCAG 2.2 AA checklist, Step 3
now passes, with the three items above noted (one cosmetic, one by-design, one a
future hardening). Verified live; typecheck and console clean.
