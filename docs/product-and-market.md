# ATLAS — product, market & what makes it different

A plain-language reference for designing ATLAS: what the product is, where it sits
in the tax-tech market, who it competes with, and the handful of ideas that make it
different. Written so you can design flows from the *job*, not just the screens.

> ATLAS is a design prototype. All data is fixtures; only Belgium is complete.
> The market facts below are researched (sources at the end); the Fintua/Comply
> specifics come from the brand book and the domain primer.

---

## 1. What ATLAS is, in one breath

**ATLAS is the tool that onboards a new country into Fintua's Comply VAT platform.**
AI research agents read a jurisdiction's tax-authority sources and propose the filing
rules; a human tax expert confirms or corrects every finding; a reviewer signs it off;
the output is generated SQL + settings that Comply runs to file real VAT returns.

The one sentence that unlocks everything: **ATLAS is not a tax-filing engine — it is
the factory that builds the configuration a filing engine runs.** That is a different
layer of the stack from almost everyone it will be compared to (see §4).

---

## 2. The problem it solves — the growth bottleneck

Comply files VAT returns for large companies across 180+ jurisdictions. For every
country it files in, it must know the local rules *exactly*: which returns exist, how
often each is filed, when it's due, what number goes in each box of each form, and how
those numbers are calculated.

Today a tax specialist works all of that out **by hand** — reading tax-authority
sites, guides and legislation, then writing it up as configuration a developer loads
into Comply. It is slow, it doesn't scale, and it is **the main thing standing between
Comply and the next country it could sell into.** Adding a jurisdiction is the growth
bottleneck.

This is not a Fintua-only problem. Across the industry, **tax content is the moat and
the burden**: the big research houses maintain enormous libraries by hand — Orbitax
alone advertises 41,000+ law-change reports and 195+ country analyses — and vendors
openly admit "getting and staying current in all the jurisdictions… is a never-ending
task." ATLAS attacks exactly that task: it turns the expert from a *researcher* into a
*reviewer*, which is far faster and still fully accountable.

---

## 3. How the product works (the mental model)

### The chain (this *is* the product)

Everything is one chain of nested things. Understand the chain and you understand ATLAS:

```
Country
  └─ Return types            (VAT Return, EC Sales List, Annual listing, SAF-T…)
       ├─ Schedules          (frequency + deadline, e.g. "monthly, EOP+20d")
       ├─ Forms              (the official form, correct edition)
       └─ Boxes              (the numbered fields on the form)
            ├─ Data-filled   → summed from transactions (tax rules decide which)
            └─ Calculated    → computed from other boxes (box_04 = box_01 + box_03)
```

The single most important flag in the whole system is **`is_calculated`** on a box.
A *data-filled* box gets its number by summing real transactions; a *calculated* box
combines boxes that are already filled. That one flag quietly controls the flow — e.g.
the Query Builder step only exists at all if a country has at least one calculated box.

**Box mapping is the spine.** Get it right and the queries build themselves; get it
wrong and a return *looks* correct while being quietly wrong — the most dangerous
failure in tax.

### The steps (a guided wizard, fixed order)

The UI names five steps (the conceptual model fans the middle out into six):

| Step | The expert's job | Needs approval? |
|---|---|---|
| **Select Country** | Pick a jurisdiction; confirm the filing obligations found, each with its source | No |
| **Return Types** | For each schedule: confirm frequency, deadline, non-working-day rule, offsets, default | Yes |
| **Specs & Datasets** (forms → box mapping) | Map every box to where its value comes from; tick `is_calculated`; write formulas | Yes |
| **SQL Review** (tax rules → query builder) | Review the generated rules/SQL; edit; write plain-English intent where there's no query | Yes |
| **Approval & Publish** | Reviewer signs off; publish a versioned config into Comply | — |

Each step's **output is the next step's input** — it narrows from *"what does this
country require?"* down to *"exactly what SQL fills box 7?"*

### Who does what

Two people drive the screens (a wider model names four roles, but you design for these two):

- **Tax expert** — does the work: walks the steps, confirms/corrects the agent, sends each step for approval.
- **Reviewer** — checks the work: reads each submitted step locked, then approves or requests changes with a reason.

The *account* decides who you are — no "pick your role." (In the prototype, email stands
in: `elena.fischer@fintua.com` is the reviewer, anyone else is the expert.)

