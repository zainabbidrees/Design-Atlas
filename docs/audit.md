# Fintua ATLAS — UX & UI Audit

**Prepared for:** the ATLAS design and product team
**Scope:** the complete onboarding flow — authentication, the Countries index, and
Steps 1–5 (Select Country, Return Types, Specs & Datasets, SQL Review, Approval &
Publish), including the application shell, dialogs, and shared patterns.
**Method:** heuristic evaluation against Nielsen's ten usability heuristics (H1–H10),
assessed in parallel for conformance with WCAG 2.2 at Level AA. Each finding records
the observed behaviour, the affected principle, the user impact, and a recommendation.
**Source of record:** the application source (the hosted build requires authenticated
access). Prototype limitations — fixture data, absent persistence — are identified
where they alter a finding rather than treated as defects in themselves.

### Severity scale (Nielsen)

| | |
|---|---|
| **4 — Critical** | Imperative to resolve before release; causes data loss or blocks the task. |
| **3 — Major** | High priority; materially impairs the task or trust. |
| **2 — Minor** | Should be resolved; adds friction or inconsistency. |
| **1 — Cosmetic** | Resolve as capacity allows. |

### Executive summary

ATLAS is, on the whole, a considered and disciplined piece of design. Its core
principle — pairing each finding with its evidence and recording the rationale for
every human override — is sound and, in places, exemplary (the Step 4 cross-field
validation panel is a model of the approach). The deficiencies fall into four
themes:

1. **State is not durable.** No screen persists its work, and navigating between
   steps re-derives each screen from fixtures, so edits are lost. The visible
   "Save draft" control reinforces a false expectation of safety. *(Critical.)*
2. **The product ships visibly incomplete surfaces** — several primary navigation
   destinations and the post-publication call to action resolve to missing routes.
3. **The audit trail, which is the product's central value, is applied
   inconsistently** — some overrides capture a rationale and some do not.
4. **Accessibility conformance is partial** — strong in structure and language,
   with specific gaps in colour contrast, custom-widget semantics, live-region
   announcements, and keyboard parity.

---

## 1. Application shell & global frame

**Process.** A persistent left navigation (brand mark; Countries, Approvals, Audit
Log, Settings; a user identity card) frames every authenticated screen. Each step
presents a header (contextual back link, title, "Save draft", a progress stepper)
and a fixed footer (Back, a gate message, the primary "Continue").

| # | Finding | Sev | Principle |
|---|---|---|---|
| 1.1 | **No persistence, and state resets on navigation.** No screen writes its work anywhere, and each step re-derives its content from fixtures on mount. Moving forward and returning (e.g., Step 2 → Step 1) silently discards the user's confirmations, corrections, and removals. | 4 | H1, H5 |
| 1.2 | **"Save draft" implies a save that does not occur.** The control is prominent on every screen and performs no action, creating a false sense of safety that compounds 1.1. | 4 | H1, H5 |
| 1.3 | **Primary navigation leads to missing routes.** "Approvals" (which displays a count badge of "2"), "Audit Log", and "Settings" resolve to unavailable pages. A badge that advertises pending work and leads nowhere is actively misleading. | 3 | H1 |
| 1.4 | **No global navigation below the medium breakpoint.** The sidebar is hidden on small viewports with no alternative (no menu affordance), leaving only the in-page back link; a mobile user cannot reach Countries or any sibling destination. | 3 | H1, WCAG 1.4.10 context |
| 1.5 | **No sign-out or account control.** The user identity card is non-interactive; there is no means to sign out or switch account. | 2 | H3 |
| 1.6 | **The stepper is non-interactive.** It communicates position but cannot be used to return to a completed step; movement is one level at a time, contrary to the intended model of free movement between finished steps. | 2 | H3, H7 |
| 1.7 | **Redundant "Back" affordances.** Each step offers both a header link and a footer button to the same destination. | 1 | H4, H8 |
| 1.8 | **Competing button weights.** "Save draft" uses a filled treatment that competes visually with the primary "Continue", weakening the action hierarchy. | 1 | H8 |
| 1.9 | **The stepper's horizontal overflow has no scroll affordance** (the scrollbar is suppressed); on narrow viewports later steps are clipped with no indication they exist. | 2 | H1 |
| 1.10 | **Role switching is a prototype device.** "View as developer" / "View as second-level approver" simulate permissions that, in production, are account-based and must enforce separation of duties — presently unenforced. | — | noted |

