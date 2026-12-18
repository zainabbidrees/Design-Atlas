"use client";

import * as React from "react";
import {
  type Role,
  type ApprovalRequest,
  APPROVER,
  fmtWhen,
  onboardingApprovedCountries,
} from "./approvals";

/* ── Notifications store ───────────────────────────────────────────────────────
   The sidebar's bell: a short, role-aware feed so every seat sees what actually
   concerns it. The consultant hears about decisions on their own submissions; an
   approver group hears about screens landing in (and leaving) its queue; the
   administrator hears program- and configuration-level events. A front-end
   stand-in — the items are fixtures per role — but the read/unread state is real
   and shared, kept in sessionStorage so the unread badge survives navigation and
   a decision made in one place settles the dot everywhere, the same pattern the
   approval store uses. ───────────────────────────────────────────────────────── */

export type NotifBucket = "today" | "week" | "earlier";

/* An icon key, mapped to a lucide glyph in the view — kept out of the data so the
   fixtures stay plain. */
export type NotifIcon =
  | "approved"
  | "rejected"
  | "pending"
  | "comment"
  | "user"
  | "feature"
  | "system"
  | "country"
  | "data"
  | "email";

export type NotifTone = "settled" | "risk" | "attention" | "neutral" | "brand";

export type Notification = {
  id: string;
  title: string;
  body: string;
  time: string; // a human label — these are fixtures, so no live clock
  bucket: NotifBucket;
  icon: NotifIcon;
  tone: NotifTone;
};

export const BUCKET_LABEL: Record<NotifBucket, string> = {
  today: "Today",
  week: "This Week",
  earlier: "Earlier",
};

export const BUCKET_ORDER: NotifBucket[] = ["today", "week", "earlier"];

/* The feed for each seat. Ids are role-prefixed so read-state never collides
   across seats. Newest first within a bucket. */
export const ROLE_NOTIFICATIONS: Record<Role, Notification[]> = {
  consultant: [
    {
      id: "c-1",
      title: "Frequencies & Deadlines approved",
      body: "Elena Fischer approved Germany · Frequencies & Deadlines.",
      time: "1h ago",
      bucket: "today",
      icon: "approved",
      tone: "settled",
    },
    {
      id: "c-2",
      title: "Changes requested",
      body: "Elena Fischer sent back Germany · Form Annotations & Return Boxes with a note.",
      time: "3h ago",
      bucket: "today",
      icon: "rejected",
      tone: "risk",
    },
    {
      id: "c-3",
      title: "New comment",
      body: "Elena Fischer left a note on Germany · Frequencies & Deadlines.",
      time: "5h ago",
      bucket: "today",
      icon: "comment",
      tone: "neutral",
    },
    {
      id: "c-4",
      title: "Still awaiting review",
      body: "Germany · Tax Rules Generation has been pending for 2 days.",
      time: "2d ago",
      bucket: "week",
      icon: "pending",
      tone: "attention",
    },
    {
      id: "c-5",
      title: "Italy fully onboarded",
      body: "Every approval step for Italy has been signed off.",
      time: "Last week",
      bucket: "earlier",
      icon: "country",
      tone: "settled",
    },
  ],
  tax_expert: [
    {
      id: "t-1",
      title: "New screen to review",
      body: "Priya Shah submitted Netherlands · Frequencies & Deadlines for your approval.",
      time: "1h ago",
      bucket: "today",
      icon: "pending",
      tone: "attention",
    },
    {
      id: "t-2",
      title: "Screen resubmitted",
      body: "Marco Rossi resubmitted Germany · Form Annotations after your note.",
      time: "2h ago",
      bucket: "today",
      icon: "pending",
      tone: "attention",
    },
    {
      id: "t-3",
      title: "New comment",
      body: "Marco Rossi replied on Germany · Frequencies & Deadlines.",
      time: "4h ago",
      bucket: "today",
      icon: "comment",
      tone: "neutral",
    },
    {
      id: "t-4",
      title: "Approvals this week",
      body: "You signed off 5 screens across 3 countries.",
      time: "3d ago",
      bucket: "week",
      icon: "approved",
      tone: "settled",
    },
    {
      id: "t-5",
      title: "Assignment updated",
      body: "Query Builder screens now route to the Developer group.",
      time: "Last week",
      bucket: "earlier",
      icon: "system",
      tone: "neutral",
    },
  ],
  developer: [
    {
      id: "d-1",
      title: "Query Builder awaiting review",
      body: "Lucas Moreau submitted Italy · Query Builder for your approval.",
      time: "2h ago",
      bucket: "today",
      icon: "pending",
      tone: "attention",
    },
    {
      id: "d-2",
      title: "Calculated box flagged",
      body: "A box in Italy's Query Builder is marked is_calculated — worth a look.",
      time: "3h ago",
      bucket: "today",
      icon: "data",
      tone: "neutral",
    },
    {
      id: "d-3",
      title: "Query approved",
      body: "You approved Germany · Query Builder.",
      time: "4d ago",
      bucket: "week",
      icon: "approved",
      tone: "settled",
    },
    {
      id: "d-4",
      title: "New: inline SQL preview",
      body: "The Query Builder now previews generated SQL as you tick boxes.",
      time: "Last week",
      bucket: "earlier",
      icon: "feature",
      tone: "brand",
    },
  ],
  admin: [
    {
      id: "a-1",
      title: "New user added",
      body: "Lars Pedersen was added to the Developer group.",
      time: "1h ago",
      bucket: "today",
      icon: "user",
      tone: "neutral",
    },
    {
      id: "a-2",
      title: "Screen awaiting review",
      body: "Netherlands · Frequencies & Deadlines is pending with the Approver group.",
      time: "2h ago",
      bucket: "today",
      icon: "pending",
      tone: "attention",
    },
    {
      id: "a-3",
      title: "Country onboarded",
      body: "Italy completed every approval step.",
      time: "6h ago",
      bucket: "today",
      icon: "country",
      tone: "settled",
    },
    {
      id: "a-4",
      title: "Permissions updated",
      body: "Audit log access was limited to the Approver and Administrator roles.",
      time: "2d ago",
      bucket: "week",
      icon: "system",
      tone: "neutral",
    },
    {
      id: "a-5",
      title: "Configuration enabled",
      body: "The Configuration area is now available to administrators.",
      time: "Last week",
      bucket: "earlier",
      icon: "feature",
      tone: "brand",
    },
  ],
};

