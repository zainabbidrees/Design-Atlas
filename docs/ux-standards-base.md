# Our UX base — Nielsen's 10 heuristics + WCAG 2.2 AA

The two standards we judge every ATLAS screen against. Part 1 is the usability
rubric (heuristic evaluation); Part 2 is the accessibility bar. The audit runs
both as one pass: for each screen, score the 10 heuristics *and* run the WCAG AA
checklist.

Sources: [NN/g — 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
(Jakob Nielsen, 1994, last reviewed 2024) · [W3C — WCAG 2 Overview](https://www.w3.org/WAI/standards-guidelines/wcag/).

---

## Part 1 — Nielsen's 10 usability heuristics

Broad rules of thumb, not rigid rules. The third column is where each one
already shows up in ATLAS — our starting read for the audit.

| # | Heuristic | In one line | The ATLAS lens |
|---|---|---|---|
| 1 | **Visibility of system status** | Keep users informed with timely feedback; no consequential action without telling them. | The live research trail, "X of Y confirmed", the stepper, the footer gate messages. **Risk:** Save draft gives feedback for an action that doesn't happen. |
| 2 | **Match system & real world** | Speak the user's language; real-world conventions, natural order. | Strong — tax words kept (jurisdiction, obligation, nil return), DB/code words dropped. |
| 3 | **User control & freedom** | Clear emergency exits; undo/redo; cancel. | Cancel on dialogs, "Keep [current]" on country change. **Risk:** can you undo a Confirm, or a Remove (it's deleted + reasoned)? |
| 4 | **Consistency & standards** | Same word/action = same meaning; follow platform & industry convention (Jakob's Law). | One frame, one colour system. **Risk:** two confirm models (step 1 auto-passes, step 2 confirms all); two "Back" affordances. |
| 5 | **Error prevention** | Prevent problems; constraints, good defaults, confirm before costly actions. | Reason required on remove/correct; Continue gated until clear; uncovered-rules surfaced. Strong. |
| 6 | **Recognition rather than recall** | Make options visible; don't force memory across screens. | Evidence shown *with* the answer; status in words, not mystery marks. **Risk:** stepper isn't clickable, so jumping steps loses context. |
| 7 | **Flexibility & efficiency** | Shortcuts for experts; accelerators; personalization. | Jump-to-review, keyboard focus. **Risk / gap:** no bulk confirm, no cell keyboard nav, no column sort — expert accelerators are thin. |
| 8 | **Aesthetic & minimalist design** | Only what's needed; every extra element competes. | Strong — colour = meaning, hairlines, restraint. **Risk:** the upload bar on every screen; redundant controls per card. |
| 9 | **Help users recognize, diagnose, recover from errors** | Plain language, precise problem, a constructive solution. | Plain messages, Retry on failed research, inline field errors. Good. |
| 10 | **Help & documentation** | Ideally none needed; else searchable, task-focused, in context. | In-context hints (stage purpose, "next part"). **Risk:** the park-vs-delete distinction needs explaining — a recognition failure (see #6). |

**How a heuristic evaluation works:** each reviewer rates issues by severity
(0 = not a problem → 4 = usability catastrophe), tied to the heuristic it
violates. We'll use: **violated · at-risk · good** per heuristic, per screen.

---

## Part 2 — WCAG 2.2 (accessibility)

**The standard.** WCAG 2.2 (published Oct 2023, updated Dec 2024). It has 13
guidelines under **4 principles**, with testable **success criteria** at three
levels: **A, AA, AAA**. Conformance = meeting the criteria. Later versions are
backwards-compatible and only *add* criteria. It's an ISO standard (ISO/IEC
40500) and the basis of the EU's EN 301 549 / European Accessibility Act.

**We target Level AA** — the normal legal and industry bar, and the right one for
a tool approvers drive by keyboard for hours.

### The 4 principles — "POUR"

- **Perceivable** — users can perceive the content (text alternatives, contrast, structure that doesn't rely on sight alone).
- **Operable** — users can operate it (full keyboard, enough time, nothing that seizes, navigable, big-enough targets).
- **Understandable** — readable and predictable, with input help.
- **Robust** — works with assistive tech now and later (valid name/role/value).

### The AA checklist that bites hardest for ATLAS

A dense, table-heavy, keyboard-first tool. The criteria most likely to catch us
(criterion numbers in brackets):

- **Colour contrast** — text ≥ **4.5:1** (large text 3:1) [1.4.3]; icons, borders, UI components, chart marks ≥ **3:1** [1.4.11]. *Colour alone must never carry meaning* [1.4.1] — pair every status colour with a word/icon (we already do).
- **Keyboard** — everything operable by keyboard, no traps [2.1.1, 2.1.2]. The editable cells, the rails, the dialogs all have to work without a mouse.
- **Focus visible** [2.4.7] **and not obscured** [2.4.11, new in 2.2] — our focus ring, *and* the pinned footer / sticky header must not cover a focused control.
- **Target size ≥ 24×24 px** [2.5.8, new in 2.2] — the small icon buttons (delete-row trash, clear-search ✕, row-action ⋯) are the ones to check.
- **Labels, errors, suggestions** — visible labels/instructions [3.3.2], error identified in text [3.3.1], a fix suggested [3.3.3]. Our inline field errors cover this if every control has a real label.
- **Info & relationships** [1.3.1] — tables, headings and form labels expressed in the *markup*, not just visually, so structure survives for a screen reader.
- **Name, Role, Value** [4.1.2] — every custom control (editable cell, stepper, rail node) exposes its state to assistive tech.
- **Status messages** [4.1.3] — the live research trail, toasts, and "X to settle" counts announced to screen readers *without* stealing focus (aria-live).
- **Reflow** [1.4.10] — usable at 320 px / 400% zoom with no horizontal scroll (design.md already mandates 375 px; tables scroll inside their own container).
- **Consistent navigation & identification** [3.2.3, 3.2.4] — the frame and controls stay put and named the same across steps.

---

## How we use this

In the audit, every screen gets two columns of findings:
1. **Heuristics** — which of the 10 it violates / risks, with a severity.
2. **WCAG AA** — which criteria pass / fail, from the checklist above.

Two lenses, one pass. This file is the rubric; the audit is the scorecard.
