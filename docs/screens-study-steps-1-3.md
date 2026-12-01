# ATLAS — screen study: steps 1–3

A control-by-control read of the first three steps, so we understand *why* each
thing on the screen exists before we audit it. For each screen: what's on it and
the purpose of each control, what looks unnecessary or redundant, and what's
worth adding.

> Read from the app's source (the deployed URL is behind Vercel's login). Same
> code that's deployed. Steps 4–5 (SQL Review, Approval & Publish) are out of
> scope here on purpose — this is the foundation for the full audit that follows.

The three steps, by their real routes:
- **Step 1 · Select Country** — `/countries` (the index) → `/countries/new`
- **Step 2 · Return Types** — `/countries/[code]/returns`
- **Step 3 · Specs & Datasets** — `/countries/[code]/rules` (a 3-part flow)

---

## The frame every step shares

Before the per-screen detail, the chrome that wraps all of them:

| Element | What it is | Purpose |
|---|---|---|
| **Left sidebar** | Fintua wordmark · nav (Countries, Approvals, Audit log, Settings) · user card (name + role) | Global navigation + who you are. **Approvals / Audit log / Settings are dead routes today.** |
| **Header back link** | "← Countries" (or "← Return Types" on step 3) | Step back one level |
| **Title** | Country flag + name (or "Onboard country") | Where you are |
| **Save draft** | Button, top-right of every step | *Intended* to save progress — **but it persists nothing today** |
| **Stepper** | The five steps, done / current / locked | Shows position — **display-only, not clickable** |
| **Pinned footer** | Back · a gate message · a primary "Continue to [next]" | The forward action, always reachable; the message says what's blocking it |

Two things about the frame already stand out and recur below: **Save draft is a
prominent button that does nothing**, and **the stepper can't be clicked** — you
move one step at a time via the footer, even to revisit a finished step.

---

## Step 1 — Country onboarding

### 1A · The Countries index (the way in)

**What's on it, and why**

| Control | Purpose |
|---|---|
| **"Onboard country"** (primary, top-right) | Start a new jurisdiction → `/countries/new`. The one clear call to action. |
| Stats line (*N jurisdictions · N live · N obligations filing*) | Orient at a glance; no pitch — "a portal index, not a landing page". |
| **Filter chips** (All · In progress · Needs you · Live) with counts | Triage. "Needs you" (amber dot) is the important one — it surfaces work waiting on *this* person. |
| **Search** (clearable) | Find a specific jurisdiction in a list that will grow to every country a client files in. |
| **Table** — Jurisdiction, Status, Stage (x/5), Obligations (confirmed/found), Review, Owner, Last activity, Actions | The full triage picture. Review stays **blank at zero** so the rows that need someone pop. Row click (or the name link) opens it. |
| **Row actions (⋯)** — Open, Edit details, Duplicate, Remove | Per-row management. |
| **Edit dialog** — Name, Status, Stage, Owner, Obligation counts | Edit what the index *shows* for a country. |
| **Remove dialog** | Delete the onboarding — reason required (audit). |
| **Pagination** | The list pages rather than growing forever. |
| **Upload bar** (bottom) | "Add supporting material" to… the list. |

**Not necessary / questionable**
- **The upload bar on the index has no clear target.** "Add supporting material"
  for *the whole country list* doesn't map to anything — it's the ubiquitous
  pattern applied by reflex. Strong candidate to remove here.
- **The Edit dialog lets you hand-edit Status, Stage, and obligation counts.**
  The dialog's own hint says "the work inside each stage is edited there, not
  here" — yet it exposes exactly those fields. Editing *progress* by hand can
  misrepresent the real state. Trim it to the things that are genuinely metadata
  (Name, Owner), drop the rest.
- **Duplicate** (row action) is low-value: it copies a country's *fixture* state,
  and "onboard a near-identical jurisdiction" is a rare, shaky need. Worth
  questioning whether it earns a slot in the menu.

**Worth adding**
- **Column sorting** (by Last activity, Review count, Stage) — triage tables live
  on sort, and there's none today.
- A clearer **"waiting on you" vs "waiting on someone else"** signal — "Needs
  you" filters it, but the row itself doesn't distinguish *your* review from the
  reviewer's.
- A **"resume"** affordance (jump back into the country you last had open).

### 1B · Select Country (the onboarding screen)

**What's on it, and why**