/* ── Live, derived notifications ──────────────────────────────────────────────
   The editor's "your onboarding cleared approval" moment, read straight off the
   approval store so it appears the instant the last onboarding step is approved
   (and clears itself if that ever changes). Two rows per finished country — the
   in-app approval notice and the confirmation-email record — both addressed to the
   editor who submitted it. Only the editor seat sees these; merged ahead of the
   fixtures by `useNotifications`, the same way maintenance events are. */
export function approvalNotifications(requests: ApprovalRequest[], role: Role): Notification[] {
  if (role !== "consultant") return [];
  const out: Notification[] = [];
  for (const c of onboardingApprovedCountries(requests)) {
    const when = fmtWhen(c.decidedAt);
    out.push({
      id: `appr-${c.code}-done`,
      title: `${c.country} fully approved`,
      body: `${APPROVER.name} approved every onboarding step for ${c.country}. It's ready for the next stage.`,
      time: when,
      bucket: "today",
      icon: "approved",
      tone: "settled",
    });
    out.push({
      id: `appr-${c.code}-email`,
      title: "Confirmation emailed",
      body: `A confirmation that ${c.country} cleared approval was emailed to ${c.submittedBy.email}.`,
      time: when,
      bucket: "today",
      icon: "email",
      tone: "neutral",
    });
  }
  return out;
}

/* ── Read-state (shared, per notification id) ─────────────────────────────────── */

const READ_KEY = "atlas:notifs:read:v1";
const READ_EVENT = "atlas:notifs:read:change";

function loadRead(): Record<string, true> {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(READ_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, true>) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveRead(map: Record<string, true>): void {
  try {
    sessionStorage.setItem(READ_KEY, JSON.stringify(map));
  } catch {
    /* storage unavailable — the event still updates live readers */
  }
  window.dispatchEvent(new Event(READ_EVENT));
}

export type ReadNotification = Notification & { read: boolean };

/* The feed for a seat, each item carrying its live read flag, plus the unread
   tally and the two actions. Re-reads whenever read-state changes in any tab. */
export function useNotifications(
  role: Role,
  // Extra, live notifications (e.g. maintenance events) merged ahead of the role
  // fixtures and newest first. Read-state is shared with the fixtures.
  extra: Notification[] = [],
): {
  items: ReadNotification[];
  unread: number;
  markRead: (id: string) => void;
  markAllRead: () => void;
} {
  const base = React.useMemo(
    () => [...extra, ...(ROLE_NOTIFICATIONS[role] ?? [])],
    [extra, role],
  );
  const [read, setRead] = React.useState<Record<string, true>>({});

  React.useEffect(() => {
    const sync = () => setRead(loadRead());
    sync();
    window.addEventListener(READ_EVENT, sync);
    return () => window.removeEventListener(READ_EVENT, sync);
  }, []);

  const items = base.map((n) => ({ ...n, read: !!read[n.id] }));
  const unread = items.filter((n) => !n.read).length;

  const markRead = React.useCallback((id: string) => {
    const map = loadRead();
    if (map[id]) return;
    map[id] = true;
    saveRead(map);
  }, []);

  const markAllRead = React.useCallback(() => {
    const map = loadRead();
    let changed = false;
    for (const n of base) {
      if (!map[n.id]) {
        map[n.id] = true;
        changed = true;
      }
    }
    if (changed) saveRead(map);
  }, [base]);

  return { items, unread, markRead, markAllRead };
}
