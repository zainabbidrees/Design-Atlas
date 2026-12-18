"use client";

/* ── Notification & email preview ─────────────────────────────────────────────
   A standalone screen that answers one question for stakeholders: "when ATLAS
   notifies someone, what do they actually receive?" It is NOT wired into the app
   chrome — it stands on its own so it can be shown or sent as a reference.

   Two things are shown together, because a recipient gets both:
     1) the push / in-app notification (the glance), and
     2) the full transactional email (the detail + the action).

   The emails mirror the real notification events (see lib/notifications.ts):
   a screen landing in an approver's queue, an approval, changes requested, a new
   comment, a country clearing every step. The brand rules still hold — the email
   header is neutral near-black (hierarchy by weight), the event's meaning is
   carried by the semantic accent (amber / green / red / grey), and purple is
   spent only on the one call to action. ───────────────────────────────────── */

import * as React from "react";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import {
  Clock3,
  Check,
  RotateCcw,
  MessageSquare,
  Globe,
  Star,
  Reply,
  ReplyAll,
  Forward,
  Archive,
  Trash2,
  Inbox,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

/* ── People (kept local so the page is self-contained) ──────────────────────── */
type Person = { name: string; email: string; initials: string; tint: string };

const ATLAS_SENDER = { name: "Fintua ATLAS", email: "notifications@fintua.io" };

const ELENA: Person = {
  name: "Elena Fischer",
  email: "elena.fischer@fintua.io",
  initials: "EF",
  tint: "bg-[#e8dff5] text-[#38125f]",
};
const MARCO: Person = {
  name: "Marco Rossi",
  email: "marco.rossi@fintua.io",
  initials: "MR",
  tint: "bg-[#dbe7f3] text-[#1e4d78]",
};
const PRIYA: Person = {
  name: "Priya Shah",
  email: "priya.shah@fintua.io",
  initials: "PS",
  tint: "bg-[#f3e2d6] text-[#8a4e00]",
};

/* ── The accent that carries the event's meaning ────────────────────────────── */
type Kind = "review" | "approved" | "changes" | "comment" | "onboarded";

const ACCENT: Record<
  Kind,
  {
    label: string;
    icon: typeof Check;
    /* the list category pill + the avatar fallback in the reading pane */
    pill: string;
    /* the thin strip under the email header */
    strip: string;
    /* the icon chip inside the email */
    chip: string;
  }
> = {
  review: {
    label: "Needs review",
    icon: Clock3,
    pill: "bg-attention-quiet text-attention-foreground",
    strip: "bg-attention",
    chip: "bg-attention-quiet text-attention-foreground",
  },
  approved: {
    label: "Approved",
    icon: Check,
    pill: "bg-settled-quiet text-settled-foreground",
    strip: "bg-settled",
    chip: "bg-settled-quiet text-settled-foreground",
  },
  changes: {
    label: "Changes requested",
    icon: RotateCcw,
    pill: "bg-risk-quiet text-risk-foreground",
    strip: "bg-risk",
    chip: "bg-risk-quiet text-risk-foreground",
  },
  comment: {
    label: "Comment",
    icon: MessageSquare,
    pill: "bg-muted text-muted-foreground",
    strip: "bg-muted-foreground/60",
    chip: "bg-muted text-foreground",
  },
  onboarded: {
    label: "Onboarded",
    icon: Globe,
    pill: "bg-settled-quiet text-settled-foreground",
    strip: "bg-settled",
    chip: "bg-settled-quiet text-settled-foreground",
  },
};

/* ── A detail row inside the email's summary card ───────────────────────────── */
type Detail = { label: string; value: string };

type Mail = {
  id: string;
  kind: Kind;
  from: Person; // the person whose action triggered it
  to: Person; // the recipient
  subject: string;
  snippet: string; // the list preview line
  time: string; // short, for the list
  received: string; // long, for the reading pane
  unread: boolean;
  /* email body */
  greetingTo: string; // first name
  lead: React.ReactNode; // the one-line summary
  details: Detail[];
  note?: { author: string; text: string }; // a quoted comment, when there is one
  cta: string; // the primary action label
  reason: string; // the footer "you're receiving this because…"
};

/* Country · step, so the summary card reads like the real screens */
const EMAILS: Mail[] = [
  {
    id: "review",
    kind: "review",
    from: PRIYA,
    to: ELENA,
    subject: "Action needed — Netherlands · Frequencies & Deadlines is ready for your review",
    snippet: "Priya Shah submitted Netherlands · Frequencies & Deadlines to the Approver group.",
    time: "9:41 AM",
    received: "Today at 9:41 AM",
    unread: true,
    greetingTo: "Elena",
    lead: (
      <>
        <strong>Priya Shah</strong> submitted a screen to the Approver group and it&rsquo;s waiting on
        your decision.
      </>
    ),
    details: [
      { label: "Country", value: "Netherlands" },
      { label: "Screen", value: "Frequencies & Deadlines" },
      { label: "Submitted by", value: "Priya Shah · Consultant" },
      { label: "Submitted", value: "Today, 9:41 AM" },
    ],
    cta: "Review in ATLAS",
    reason: "You're receiving this because you're in the Approver group for ATLAS.",
  },
  {
    id: "approved",
    kind: "approved",
    from: ELENA,
    to: MARCO,
    subject: "Approved — Germany · Frequencies & Deadlines",
    snippet: "Elena Fischer approved your submission. No changes needed.",
    time: "8:12 AM",
    received: "Today at 8:12 AM",
    unread: true,
    greetingTo: "Marco",
    lead: (
      <>
        <strong>Elena Fischer</strong> approved the screen you submitted. Nothing more is needed from
        you on this one.
      </>
    ),
    details: [
      { label: "Country", value: "Germany" },
      { label: "Screen", value: "Frequencies & Deadlines" },
      { label: "Approved by", value: "Elena Fischer · Approver" },
      { label: "Decided", value: "Today, 8:12 AM" },
    ],
    cta: "Open in ATLAS",
    reason: "You're receiving this because you submitted this screen for approval.",
  },
  {
    id: "changes",
    kind: "changes",
    from: ELENA,
    to: MARCO,
    subject: "Changes requested — Germany · Form Annotations & Return Boxes",
    snippet: "Elena Fischer sent the screen back with a note. It's with you again.",
    time: "Yesterday",
    received: "Yesterday at 4:55 PM",
    unread: false,
    greetingTo: "Marco",
    lead: (
      <>
        <strong>Elena Fischer</strong> reviewed the screen and asked for a change before it can be
        approved. It&rsquo;s back in your queue.
      </>
    ),
    details: [
      { label: "Country", value: "Germany" },
      { label: "Screen", value: "Form Annotations & Return Boxes" },
      { label: "Returned by", value: "Elena Fischer · Approver" },
      { label: "Returned", value: "Yesterday, 4:55 PM" },
    ],
    note: {
      author: "Elena Fischer",
      text: "Box 81 and Box 86 are mapped to the same source field — please split them before resubmitting. Everything else looks good.",
    },
    cta: "Open the screen",
    reason: "You're receiving this because you submitted this screen for approval.",
  },
  {
    id: "comment",
    kind: "comment",
    from: ELENA,
    to: MARCO,
    subject: "New comment — Germany · Frequencies & Deadlines",
    snippet: "Elena Fischer left a note on the thread.",
    time: "Yesterday",
    received: "Yesterday at 2:18 PM",
    unread: false,
    greetingTo: "Marco",
    lead: (
      <>
        <strong>Elena Fischer</strong> added a comment to the review thread. No action is required —
        reply from the screen if you&rsquo;d like.
      </>
    ),
    details: [
      { label: "Country", value: "Germany" },
      { label: "Screen", value: "Frequencies & Deadlines" },
      { label: "From", value: "Elena Fischer · Approver" },
      { label: "Posted", value: "Yesterday, 2:18 PM" },
    ],
    note: {
      author: "Elena Fischer",
      text: "Quick question on the quarterly deadline model — is the EOP + 10 offset counted in working days or calendar days?",
    },
    cta: "View the thread",
    reason: "You're receiving this because you're following this review thread.",
  },
  {
    id: "onboarded",
    kind: "onboarded",
    from: ELENA,
    to: MARCO,
    subject: "Germany has cleared approval",
    snippet: "Every onboarding step for Germany has been signed off.",
    time: "Mon",
    received: "Monday at 11:30 AM",
    unread: false,
    greetingTo: "Marco",
    lead: (
      <>
        Every onboarding step for Germany has been approved. The country is ready to move to the next
        stage.
      </>
    ),
    details: [
      { label: "Country", value: "Germany" },
      { label: "Steps approved", value: "6 of 6" },
      { label: "Final sign-off", value: "Elena Fischer · Approver" },
      { label: "Completed", value: "Monday, 11:30 AM" },
    ],
    cta: "Open Germany",
    reason: "You're receiving this because you onboarded this country.",
  },
];

export default function EmailPreviewPage() {
  const [selectedId, setSelectedId] = React.useState(EMAILS[0].id);
  const selected = EMAILS.find((m) => m.id === selectedId) ?? EMAILS[0];

  return (
    <main className="min-h-screen bg-muted/40">
      <div className="mx-auto w-full max-w-[1520px] px-4 py-8 sm:px-6">
        {/* Page intro */}
        <header className="mb-6">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Preview
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Notification &amp; email
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            What a recipient gets when ATLAS reaches them. They see a push / in-app notification
            first, then the full email in their inbox. Pick a message on the left to see each one.
          </p>
        </header>

        {/* The mail client */}
        <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-background shadow-sm lg:grid-cols-[320px_1fr]">
          <MailList
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
          <ReadingPane mail={selected} />
        </div>
      </div>
    </main>
  );
}

/* ── Left: the inbox list ───────────────────────────────────────────────────── */
function MailList({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const unread = EMAILS.filter((m) => m.unread).length;
  return (
    <aside className="border-b border-border lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Inbox className="size-4 text-muted-foreground" />
          <span className="text-sm font-semibold text-foreground">Inbox</span>
        </div>
        {unread > 0 ? (
          <span
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-attention-quiet px-1.5 text-[11px] font-medium text-attention-foreground"
            data-numeric
          >
            {unread} new
          </span>
        ) : null}
      </div>
      <ul className="divide-y divide-border">
        {EMAILS.map((m) => {
          const a = ACCENT[m.kind];
          const active = m.id === selectedId;
          return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onSelect(m.id)}
                className={`relative flex w-full flex-col gap-1 px-4 py-3.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 ${
                  active ? "bg-muted" : m.unread ? "bg-background" : "bg-background"
                }`}
              >
                {active ? (
                  <span className="absolute inset-y-0 left-0 w-0.5 bg-primary" aria-hidden />
                ) : null}
                <div className="flex items-center gap-2">
                  <span className="text-sm text-foreground">
                    <span className={m.unread ? "font-semibold" : "font-medium"}>
                      {ATLAS_SENDER.name}
                    </span>
                  </span>
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">{m.time}</span>
                </div>
                <p
                  className={`truncate text-[0.9rem] ${
                    m.unread ? "font-semibold text-foreground" : "font-normal text-foreground/90"
                  }`}
                >
                  {m.subject}
                </p>
                <p className="line-clamp-1 text-xs text-muted-foreground">{m.snippet}</p>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${a.pill}`}
                  >
                    <a.icon className="size-3" />
                    {a.label}
                  </span>
                  {m.unread ? (
                    <span className="ml-auto size-2 shrink-0 rounded-full bg-attention" aria-label="Unread" />
                  ) : null}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

/* The Fintua arrow mark, painted in currentColor so it takes the badge's text
   colour (white on the near-black chip). Used where the Wordmark lockup is too
   much — avatars and the push icon. */
function FintuaMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`aspect-square shrink-0 ${className ?? "h-5"}`}
      style={{
        backgroundColor: "currentColor",
        WebkitMaskImage: "url(/brand/fintua-mark.png)",
        maskImage: "url(/brand/fintua-mark.png)",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
      }}
    />
  );
}

/* ── Right: the device notification, then the email ─────────────────────────── */
function ReadingPane({ mail }: { mail: Mail }) {
  return (
    <section className="flex min-w-0 flex-col bg-muted/30">
      {/* client toolbar — quiet app chrome */}
      <div className="flex items-center gap-1 border-b border-border bg-background px-4 py-2.5 text-muted-foreground">
        <ToolbarBtn icon={Archive} label="Archive" />
        <ToolbarBtn icon={Trash2} label="Delete" />
        <span className="mx-1 h-5 w-px bg-border" />
        <ToolbarBtn icon={Reply} label="Reply" />
        <ToolbarBtn icon={ReplyAll} label="Reply all" />
        <ToolbarBtn icon={Forward} label="Forward" />
        <ToolbarBtn icon={Star} label="Star" className="ml-auto" />
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="w-full px-6 py-9 sm:px-10">
          {/* 1 — the glance */}
          <p className="text-xs text-muted-foreground">On their phone &amp; in the app</p>
          <div className="mt-3">
            <PushToast mail={mail} />
          </div>

          {/* narrative connector */}
          <div className="my-9 flex items-center gap-3 text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs">then, in their inbox</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          {/* 2 — envelope meta, set plainly on the canvas (the client's own UI) */}
          <h2 className="text-xl font-semibold leading-snug tracking-tight text-foreground">
            {mail.subject}
          </h2>
          <div className="mt-4 flex items-center gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
              <FintuaMark className="h-[1.15rem]" />
            </span>
            <div className="min-w-0 flex-1 text-sm leading-snug">
              <p className="flex flex-wrap items-center gap-x-1.5">
                <span className="font-medium text-foreground">{ATLAS_SENDER.name}</span>
                <span className="text-muted-foreground">&lt;{ATLAS_SENDER.email}&gt;</span>
              </p>
              <p className="text-muted-foreground">
                to {mail.to.name} &lt;{mail.to.email}&gt;
              </p>
            </div>
            <span className="shrink-0 self-start text-xs text-muted-foreground">
              {mail.received}
            </span>
          </div>

          {/* 3 — the email itself, one calm card */}
          <div className="mt-5">
            <EmailBody mail={mail} />
          </div>
        </div>
      </div>
    </section>
  );
}

function ToolbarBtn({
  icon: Icon,
  label,
  className = "",
}: {
  icon: typeof Star;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-8 items-center justify-center rounded-md outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 ${className}`}
    >
      <Icon className="size-4" />
    </button>
  );
}

/* The OS / in-app notification card — the first, glanceable touch, styled like a
   phone lock-screen banner. */
function PushToast({ mail }: { mail: Mail }) {
  const a = ACCENT[mail.kind];
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border bg-background p-4 shadow-md shadow-black/5">
      <span className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-foreground text-background">
        <FintuaMark className="h-[1.3rem]" />
        <span
          className={`absolute -right-1.5 -top-1.5 inline-flex size-5 items-center justify-center rounded-full ring-2 ring-background ${a.chip}`}
        >
          <a.icon className="size-3" />
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold text-foreground">ATLAS</span>
          <span className="text-xs text-muted-foreground">now</span>
        </div>
        <p className="mt-1 text-sm font-medium leading-snug text-foreground">{a.label}</p>
        <p className="mt-0.5 line-clamp-2 text-[0.8rem] leading-snug text-muted-foreground">
          {mail.snippet}
        </p>
      </div>
    </div>
  );
}

/* The branded transactional email, centered on a neutral canvas like a client
   renders an HTML email. */
function EmailBody({ mail }: { mail: Mail }) {
  const a = ACCENT[mail.kind];
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
      {/* brand header — neutral near-black, weight over hue */}
      <div className="flex items-center justify-between bg-foreground px-7 py-5 text-background">
        <Wordmark className="text-lg" />
        <span className="text-[11px] uppercase tracking-wider text-background/55">
          Onboarding portal
        </span>
      </div>
      {/* meaning strip — the event's colour, the one place hue carries meaning */}
      <div className={`h-1 w-full ${a.strip}`} />

      <div className="px-7 py-8">
        {/* event chip */}
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${a.chip}`}
        >
          <a.icon className="size-3.5" />
          {a.label}
        </span>

        <p className="mt-6 text-[0.95rem] text-foreground">Hi {mail.greetingTo},</p>
        <p className="mt-3 text-[0.95rem] leading-relaxed text-foreground">{mail.lead}</p>

        {/* summary card */}
        <dl className="mt-6 overflow-hidden rounded-xl bg-muted/50 text-sm">
          {mail.details.map((d, i) => (
            <div
              key={d.label}
              className={`flex gap-4 px-4 py-3 ${i > 0 ? "border-t border-border/70" : ""}`}
            >
              <dt className="w-36 shrink-0 text-muted-foreground">{d.label}</dt>
              <dd className="min-w-0 flex-1 font-medium text-foreground">{d.value}</dd>
            </div>
          ))}
        </dl>

        {/* a quoted note / comment, when there is one */}
        {mail.note ? (
          <figure className="mt-6 border-l-2 border-border pl-4">
            <blockquote className="text-sm leading-relaxed text-foreground">
              &ldquo;{mail.note.text}&rdquo;
            </blockquote>
            <figcaption className="mt-2 text-xs text-muted-foreground">
              {mail.note.author}
            </figcaption>
          </figure>
        ) : null}

        {/* the one action */}
        <div className="mt-8">
          <Button className="h-11 w-full gap-2 px-5 sm:w-auto">
            {mail.cta}
            <ChevronRight className="size-4" />
          </Button>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ExternalLink className="size-3" />
            or paste this link into your browser: atlas.fintua.io/approvals
          </p>
        </div>
      </div>

      {/* footer */}
      <div className="border-t border-border bg-muted/30 px-7 py-6 text-xs leading-relaxed text-muted-foreground">
        <p>{mail.reason}</p>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-1 gap-y-0.5">
          <span className="text-foreground/70">Manage notifications</span>
          <span className="text-border">·</span>
          <span className="text-foreground/70">Help centre</span>
        </p>
        <p className="mt-3.5 text-muted-foreground/70">
          Fintua ATLAS · Country onboarding for the Comply VAT platform
        </p>
      </div>
    </div>
  );
}