### Lifecycle

A country's run moves `draft → in review → approved → testing → pending final → live`
(or `rejected`, which stops the release). Approval is **per step** and the expert never
waits: send a step, carry on to the next; the reviewer decides in order. A rejection that
is fixed and resent **resets approvals**, because the fix may change what was signed off.

---

## 4. The market — where ATLAS and Comply actually sit

It helps to split the tax-tech world into **two layers**, because ATLAS and Comply live
in different ones.

### Layer A — Filing & tax-engine platforms (where **Comply** competes)

These calculate tax and/or file returns at transaction time. This is a crowded,
mature market:

| Player | Shape | Notable for |
|---|---|---|
| **Avalara** | Broad compliance suite | Breadth + user satisfaction; strongest on US sales tax |
| **Vertex** | Enterprise tax engine | Strong determination engine; good VAT |
| **Sovos** | Global compliance + e-invoicing | Strong on VAT/GST and international filing |
| **Thomson Reuters ONESOURCE** | Enterprise indirect tax | Deep global coverage; big-company incumbent |
| **Fonoa** | Newer, AI-first "tax infrastructure" | Digital platforms (Uber, Zoom); validation, engine, e-invoicing, AI agents; usage-priced |
| **Taxually** | SMB / e-commerce VAT | Amazon/Shopify sellers, CSV-driven |

**Comply is a Layer-A product** — it competes here on actually filing returns.

### Layer B — Tax content & research (the "rules" behind Layer A)

Before any engine can file, *someone* has to produce the per-jurisdiction rules. That's
a business of its own:

- **Orbitax, Thomson Reuters Checkpoint, IBFD, Wolters Kluwer** — human-curated content
  libraries (law-change reports, country analyses, primary sources + expert editorial).
  Layer-A vendors either buy this content or maintain their own editorial teams.

**ATLAS is Fintua's Layer-B accelerator** — but instead of selling a static content
library, it *manufactures Comply's configuration* with agents + an expert-as-judge. It's
the upstream tool that lets Comply (Layer A) add countries faster than rivals who still
build content by hand.

So ATLAS's real "competitors" are not Avalara or Sovos — they're:
1. **The manual status quo** (an expert researching each country by hand). This is the
   true baseline ATLAS has to beat.
2. **Content providers** (IBFD/Orbitax) — broad but slow, human-curated, and generic
   rather than wired straight into a filing engine.
3. **Rivals' internal content teams** — the invisible cost centre every Layer-A vendor runs.

### The industry tailwind (and the bar)

AI-with-a-human-in-the-loop is becoming the consensus design for tax, which validates
ATLAS's whole shape — but it also sets the bar:

- Deloitte and EY both describe agents that gather data and surface results for **human
  review**, with oversight "essential, particularly for classification, calculation and
  filing decisions," and an **audit trail** of actions, data sources and rationale as a
  core benefit.
- Accountability does **not** shift to the AI — it stays with the tax director.
- A 2025 Deloitte survey: **77% of tax leaders require 90%+ accuracy before trusting AI.**

Most of that conversation is about agents doing the **filing**. ATLAS applies the same
pattern one layer up — agents doing the **research that builds the rules** — which is the
more novel move.

---

## 5. What's different about ATLAS (the five that matter)

1. **It attacks the onboarding bottleneck, not the filing.** Different layer of the
   stack from Avalara/Sovos/Vertex. The job is "turn a country's tax rules into a
   trustworthy, auditable machine configuration," fast.

2. **The expert is a judge, not a typist.** Agents propose; the human confirms,
   corrects, overrules. The expert goes from *doing research* to *checking research* —
   the speed unlock — while staying fully accountable.

3. **The audit trail is the product.** Every override is recorded with a one-line *why*.
   That recorded reasoning is what Fintua actually sells and the defence if a tax
   authority ever asks. Competitors treat the audit log as exhaust; ATLAS treats it as
   the deliverable — which is exactly what the Big Four say AI-in-tax requires.

4. **Answer and evidence live together.** Every value shows the exact source sentence it
   came from, inline. Checking "is the deadline really the 20th?" never means leaving the
   screen. This is a *design* differentiator, not just a tech one.

5. **Disagreement is the most important thing on screen.** Where two sources clash, both
   are shown and a human picks, with a reason — nothing auto-resolves. Agreement raises
   confidence (*cross-checked*); conflict forces review. In tax, a silent wrong answer is
   the worst outcome, so the UI is designed *toward* conflict, not away from it.

