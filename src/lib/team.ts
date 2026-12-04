/* ── ATLAS directory: users, roles & per-user screen access ────────────────────
   Settings is, above all, where the team sees who its ATLAS users are. Identities
   and roles are provisioned in the back-office directory — not created here — so
   this module is a read model of that: the people, the role each one holds, and
   which screens each one is allowed to see.

   Two things ARE the admin's to change from Settings, and only these:
     • a user's active / inactive status (an inactive user keeps their seat but
       can't sign in), and
     • the screens a user may see — the Permissions screen ticks a box per screen,
       and un-ticking it takes that screen out of the user's sidebar.

   Everything here is fixture data shared by the Users and Permissions screens, so
   the two never drift. Names and emails are reused from the System activity and
   Approvals screens on purpose — one person is one person across the whole app. */

import type { NavKey } from "@/components/app-sidebar";

/* ── Roles ─────────────────────────────────────────────────────────────────────
   Roles come from the directory; this screen shows them, it doesn't mint them.
   The flow language pairs each role with what it does: a maker fills and submits,
   an approver signs off, an admin administers. */
export type RoleId = "consultant" | "tax_expert" | "developer" | "admin";

export type Role = {
  id: RoleId;
  label: string;
  /** The working word used in the flows (maker / approver / administrator). */
  kind: "Maker" | "Approver" | "Administrator";
  blurb: string;
};

export const ROLES: Role[] = [
  {
    id: "consultant",
    label: "Tax Consultant",
    kind: "Maker",
    blurb: "Fills each screen of a country and submits it for approval.",
  },
  {
    id: "tax_expert",
    label: "Tax Expert",
    kind: "Approver",
    blurb: "Reviews and signs off the tax screens assigned to their group.",
  },
  {
    id: "developer",
    label: "Developer",
    kind: "Approver",
    blurb: "Reviews the Query Builder output before it reaches a country.",
  },
  {
    id: "admin",
    label: "Administrator",
    kind: "Administrator",
    blurb: "Manages the workspace, its users and their access.",
  },
];

export const ROLE_BY_ID: Record<RoleId, Role> = Object.fromEntries(
  ROLES.map((r) => [r.id, r]),
) as Record<RoleId, Role>;

/* ── Screens access controls ───────────────────────────────────────────────────
   The permission a box toggles IS a screen. These line up with the sidebar's own
   nav keys, so a screen that's turned off here is literally the nav item that
   disappears from that user's spine. Settings stays out of the list — only an
   admin reaches it, and that's carried by the role, not a per-user tick. */
export type ScreenKey = Exclude<NavKey, "settings" | "configuration">;

export const MANAGEABLE_SCREENS: {
  key: ScreenKey;
  label: string;
  blurb: string;
}[] = [
  { key: "countries", label: "Countries", blurb: "Onboard and browse country workspaces" },
  { key: "query-builder", label: "Query Builder", blurb: "Build and test calculation SQL" },
  { key: "maintenance", label: "Maintenance", blurb: "Re-check published countries and apply changes" },
  { key: "approvals", label: "Approvals", blurb: "Review and sign off submitted screens" },
  { key: "audit", label: "Audit log", blurb: "The workspace's activity history" },
];

export type ScreenAccess = Record<ScreenKey, boolean>;

/* The default grant per role — the sensible starting point the directory hands
   over, which an admin then tailors per person on the Permissions screen. A Tax
   Expert, for instance, lands on Approvals and nothing else (the meeting's own
   example); an admin sees everything. */
const ACCESS_BY_ROLE: Record<RoleId, ScreenKey[]> = {
  consultant: ["countries", "query-builder", "maintenance", "audit"],
  tax_expert: ["maintenance", "approvals"],
  developer: ["query-builder", "approvals"],
  admin: ["countries", "query-builder", "maintenance", "approvals", "audit"],
};

function accessFor(role: RoleId, extra: ScreenKey[] = [], without: ScreenKey[] = []): ScreenAccess {
  const on = new Set<ScreenKey>([...ACCESS_BY_ROLE[role], ...extra]);
  for (const k of without) on.delete(k);
  return Object.fromEntries(
    MANAGEABLE_SCREENS.map((s) => [s.key, on.has(s.key)]),
  ) as ScreenAccess;
}

/* ── People ────────────────────────────────────────────────────────────────────
   The ATLAS users. `access` is seeded from the role but is per-person — a couple
   are nudged off the default so the Permissions screen has something real to show
   (Priya, a consultant, has also been given Approvals; Niamh, a Tax Expert, can
   additionally see Countries). Status is the admin's to flip. */
export type TeamUser = {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  initials: string;
  active: boolean;
  /** Last time this person signed in — fixture, for the directory row. */
  lastActive: string;
  access: ScreenAccess;
};

export const USERS: TeamUser[] = [
  {
    id: "marco-rossi",
    name: "Marco Rossi",
    email: "marco.rossi@fintua.io",
    role: "consultant",
    initials: "MR",
    active: true,
    lastActive: "2 min ago",
    access: accessFor("consultant"),
  },
  {
    id: "priya-shah",
    name: "Priya Shah",
    email: "priya.shah@fintua.io",
    role: "consultant",
    initials: "PS",
    active: true,
    lastActive: "3 hrs ago",
    access: accessFor("consultant", ["approvals"]),
  },
  {
    id: "lucas-moreau",
    name: "Lucas Moreau",
    email: "lucas.moreau@fintua.io",
    role: "consultant",
    initials: "LM",
    active: false,
    lastActive: "6 days ago",
    access: accessFor("consultant"),
  },
  {
    id: "elena-fischer",
    name: "Elena Fischer",
    email: "elena.fischer@fintua.io",
    role: "tax_expert",
    initials: "EF",
    active: true,
    lastActive: "12 min ago",
    access: accessFor("tax_expert"),
  },
  {
    id: "niamh-brennan",
    name: "Niamh Brennan",
    email: "niamh.brennan@fintua.io",
    role: "tax_expert",
    initials: "NB",
    active: true,
    lastActive: "1 hr ago",
    access: accessFor("tax_expert", ["countries"]),
  },
  {
    id: "lars-pedersen",
    name: "Lars Pedersen",
    email: "lars.pedersen@fintua.io",
    role: "developer",
    initials: "LP",
    active: true,
    lastActive: "40 min ago",
    access: accessFor("developer"),
  },
  {
    id: "soren-dahlgaard",
    name: "Søren Dahlgaard",
    email: "soren.dahlgaard@fintua.io",
    role: "developer",
    initials: "SD",
    active: false,
    lastActive: "3 weeks ago",
    access: accessFor("developer"),
  },
  {
    id: "annelies-vermeulen",
    name: "Annelies Vermeulen",
    email: "annelies.vermeulen@fintua.io",
    role: "admin",
    initials: "AV",
    active: true,
    lastActive: "Just now",
    access: accessFor("admin"),
  },
];

/** Count of screens a user can currently reach. */
export function grantedCount(access: ScreenAccess): number {
  return MANAGEABLE_SCREENS.filter((s) => access[s.key]).length;
}
