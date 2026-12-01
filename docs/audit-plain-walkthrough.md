# ATLAS, in plain words — the product and the audit

A companion to the formal audit (`docs/audit.md`), written for understanding rather
than for the record. It walks through what the product does, step by step, using
everyday comparisons, then explains what the audit found in plain language and why
each thing matters.

---

## The whole product in one picture

Think of a big restaurant that serves dishes from every country in the world. The
kitchen is **Comply** — it actually cooks and serves (files the tax returns). But the
kitchen can only cook a country's dish if it has the **recipe book** for that country:
which dishes exist, the exact amounts, the timing.

**ATLAS is how that recipe book gets written for a new country.** An AI sous-chef
drafts the recipes by reading the country's rules; a human head chef (the tax expert)
checks and corrects every line; a manager (the reviewer) signs it off; and then the
recipe book goes to the kitchen so it can start cooking.

Everything in ATLAS is about one thing: **writing a trustworthy recipe book, with a
human responsible for every line, and a note of every change they made.**

---

## Walking through the five steps

### Step 1 — Select Country *(choosing which cuisine to add)*

You pick a country. The AI runs off and reads that country's tax websites, then comes
back with a list of "dishes" it has to make there (the return types) — and next to
each one, the source it found it in (the receipt).

Your job on this screen is to look at each dish and decide:
- **Keep it for now, or not** (a checkbox — like ticking which dishes go on this
  menu).
- **This one's wrong, throw it out** (Remove — and you say why, for the logbook).
- **The AI wasn't sure about this one; I checked, it's fine** (Confirm).

You can also add a dish the AI missed, and upload your own documents.

### Step 2 — Return Types *(checking each recipe in detail)*

Now you go dish by dish and check the fine print of each one — how often it's cooked,
the exact amounts, the timing. The AI fills in each detail with the exact line from the
source it used. You either **Confirm** it or **Correct** it (and say why). You can
click "Show passage" to read the exact wording right there.

### Step 3 — Specs & Datasets *(writing which ingredient goes in which pot)*

This is the detailed recipe-writing. You fill in tables that say exactly where every
ingredient (every transaction) goes, which pot (which box on the form), at what amount
(which rate). It's done in order, because you can't say "put this in pot 5" until pot 5
exists.

The most important safety check here: a little section that warns **"you haven't
written a rule for this ingredient yet"** — because a missing rule means the dish looks
finished but is secretly wrong.

### Step 4 — SQL Review *(the kitchen engineer wires up the recipe)*

A different person — a developer — turns your recipes into the machine instructions the
kitchen actually runs. You can read a plain-English summary of each one. The best part:
a panel that **re-does the maths on a real example** to prove a calculated amount is
right — not just that the code runs, but that the numbers actually add up. If one
doesn't, a human has to look at it and say why it's okay before it goes through.

### Step 5 — Approval & Publish *(the head chef and manager sign off)*

Two people sign off (one after the other), each writing a short note. The screen shows
a clean list of **every place a human overruled the AI, and why** — this is the whole
point of the product, gathered in one place. Then you press publish, confirm once more,
and the country's recipe book goes live in the kitchen.

---

## What the audit found — in plain words

The audit graded every screen like a restaurant inspector, using two checklists: a
usability one (is it easy and sensible to use?) and an accessibility one (can
*everyone* use it, including people using only a keyboard or a screen reader). Here is
what it found, grouped by how much it matters.

### The most serious problem: nothing is actually saved

There's a big **"Save draft"** button on every screen — but it doesn't save anything.
Worse, when you move from one step to another and come back, your work is wiped and
reset. It's like writing your recipes on a whiteboard that someone erases the moment
you leave the room — and a sign on the wall that promises "your work is safe." This is
the first thing to fix, because people will lose real work trusting it.

### Doors that lead to a wall

Several buttons in the side menu — **Approvals, Audit Log, Settings** — go to pages
that don't exist. "Approvals" even wears a little badge saying "2 waiting," which leads
nowhere. And the cruellest one: right after you successfully publish a country, the
link to "view the audit trail" is also broken. A finished-looking product shouldn't
have doors that open onto a wall.

### The logbook has missing pages

The product's big promise is: **every time a human changes something, write down why.**
It does this in most places — but not all. When you throw out a dish in Step 1, it asks
why. But when you **delete a rule in Step 3**, it just vanishes — no reason, no way to
undo it. So when the managers sign off at the end, they're partly signing off over
blank pages in the logbook. The thing the product sells needs to be airtight.

### You sometimes have to leave the room to check the recipe

The product's #1 rule is "show the proof right next to the answer." Step 2 does this
beautifully (the exact quote is right there). But Step 1 just gives you a link that
opens a new tab — so you have to leave the screen to read the proof, which is exactly
what the product set out to prevent. The two steps should behave the same way.

### The most dangerous warning is hidden

In Step 3, the warning that says **"no rule covers this ingredient yet"** — the thing
that makes a tax return look done but be wrong — is tucked away at the very bottom of
the screen. The single scariest thing in the whole product should be the loudest, not
the quietest.

### It's built for a careful beginner, not a daily expert

An expert who uses this all day will find it slow. You can't click the step tracker to
jump back; you can't skip ahead to the hard return; there's no "confirm all the easy
ones at once"; you can't sort the country list. Small shortcuts, but they add up over a
full workday.

### Not everyone can use it comfortably yet

A few accessibility gaps to close: some of the light-grey small text is probably too
faint to read; the live "reading sources…" updates and little counts aren't announced
to screen readers; a few tap targets (the tiny trash and ✕ icons) may be too small; and
some custom controls (the tabs, the editable table cells) don't tell assistive
technology what they are. None are huge, but a tool approvers rely on all day has to
clear this bar.

### Credit where it's due

Step 4's validation panel is the gold standard the rest should copy: it shows the
actual maths, makes you give a reason to override anything, and — crucially — lets you
undo. If every step treated evidence, reasons, and reversibility the way that panel
does, most of the audit's findings would disappear.

---

## The short list, if you only fix five things

1. **Make "Save draft" real** (and stop wiping work when you move between steps).
2. **Fix or remove the broken menu links** and the broken "view audit trail" link.
3. **Ask "why" everywhere a human overrules** — close the logbook's missing pages.
4. **Move Step 3's "no rule yet" warning to the top**, where it can't be missed.
5. **Show the proof in place on every step**, the way Step 2 already does.

*For the formal version with severity ratings, every finding, and the accessibility
details, see `docs/audit.md`.*