| Control | Purpose |
|---|---|
| **Country picker** (search + select) | Pick the jurisdiction. Kicks off the research. |
| **Two inert "pending" blocks** (before a country is picked) | Show what the step *will* ask for (obligations + supporting material) before committing — "shelves waiting to be filled." |
| **Live research trail** (while researching) | Shows the agent reading sources, in real time; the screen stays usable. |
| **Retry research** (nothing-found / failed) | Recover from an empty or failed run; the add-your-own inputs stay live. |
| **Filings heading + summary** ("All N cross-checked" / "X · Y requires review") | The result, and how much of it still needs you. |
| **Jump to review** | Shortcut to the obligations still blocking the step — no scroll-hunting. |
| **Filing card** per obligation | The heart of the step (below). |
| ↳ **Carry-forward checkbox** | Whether this obligation goes to the next step. **Parks** it without deleting. |
| ↳ **Rationale** + **source block** | The claim and its proof, side by side — "confirm or correct", not "go research." |
| ↳ **"Needs review" badge + uncertainty note** | Flags the ones that are yours to decide, and says *what* the agent is unsure about. |
| ↳ **Confirm** (only on needs-review cards) | Accept a flagged finding. |
| ↳ **Remove** (ghost, → reason) | Delete the obligation outright — distinct from un-checking. |
| **"Missing an obligation?"** search + add | Manually add one the agent didn't find. |
| **Sources consulted** panel (+ Remove per source) | Everything the research read, with "cited by N obligations." |
| **Add file or link** + **document list** | Supply your own form / guidance / advisor note. |
| Dialogs: **remove-with-reason**, **describe-document**, **pick-one (duplicate)** | Capture the *why* on removal; classify an upload; resolve a duplicate-source collision (use yours / keep theirs / both). |

**Not necessary / questionable**
- **Save draft** — non-functional (as everywhere).
- **Two "Back" affordances** — the header "← Countries" link and the footer
  "Back" button do the same thing.
- **Checkbox (carry-forward) vs Remove** is a genuine, deliberate distinction
  (park vs delete), but it's the classic "two ways to say no" and a likely
  confusion point — worth usability-testing whether the park state is a real
  need or just extra decision load.
- **An inconsistency with step 2:** here, *confident* obligations pass with no
  action — only "needs review" ones get a Confirm. In step 2, **every** value
  (even cross-checked) needs an explicit Confirm. Two different trust models for
  the same kind of act; worth deciding on one.

**Worth adding**
- **In-panel source reading.** The filing card's source *links out to a new tab*
  and shows no inline passage — yet the original requirement said "without
  leaving the screen," and step 2 already added an inline "Show passage." Bring
  that here: show the supporting quote in place. (This is the unresolved D3 in
  the deviations log.)
- A quieter default for the **Sources consulted** panel (collapsed), so the page
  leads with the obligations, not the plumbing.

---

## Step 2 — Return Types

**What's on it, and why**

| Control | Purpose |
|---|---|
| **Obligation rail** (left) | Each return as a node on a spine: cleared (tick), current (live), **locked ahead**. A progress bar says how far through the country you are. |
| ↳ node sub-label | "Researching…" / "X to review" / "X to confirm" / "Confirmed" / "Locked" — the state of each return in a word. |
| **Detail** header — name, local name, "X of Y values confirmed" | What you're working and how far through it. |
| **Jump to review** / "All confirmed" | Shortcut to the next value needing you, or the done-state. |
| **Finding groups** (Filing & deadlines · Rates · Treatment & rules) | Group the values so the review has a shape. |
| **Finding row** | The review unit (below). |
| ↳ value + detail + **concern** | The agent's answer, with its qualification and — when flagged — what it's unsure about. |
| ↳ **Confirm** | Accept this value. **Per-value, never in bulk** — "a tax record can't be cleared on trust." |
| ↳ **Correct this** → value + rationale | Change it; the agent's original and your reason are both kept. |
| ↳ **Status tag** (Needs review / Cross-checked / Confirmed / Corrected) | Status in words, not a mystery mark. |
| ↳ source link + **Show passage** | The proof — link out, plus the verbatim quote inline. |
| **Upload bar** | Attach this return's form / an advisor note. |
| Footer: "X of Y return types cleared" + Continue | Gate speaks in *returns*, not scattered findings. |

**Not necessary / questionable**
- **Save draft** — non-functional.
- **No bulk confirm, by design** — but for a return with a dozen cross-checked
  values it's a dozen clicks. The intent (nothing cleared on trust) is right;
  the cost is real. Worth exploring a "confirm all cross-checked in this group"
  that still records one audit note, rather than forcing value-by-value.
- **The rail locks returns ahead of you.** Returns are independent (the agents
  even run in parallel), but the rail forces a strict sequence. Deliberate — but
  an expert may want to jump to the tricky return first. Flag for the audit.

**Worth adding**
- A **cross-obligation "next to review"** — Jump to review only moves within the
  current return; there's no "take me to the next thing anywhere that needs me."