**Accessibility (shell).**
- **1.4.11 Focus Not Obscured (AA, 2.2):** confirm the fixed footer and sticky header never conceal a focused control while tabbing.
- **4.1.3 Status Messages (AA):** the live research trail, toast notifications, and dynamic counts ("N to settle") require polite live-region announcement without moving focus.
- **2.5.8 Target Size (AA, 2.2):** several icon-only controls sit at or below 24×24 px once spacing is accounted for.

---

## 2. Authentication

**Process.** Work email and password are accepted without validation ("anything signs
in") and route to the Countries index. Role is, in the real model, determined by the
account (e.g., the reviewer identity), not by the sign-in screen.

| # | Finding | Sev | Principle |
|---|---|---|---|
| 2.1 | **"Forgot it?" is inert.** A visible control with no behaviour. | 2 | H1, H9 |
| 2.2 | **The signed-in role is neither shown nor confirmable.** Because the account silently determines whether the user is an expert or a reviewer, signing in with the wrong identity grants the wrong capabilities with no indication of the active role. | 3 (when live) | H6 |
| 2.3 | **No validation or error handling** (acknowledged prototype gap): the production integration must identify input errors in text and suggest correction. | — | H9, WCAG 3.3.1 / 3.3.3 |

---

## 3. Step 1 — Country onboarding

### 3A. Countries index

**Process.** Triage every jurisdiction and begin a new onboarding; deliberately a
working index rather than a landing page.

**Controls.** Primary "Onboard country"; status filter chips with counts (All, In
progress, Needs you, Live); clearable search; a results table (Jurisdiction, Status,
Stage, Obligations, Review, Owner, Last activity, actions); a per-row menu (Open, Edit
details, Duplicate, Remove); pagination; an empty state; a supporting-material bar.

| # | Finding | Sev | Principle |
|---|---|---|---|
| 3.1 | **The Edit dialog permits hand-editing of Status, Stage, and obligation counts** — the very fields its own guidance says are "edited [in the stage], not here", allowing progress to be misrepresented independently of the work. Restrict to genuine metadata (Name, Owner). | 3 | H5, H2 |
| 3.2 | **The header summary counts diverge from the live table.** The header statistics are computed from the fixture set while the table reflects edited/removed state, so the two disagree after any row change. | 2 | H1 |
| 3.3 | **Empty-state copy promises an unavailable action.** "You can start it from here" accompanies only a "Clear filters" control; there is no "start" affordance in that state. | 2 | H2, H9 |
| 3.4 | **The supporting-material bar has no target on this screen.** "Add supporting material" against an entire index maps to no object. | 2 | H8 |
| 3.5 | **No column sorting.** A triage table is expected to sort by review load, last activity, or stage. | 2 | H7 |
| 3.6 | **"Needs you" does not distinguish whose queue it is.** With two roles sharing surfaces, the filter cannot separate the expert's review from the reviewer's. | 2 | H6 |
| 3.7 | **"Duplicate" is low value and reproduces fixture state;** reconsider whether it warrants a menu slot. | 1 | H8 |
| 3.8 | **No validation on edited counts** (e.g., confirmed may exceed found). | 2 | H5 |

**Edge cases.** Repeated duplication fills the list with "(copy)" rows carrying
identical fixture data; a duplicate placed "directly below its source" may land on a
different page under pagination; removal captures a reason but offers no undo.

**Accessibility (3A).** Strong — a semantic table with scoped headers (1.3.1); the
name is the real link, with row-click as a mouse convenience that yields to text
selection; filter chips expose `aria-pressed`; search is labelled.

### 3B. Select Country

**Process.** Choose a jurisdiction; an agent researches its filing obligations; review
each obligation with its source and decide (carry forward, confirm, correct, remove);
supplement with your own sources; continue.

**Controls.** Country picker (search/select); inert preview blocks before selection;
live research trail; retry; results summary and "Jump to review"; per-obligation card
(carry-forward checkbox, rationale, source block, "Needs review" badge and
uncertainty, "Confirm" on flagged items, "Remove" with reason); manual "Missing an
obligation?" add; a collapsible "Sources consulted" panel; add-file-or-link with a
document list; and three dialogs (remove-with-reason, describe-document, resolve-
duplicate).

| # | Finding | Sev | Principle |
|---|---|---|---|
| 3.9 | **Three overlapping controls govern inclusion.** The carry-forward checkbox (reversible exclusion, no rationale, record retained), "Remove" (deletion with a required rationale), and "Confirm" (clearing an uncertainty flag) are distinct in intent but not in presentation; the park-versus-delete distinction is not self-evident and must be learned. | 3 | H6, H10 |
| 3.10 | **The evidence is not readable in place.** The source is presented as a link that opens in a new tab, with no inline passage — unlike Step 2, which shows the quotation in context. This is the single behaviour the product most explicitly sets out to avoid, and it is inconsistent between steps. | 3 | H2, own principle |
| 3.11 | **The trust model differs from Step 2.** Here, confident findings pass with no action; in Step 2 every value requires explicit confirmation. The same act is governed by two rules. | 2 | H4 |
| 3.12 | **Removing a cited source orphans its evidence.** A source may be removed while obligations still reference it, leaving those cards pointing at a deleted source. | 3 | H5 |
| 3.13 | **A manually added obligation has no evident validation,** and a link "upload" is modelled as a document requiring a type, which does not fit a URL. | 2 | H5 |

**Edge cases & states.** Empty and failed research present a plain message, a retry,
and keep the manual inputs live (good). Changing jurisdiction mid-research is guarded
by a discard confirmation (good). The duplicate-source resolution chains two dialogs
(resolve → describe), which can disorient. The preview blocks are marked
`aria-disabled` yet contain headings a screen reader will still announce, duplicating
the heading text once real results arrive.

**Accessibility (3B).** The picker exposes `role=listbox`/`option` and autofocuses
search, but **arrow-key navigation through options is not evidently implemented**
(expected of a listbox) [2.1.1, 4.1.2]; the carry-forward checkbox is correctly
labelled.

---

## 4. Step 2 — Return Types

**Process.** Each confirmed obligation is researched in detail; the specialist works
them as a gated sequence, confirming or correcting each extracted value against its
cited passage.

**Controls.** A left rail (per-return node: cleared / current / locked; a progress
bar; a one-word state) and a detail panel (grouped findings; per-value "Confirm";
"Correct this" with a required rationale; a status word; a source link; an inline
"Show passage"); a supporting-material bar.

| # | Finding | Sev | Principle |
|---|---|---|---|
| 4.1 | **Independent work is forced into a strict order.** The returns are independent (and researched in parallel), yet the rail locks those ahead, preventing an expert from addressing the most consequential return first. | 2 | H3, H7 |
| 4.2 | **No bulk confirmation.** The per-value requirement is deliberate, but a return with many cross-checked values becomes a long sequence of identical clicks; consider a group-level "confirm all cross-checked" that still records one rationale. | 2 | H7 |
| 4.3 | **Re-opening a settled value can regress the sequence.** Because "current" is the first unsettled return, correcting a value in an earlier, cleared return can move the current pointer back and re-lock returns the user had already cleared. | 2 | H3 |
| 4.4 | **"Jump to review" is scoped to the current return only;** there is no cross-return "next item requiring me". | 1 | H7 |
| 4.5 | **No validation on a corrected value** (e.g., a malformed rate is accepted verbatim). | 2 | H5 |

**Edge cases & states.** A clean, fully cross-checked return still reads "0 of N
confirmed" until each value is individually actioned, which can feel punitive. The
in-progress state presents a structural skeleton with progress (good), though its
trail text is a fixed fixture string. Switching to a ready return while another
researches is supported (non-blocking).

**Accessibility (4).** Groups are headed lists (1.3.1); status is conveyed in words,
not colour alone (1.4.1); the external link is signalled; the passage toggle exposes
`aria-expanded`.

---

## 5. Step 3 — Specs & Datasets

**Process.** A three-part dependency chain — Returns → Form & rates → Rules & mapping
— of editable datasets; a rule can only reference a box and a rate already declared.

**Controls.** A gated stage rail; dataset sub-tabs with counts; per-dataset CSV
export; a statistics strip; an in-place editable table (text/select/flag/date cells,
a citation column, row deletion, row addition, and flagged "issue" rows settled by a
single action); a per-dataset "uncovered transaction types" panel (Add rule / Not
applicable); a forward "Next part" link.

| # | Finding | Sev | Principle |
|---|---|---|---|
| 5.1 | **The most dangerous condition is the least visible.** Uncovered transaction types — which yield a return that appears complete but is not — appear only per-dataset at the foot of the screen. This warrants a step-level total surfaced prominently. | 3 | H1 |
| 5.2 | **Row deletion is immediate, unreasoned, and irreversible.** Step 1 requires a rationale to remove a filing; here an equally audit-critical rule row is deleted on a single click with nothing recorded and no undo. | 3 | H3, H4, H5 |
| 5.3 | **Settling a flagged row captures no rationale.** "Settled — carry this row forward" dismisses an issue without the justification the adjacent correction flow demands — a further gap in the audit trail. | 2 | H4 |
| 5.4 | **The calculated-vs-data-filled distinction is not surfaced.** Whether a box is summed from transactions or derived from other boxes governs the entire downstream flow but is not legible in the table. | 2 | H6 |
| 5.5 | **Backward edits do not re-validate downstream dependencies.** Adding or removing a box in an earlier part, after a later part has mapped to it, is not flagged. | 2 | H5 |
| 5.6 | **Editable cells are not discoverable.** A cell "looks like text until clicked", with no affordance until hover, so a user may not realise the table is editable. | 2 | H6 |
| 5.7 | **Redundancy & friction.** The "Next part" link duplicates the footer action [1, H8]; CSV export is per-dataset (six files) [1, H8]; "Add rule" from the uncovered panel does not carry the uncovered type's name into the new row [1, H8]. | 1 | H8 |

**Edge cases & states.** A required empty cell reads "Needed" (word and colour) and
blocks the stage (good). On narrow viewports the table scrolls horizontally with the
citation and deletion controls furthest right (reduced discoverability). Added rows
carry no provenance or reason.

**Accessibility (5).** The table scrolls within its container (reflow, 1.4.10);
required columns are marked in the header rather than with asterisks; **the dataset
sub-tabs are `aria-pressed` buttons rather than a `role=tablist`**, so they are not
announced as tabs [1.3.1, 4.1.2]; the editable cell is keyboard-operable but offers no
cell-to-cell tab flow [H7].

---

## 6. Step 4 — SQL Review

**Process.** The developer's step (read-only for the specialist): review generated SQL
and its checks, reconcile each calculated box against a real period, and apply to the
test environment.

**Controls.** A role switch; a "what will be applied" summary; expandable artifact
rows (checks lead; SQL behind a disclosure; a plain-English summary); the cross-field
validation panel (per box: the identity, the figures substituted, expected versus
computed, "Accept anyway" with a rationale, and **Undo**); a gated "Apply to test";
"Apply again"; a failed-run message.

| # | Finding | Sev | Principle |
|---|---|---|---|
| 6.1 | **This is the strongest step.** The validation panel exemplifies the product's intent — evidence shown, rationale captured, and reversibility provided. It should be the reference standard for the others. | — | — |
| 6.2 | **A schema mismatch is treated as acceptable on the same terms as an arithmetic mismatch.** An identity that references a box the approved schema never defined is, by definition, broken in production; permitting it to be "accepted anyway" with a comment may be too permissive and warrants a harder stop. | 3 | H5 |
| 6.3 | **A specialist who reaches this step is hard-stopped with no handoff.** They cannot apply (developer-only) nor continue until applied; the dependency on another person is stated but there is no mechanism to notify or hand off. | 2 | H1 |
| 6.4 | **No means to copy the SQL** for a developer who needs it elsewhere. | 1 | H7 |

**Accessibility (6).** SQL scrolls horizontally within a pre-formatted block (reflow);
checks pair icon with text; disclosures expose `aria-expanded`.

---

## 7. Step 5 — Approval & Publish

**Process.** Two-level sign-off (the second opens once the first is recorded), each
decision requiring a comment; then publication to production. The screen surfaces the
"what a human overruled" ledger — the accumulated value of every prior rationale.

**Controls.** A scope summary (with graceful handling of the no-prior-version case); a
readiness checklist; the overrides ledger; the approvals list (Approve / Reject, each
with a required comment); a role switch; "Publish to Comply" guarded by a second
"Publish to production" confirmation; rejected-state guidance.

| # | Finding | Sev | Principle |
|---|---|---|---|
| 7.1 | **The post-publication call to action is broken.** On success, "View the audit trail" routes to an unavailable page — the flow's culminating moment ends in a dead link. | 3 | H1 |
| 7.2 | **The readiness checklist is advisory only.** A failed readiness item does not prevent approval or publication, so the checklist reads as decisive while being decorative. | 3 | H1, H5 |
| 7.3 | **"Save draft" is meaningless on this screen** (there is no draft), compounding 1.2. | 3 | H2 |
| 7.4 | **Separation of duties is not enforced** (prototype role switch); one identity can record both approvals. | — | noted |
| 7.5 | **"Reject" is a low-emphasis text control** beside the primary "Approve"; de-emphasising the destructive action aids safety but risks discoverability — verify it is found when needed. | 1 | H6 |
| 7.6 | **No change comparison for a subsequent version.** When a prior version exists, approvers sign without seeing what changed; rejection routes "to the relevant step" without linking to it. | 2 | H7 |

**Accessibility (7).** Readiness and approvals are structured lists; the lock is
`aria-hidden` with an explanatory text state; the double confirmation appropriately
guards an irreversible, high-consequence action (H5).

---

## 8. Cross-cutting findings

| # | Theme | Sev |
|---|---|---|
| X.1 | **State durability.** No persistence; state resets on navigation; "Save draft" is inert. The foundational defect. | 4 |
| X.2 | **Incomplete surfaces.** Approvals (and its badge), Audit Log (navigation and the post-publish CTA), and Settings are unavailable. | 3 |
| X.3 | **An inconsistent audit trail.** Rationale is required for some overrides (filing removal, corrections, validation overrides) and not others (rule-row deletion, issue settlement, gap dismissal). The product's defining value must be applied without exception. | 3 |
| X.4 | **An unfulfilled core principle.** "Evidence beside the answer" is realised in Step 2 (inline passage) but not Step 1 (external link only); make in-context reading consistent throughout. | 3 |
| X.5 | **Two trust models** for confirmation across Steps 1 and 2. | 2 |
| X.6 | **Limited reversibility.** Only Step 4 offers undo; removals and deletions are one-way. | 2 |
| X.7 | **Thin expert affordances.** No interactive stepper, strictly sequential rails, no bulk actions, no sorting, no cell-to-cell entry — the flow favours the careful novice over the daily expert. | 2 |
| X.8 | **A reflexive supporting-material bar** placed where it has no object. | 2 |
| X.9 | **Partial accessibility conformance** (detailed in §9). | 3 |
| X.10 | **Prototype-only role and permission handling** — a design area in its own right. | — |

---

## 9. Accessibility conformance summary (WCAG 2.2 AA)

**Conforms well:** semantic tables and headings [1.3.1]; status conveyed with text and
icon, not colour alone [1.4.1]; reflow within scrolling containers [1.4.10]; reduced-
motion support; most icon controls carry accessible names; irreversible actions are
confirmed.

**Requires remediation or verification:**

| Criterion | Issue |
|---|---|
| **1.4.3 Contrast (Text)** | The abundant 12 px "faint" text is likely below 4.5:1 and must be verified and corrected. |
| **1.3.1 / 4.1.2 Info & Relationships / Name, Role, Value** | Custom sub-tabs are `aria-pressed` buttons, not a `tablist`; custom widgets (editable cells, rails) must expose role and state. |
| **2.1.1 Keyboard** | Listbox arrow-key navigation in the country picker; cell-to-cell keyboard entry in the rule table. |
| **4.1.3 Status Messages** | Live research trail, toasts, and dynamic counts need polite live regions. |
| **2.5.8 Target Size** | Verify small icon controls meet 24×24 px. |
| **2.4.11 Focus Not Obscured** | Ensure the fixed footer/header never conceal a focused control. |

---

## 10. Remediation roadmap (priority order)

1. **Establish durable state** and resolve "Save draft" — persist work, and retain it across navigation. *(Addresses X.1, 1.1, 1.2.)*
2. **Complete or remove the dead surfaces** — Approvals, Audit Log (including the post-publish link), Settings. *(X.2, 1.3, 7.1.)*
3. **Make the audit trail exhaustive** — require a rationale for rule-row deletion, issue settlement, and gap dismissal; enforce readiness before publication. *(X.3, 5.2, 5.3, 7.2.)*
4. **Surface Step 3's coverage gaps** at step level. *(5.1.)*
5. **Unify evidence-in-context** — bring Step 2's inline passage to Step 1 and throughout. *(X.4, 3.10.)*
6. **Reconcile the confirmation model** across Steps 1 and 2. *(X.5.)*
7. **Introduce reversibility** for removals and deletions; add a developer handoff at Step 4. *(X.6, 6.3.)*
8. **Accessibility pass** — contrast, tab semantics, live regions, picker and table keyboard parity, target sizes, focus occlusion. *(§9.)*
9. **Add expert affordances** — interactive stepper, column sorting, bulk-confirm-with-rationale, cell-to-cell entry. *(X.7.)*
10. **Rationalise the interface** — remove the index supporting-material bar, restrict the Edit dialog, reconsider Duplicate, consolidate CSV export. *(3.1, 3.4, 3.7, 5.7.)*

---

*Evaluated against `docs/ux-standards-base.md`. Companion reference:
`docs/screens-study-steps-1-3.md`. A plain-language walkthrough of the same material
is provided separately for orientation.*
