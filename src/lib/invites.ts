"use client";

import * as React from "react";
import type { RoleId } from "@/lib/configuration";

/* ── Pending invites ───────────────────────────────────────────────────────────
   Release 1 has no invite email: an Administrator (or the Super Admin) creates an
   invite, tells the person out-of-band, and Atlas matches it to their Comply
   account by verified email the first time they sign in. An email can hold only
   one *pending* invite; matching ignores case.

   A front-end prototype — invites live in sessionStorage behind a versioned key
   with a window-event bus (sessionStorage doesn't fire `storage` same-tab) and a
   parse guard, mirroring the extras store in src/lib/configuration.ts. ───────── */

export type InviteStatus = "pending" | "accepted" | "cancelled";

export type Invite = {
  id: string;
  email: string;
  role: RoleId;
  invitedBy: string;
  invitedOn: string;
  status: InviteStatus;
  /** Date the invite was accepted or cancelled — shown next to the status. */
  resolvedOn?: string;
};

/* The sample set the design ships with — 4 pending, 1 accepted, 1 cancelled. */
export const SAMPLE_INVITES: Invite[] = [
  { id: "inv-sofia-marino", email: "sofia.marino@fintua.io", role: "consultant", invitedBy: "Annelies Vermeulen", invitedOn: "Today · 09:15", status: "pending" },
  { id: "inv-jonas-weber", email: "jonas.weber@fintua.io", role: "tax_expert", invitedBy: "Theo Janssen", invitedOn: "Yesterday · 14:40", status: "pending" },
  { id: "inv-mei-tanaka", email: "mei.tanaka@fintua.io", role: "developer", invitedBy: "Annelies Vermeulen", invitedOn: "28 Nov 2026 · 11:02", status: "pending" },
  { id: "inv-ravi-menon", email: "ravi.menon@fintua.io", role: "admin", invitedBy: "Atlas Super Admin", invitedOn: "27 Nov 2026 · 15:20", status: "pending" },
  { id: "inv-olivia-grant", email: "olivia.grant@fintua.io", role: "consultant", invitedBy: "Annelies Vermeulen", invitedOn: "20 Nov 2026 · 10:30", status: "accepted", resolvedOn: "21 Nov 2026" },
  { id: "inv-daniel-kovacs", email: "daniel.kovacs@fintua.io", role: "tax_expert", invitedBy: "Theo Janssen", invitedOn: "14 Nov 2026 · 16:05", status: "cancelled", resolvedOn: "15 Nov 2026" },
];

const KEY = "atlas:config:invites:v1";
const EVENT = "atlas:config:invites:change";

function isInvite(v: unknown): v is Invite {
  return (
    !!v &&
    typeof v === "object" &&
    typeof (v as Invite).email === "string" &&
    typeof (v as Invite).role === "string" &&
    typeof (v as Invite).status === "string"
  );
}

export function loadInvites(): Invite[] {
  if (typeof window === "undefined") return SAMPLE_INVITES;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) {
      try {
        sessionStorage.setItem(KEY, JSON.stringify(SAMPLE_INVITES));
      } catch {
        /* storage unavailable — fall back to the sample in memory */
      }
      return [...SAMPLE_INVITES];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isInvite)) throw new Error("malformed");
    return parsed as Invite[];
  } catch {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(SAMPLE_INVITES));
    } catch {
      /* ignore */
    }
    return [...SAMPLE_INVITES];
  }
}

function save(list: Invite[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable — the event still updates live readers */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** The one pending invite for an email, if any (case-insensitive). */
export function pendingInviteFor(list: Invite[], email: string): Invite | undefined {
  const e = email.trim().toLowerCase();
  return list.find((i) => i.status === "pending" && i.email.toLowerCase() === e);
}

/** Create a pending invite for a new email. Returns the created invite. */
export function createInvite(email: string, role: RoleId, invitedBy: string): Invite {
  const list = loadInvites();
  const invite: Invite = {
    id: `inv-${email.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
    email: email.trim(),
    role,
    invitedBy,
    invitedOn: "Just now",
    status: "pending",
  };
  save([invite, ...list]);
  return invite;
}

/** Cancel a pending invite by id. */
export function cancelInvite(id: string): void {
  const list = loadInvites().map((i) =>
    i.id === id && i.status === "pending" ? { ...i, status: "cancelled" as const, resolvedOn: "Today" } : i,
  );
  save(list);
}

/** Live view of the invites list — re-reads on the change event. */
export function useInvites(): Invite[] {
  const [list, setList] = React.useState<Invite[]>(SAMPLE_INVITES);
  React.useEffect(() => {
    const read = () => setList(loadInvites());
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  return list;
}