---

## 6. Why the design is the way it is (principles → screens)

These five product truths map directly to design rules you can lean on when building flows:

| Product truth | Design rule it creates |
|---|---|
| Trust is the product | **Colour carries meaning, not decoration** — reserved for the primary action and anything needing a human decision. No gradients. If everything is coloured, "needs your check" stops meaning anything. |
| The expert is a judge | Every finding is **confirm / correct / overrule**, never blank data entry. Clash state shows both answers side by side. |
| Capture the why | Removing or overruling **asks for one line**. That line is the audit trail step 5 reports. |
| Speed without blindness | **The screen never freezes** — research runs visibly in the background while the expert keeps working. No full-screen spinners. |
| Keep the domain honest | **Tax words stay, computer words go** (jurisdiction, obligation, nil return — not database ids). Every user-facing string lives in one file so a tax expert can correct terminology. |

And the states, because a screen that only handles the happy path proves nothing:
**Empty → Working → Found → Nothing-found/Failed → Clash.** Design every screen in all five.

---

## 7. What this means when you build flows

A checklist to hold while designing:

- **Start from the three goals**, and make every choice earn its place against them:
  **speed** (confirm, don't re-research), **trust** (every value carries its evidence,
  every override its reason), **safety** (nothing happens silently, nothing hard to undo
  happens without a recorded why).
- **Design toward the decision.** The expert's unit of work is a *finding* with a
  *source* and a *verdict*. The clash (two sources disagree) is the centre of gravity —
  get `PickOne` right and much of the product follows.
- **Respect the chain.** A flow that edits a box mapping has to make the downstream
  consequence legible (it changes the rules and the SQL). Box mapping is the spine.
- **Carry-forward ≠ delete.** The checkbox parks what moves to later steps; Remove
  deletes and asks why. Two different intents — don't collapse them.
- **Everything is a draft until it's *sent*.** Before sending, the expert roams and edits
  freely; after sending, the step is read-only until the reviewer approves or reopens it.
- **Generalise past Belgium.** Pressure-test flows against a country with more return
  types, or none calculated (then the Query Builder step vanishes).

### Open questions worth deciding deliberately (not yet settled)

- **Source links** — new tab vs. in-panel reading (the original requirement contradicts
  itself; "without leaving the screen" vs "new tab").
- **Approval model** — per-step (today) vs. a two-level L1/L2 release sign-off with
  separation of duties (designed, then set aside; the screen exists, unrouted).
- **Drafts & versions** — numbered drafts per country are sketched but don't yet snapshot
  a step's contents.
- **Reviewer depth** — what a reviewer can see, compare and comment on is lightly defined
  and ripe for design.

---

## Sources

Market research (accessed Nov 2026). Review-site and vendor material — treat vendor pages
as positioning, not neutral fact.

- [Sovos — how it compares to other indirect-tax vendors](https://sovos.com/taxapedia/vs/)
- [G2 — Avalara vs Fonoa](https://www.g2.com/compare/avalara-vs-fonoa) · [G2 — Avalara vs Sovos](https://www.g2.com/compare/avalara-vs-sovos)
- [Fonoa — AI platform for global indirect tax](https://www.fonoa.com/) · [TechCrunch — Fonoa raises $60M](https://techcrunch.com/2022/07/21/fonoa-raises-60m-to-automate-tax-compliance-and-calculations-for-global-companies-like-uber-and-zoom)
- [Thomson Reuters — Orbitax International Tax Platform](https://tax.thomsonreuters.com/en/checkpoint/orbitax-international-tax-platform.html) · [IBFD content solutions](https://www.ibfd.org/content-solutions/corporate)
- [Deloitte — Agentic AI and indirect tax: a practical view for tax directors](https://www.deloitte.com/global/en/services/tax/perspectives/agentic-ai-and-indirect-tax-practical-view-for-tax-directors.html)
- [EY — How agentic AI can reshape your tax function](https://www.ey.com/en_jp/insights/tax/how-agentic-ai-can-reshape-your-tax-function)

Internal (this repo): `README.md`, `design.md`, `docs/decisions/assumptions.md`,
`docs/decisions/deviations.md`, and the *Domain & Flow Primer*.