- **In-panel source reading** (same as step 1) — the passage is there; a full
  in-panel reader would close it out.

---

## Step 3 — Specs & Datasets

A 3-part flow, gated by dependency: **Returns → Form & rates → Rules & mapping**
(you can't map to a box you haven't declared).

**What's on it, and why**

| Control | Purpose |
|---|---|
| **Stage rail** (left) | The three parts as a spine — filled behind, **locked ahead**. Order is a dependency, not a menu. |
| ↳ sub-label | "X to settle" / "Settled" / "Opens after [part]" |
| **Stage purpose** line | One sentence on what this part settles. |
| **Dataset tabs** (underline nav, with counts) | When a part holds >1 dataset (e.g. Form boxes + Rates), switch between them. |
| **Export CSV** | Pull the dataset as the file the team already passes around. |
| **Stats strip** (rows · from research · to settle) | The honest confidence read — "from research" (has a citation) stands in for a score; "to settle" is the only one that gets colour. |
| **Rule table** | The editable dataset (below). |
| ↳ **in-place editable cells** (text / select / flag / date) | Click a cell, type, Enter/blur commits. No edit mode, no per-row save, no asterisks — required is marked once in the header. |
| ↳ **citation** column | Link to the source, or "No citation" / "Added by hand" — provenance per row. |
| ↳ **delete row** / **Add a rule row** | Manage rows; adding is the last line of the table itself, not a floating button. |
| ↳ **issue row** (amber) + "Settled — carry this row forward" | A row that needs a decision, and the one action that clears it. |
| **Upload bar** | A spec / example export to map against. |
| **Gaps** — "No rule covers these yet" + Add rule / Not applicable | **The quiet failure mode**: a transaction type with no rule files silently and wrongly. Surfaced, not just counted. |
| **"Next part"** link | Names the next part and why this one comes first — the dependency, in words. |
| Footer: "X items need a decision" + Continue | Gate on the open items in the current part. |

**Not necessary / questionable**
- **Save draft** — non-functional.
- **"Next part" link vs the footer "Continue to [next]"** do the same move — one
  explains the dependency, one acts. Close to redundant; could merge the
  explanation into the button's context.
- **Export CSV per dataset** is useful, but six separate exports is a lot — an
  "export all" might serve the real workflow better.

**Worth adding**
- **A step-level coverage summary.** The uncovered "Gaps" are the most dangerous
  thing in the product, but they only appear per-dataset at the bottom. A total
  ("3 transaction types across this step have no rule") at the top would make the
  risk impossible to miss.
- **Surface the `is_calculated` distinction.** Whether a box is summed from
  transactions or computed from other boxes drives the whole downstream flow, but
  it isn't obviously visible in the table. Make data-filled vs calculated legible.
- **Keyboard navigation between cells** (Tab to next cell) for fast data entry.

---

## Cross-cutting — true of all three

1. **Save draft is everywhere and does nothing.** The single most important fix:
   either make it persist, or remove it until it does. A prominent dead control
   on every screen erodes trust in the rest.
2. **The upload bar is a reflex, not a decision.** It sits at the bottom of every
   screen — justified on the step screens (attach this return's form), pointless
   on the Countries index. Keep it where it has a target; drop it where it doesn't.
3. **The stepper can't be clicked.** The primer says you should be able to jump
   between finished steps; today the stepper is decorative and you step back one
   at a time. Make completed steps clickable.
4. **Two "Back" affordances** per step (header link + footer button).
5. **In-panel source reading** is the recurring upgrade — the "new tab vs stay on
   screen" tension (D3) touches all three steps.
6. **One trust model.** Step 1 auto-passes confident findings; step 2 confirms
   everything. Pick one rule for "when does a human have to click Confirm."
7. **Sequential gating** (returns rail, stage rail both lock ahead) is a strong,
   deliberate choice. It keeps focus — but validate it against how experts
   actually work, since some will want to tackle the hard item first.

---

## Shortlist for the audit

In rough priority, the things to carry into the full UX/UI audit:

1. Fix or remove **Save draft** (trust).
2. Add a **step-level coverage summary** for step 3's gaps (safety — the quiet
   wrong return).
3. **In-panel source reading** across all three steps (the core "evidence with
   the answer" promise, finished).
4. Resolve the **two trust models** into one confirm rule.
5. Make the **stepper clickable** to finished steps; de-duplicate the two Backs.
6. Scrutinise the **upload bar** per screen; trim the **Edit dialog** and
   **Duplicate** on the index.
7. Revisit **sequential gating** and the **no-bulk-confirm** cost with real users.
