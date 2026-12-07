"use client";

import * as React from "react";

/* ── Configuration data model ──────────────────────────────────────────────────
   The admin-only Configuration area: the users synced from Comply, the fixed
   23-permission catalogue, each role's locked defaults, and the per-user EXTRA
   permissions an admin grants on top. Users and roles are owned by Comply — this
   is a read model of that, plus the one thing ATLAS writes: extra grants.

   Everything is a front-end prototype. Extra grants live in sessionStorage so a
   Save survives navigation within the session. ──────────────────────────────── */

export type RoleId = "consultant" | "tax_expert" | "developer" | "admin" | "super_admin";

export const ROLE_LABEL: Record<RoleId, string> = {
  consultant: "Tax Consultant",
  tax_expert: "Tax Expert",
  developer: "Developer",
  admin: "Administrator",
  super_admin: "Super Admin",
};

/* The role chosen at invite, and never changed afterwards (no control anywhere
   changes a user's role). Super Admin can't be invited — it's a seat that already
   exists — so it isn't offered. Order drives the invite dialog's radio cards. */
export const INVITABLE_ROLES: RoleId[] = ["consultant", "tax_expert", "developer", "admin"];

export const ROLE_DESCRIPTION: Record<RoleId, string> = {
  consultant: "Onboards countries: researches, edits and sends each step for approval.",
  tax_expert: "Reviews and approves return types, box mapping and tax rules.",
  developer: "Works on the Query Builder for published countries.",
  admin: "Manages users, invites and their access.",
  super_admin: "Full access to everything, including roles and approvals.",
};

/* The logged-in admin for this prototype — their own row is hidden on the
   Permissions tab, and their status toggle is locked on Users. Matches the
   `admin` seat person in src/lib/approvals.ts. */
export const CURRENT_ADMIN_EMAIL = "annelies.vermeulen@fintua.io";

/* ── The 23-permission catalogue (R4) ──────────────────────────────────────────
   Modelled as presentation ROWS grouped the way the side panel shows them. A row
   is either a View/Edit pair (two permissions that couple — Edit implies View) or
   a single action. The flat id list and the per-row ids are derived from this, so
   the catalogue is defined once. */
export type GroupId = "menu" | "steps" | "actions" | "administration";

export type PermRow =
  | { kind: "pair"; label: string; view: string; edit: string }
  | { kind: "single"; label: string; id: string };

export type PermGroup = { id: GroupId; title: string; rows: PermRow[] };

const pair = (key: string, label: string): PermRow => ({
  kind: "pair",
  label,
  view: `${key}.view`,
  edit: `${key}.edit`,
});
const single = (id: string, label: string): PermRow => ({ kind: "single", label, id });

export const PERMISSION_GROUPS: PermGroup[] = [
  {
    id: "menu",
    title: "Menu items",
    rows: [
      pair("menu.countries", "Countries"),
      pair("menu.maintenance", "Maintenance"),
      pair("menu.approvals", "Approvals"),
      pair("menu.audit", "Audit log"),
    ],
  },
  {
    id: "steps",
    title: "Onboarding steps",
    rows: [
      pair("step.select-country", "Select Country"),
      pair("step.return-types", "Return Types"),
      pair("step.form-retrieval", "Tax Form Retrieval"),
      pair("step.box-mapping", "Form Annotations & Box Mapping"),
      pair("step.rules-generation", "Tax Rules Generation"),
      pair("step.query-builder", "Query Builder"),
    ],
  },
  {
    id: "actions",
    title: "Actions",
    rows: [
      single("action.start-onboarding", "Start country onboarding"),
      single("action.send-approval", "Send for approval"),
      single("action.approve-reject", "Approve / reject"),
      single("action.request-edit", "Request edit"),
      single("action.finalize-qb", "Finalize Query Builder"),
      single("action.review-maintenance", "Review maintenance changes"),
    ],
  },
  {
    id: "administration",
    title: "Administration",
    rows: [
      pair("menu.users", "Users"),
      single("action.roles-approvals", "Roles & approvals"),
    ],
  },
];

/** The ids a row owns (both halves of a pair, or the single id). */
export function rowIds(row: PermRow): string[] {
  return row.kind === "pair" ? [row.view, row.edit] : [row.id];
}

/** Every permission id, in catalogue order. Length is the "total" (23). */
export const ALL_PERMISSION_IDS: string[] = PERMISSION_GROUPS.flatMap((g) =>
  g.rows.flatMap(rowIds),
);
export const TOTAL_PERMISSIONS = ALL_PERMISSION_IDS.length; // 29

/** The one permission the Administrator role stops short of — Super Admin only. */
export const SUPER_ADMIN_ONLY_ID = "action.roles-approvals";

/** A readable label per permission id, e.g. "Countries — Edit" / "Approve / reject".
    Used by the audit log when recording a permissions change. */
export const PERMISSION_LABEL: Record<string, string> = Object.fromEntries(
  PERMISSION_GROUPS.flatMap((g) =>
    g.rows.flatMap((row) =>
      row.kind === "pair"
        ? ([
            [row.view, `${row.label} — View`],
            [row.edit, `${row.label} — Edit`],
          ] as const)
        : ([[row.id, row.label]] as const),
    ),
  ),
);

export function permissionLabel(id: string): string {
  return PERMISSION_LABEL[id] ?? id;
}

/* ── Role defaults (R5) — locked, always granted ───────────────────────────────
   Encoded to the exact totals: Consultant 20, Expert 14, Developer 9, Admin 28,
   Super Admin 29. The Administration ticket adds Users View / Edit and Roles &
   approvals (+3). Super Admin holds every id; Administrator holds every id except
   Roles & approvals (28/29) — that one permission is the Super Admin's alone. */
const ROLE_DEFAULT_IDS: Record<RoleId, string[]> = {
  consultant: [
    "menu.countries.view", "menu.countries.edit", "menu.approvals.view",
    "menu.maintenance.view", "menu.maintenance.edit",
    "step.select-country.view", "step.select-country.edit",
    "step.return-types.view", "step.return-types.edit",
    "step.form-retrieval.view", "step.form-retrieval.edit",
    "step.box-mapping.view", "step.box-mapping.edit",
    "step.rules-generation.view", "step.rules-generation.edit",
    "step.query-builder.view",
    "action.start-onboarding", "action.send-approval", "action.request-edit",
    "action.review-maintenance",
  ],
  tax_expert: [
    "menu.countries.view", "menu.approvals.view", "menu.approvals.edit", "menu.audit.view",
    "menu.maintenance.view", "menu.maintenance.edit",
    "step.select-country.view", "step.return-types.view", "step.form-retrieval.view",
    "step.box-mapping.view", "step.rules-generation.view", "step.query-builder.view",
    "action.approve-reject", "action.review-maintenance",
  ],
  developer: [
    "menu.countries.view",
    "step.select-country.view", "step.return-types.view", "step.form-retrieval.view",
    "step.box-mapping.view", "step.rules-generation.view",
    "step.query-builder.view", "step.query-builder.edit",
    "action.finalize-qb",
  ],
  admin: ALL_PERMISSION_IDS.filter((id) => id !== SUPER_ADMIN_ONLY_ID),
  super_admin: ALL_PERMISSION_IDS,
};

export const ROLE_DEFAULTS: Record<RoleId, Set<string>> = {
  consultant: new Set(ROLE_DEFAULT_IDS.consultant),
  tax_expert: new Set(ROLE_DEFAULT_IDS.tax_expert),
  developer: new Set(ROLE_DEFAULT_IDS.developer),
  admin: new Set(ROLE_DEFAULT_IDS.admin),
  super_admin: new Set(ROLE_DEFAULT_IDS.super_admin),
};

export function defaultsForRole(role: RoleId): Set<string> {
  return ROLE_DEFAULTS[role];
}

/** A permission that comes from the role — ticked, greyed and locked in the panel. */
export function isDefault(role: RoleId, id: string): boolean {
  return ROLE_DEFAULTS[role].has(id);
}

/* ── Users synced from Comply ──────────────────────────────────────────────────
   Built from compact tuples so the ~30-row directory stays readable. Fields match
   R2: name, email, role, status, last login, date added. */
/* Access replaces the old active/inactive switch: a seat is either Active or has
   been Removed. Removing keeps the person's past work (it still shows their name)
   and records who removed it, when and why — surfaced as the row tooltip. */
export type AccessStatus = "active" | "removed";

export type ConfigUser = {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  access: AccessStatus;
  /** "Last sign-in" column — e.g. "Today · 09:41". */
  lastLogin: string;
  /** "Joined" column — date of first sign-in. */
  dateAdded: string;
  initials: string;
  /** Present only on removed seats — drives the greyed-row tooltip. */
  removedBy?: string;
  removedOn?: string;
  removedReason?: string;
};

function initialsOf(name: string): string {
  return name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}
function idOf(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z\s]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

// [name, email, role, access, lastLogin(last sign-in), dateAdded(joined), removed?]
type Removed = { by: string; on: string; reason: string };
type Row = [string, string, RoleId, AccessStatus, string, string, Removed?];
const ROWS: Row[] = [
  ["Annelies Vermeulen", "annelies.vermeulen@fintua.io", "admin", "active", "Just now", "4 Jan 2026"],
  ["Theo Janssen", "theo.janssen@fintua.io", "admin", "active", "Today · 08:12", "4 Jan 2026"],
  ["Atlas Super Admin", "superadmin@fintua.io", "super_admin", "active", "1 Dec 2026 · 18:02", "2 Dec 2025"],
  ["Marco Rossi", "marco.rossi@fintua.io", "consultant", "active", "Today · 09:41", "9 Jan 2026"],
  ["Priya Shah", "priya.shah@fintua.io", "consultant", "active", "Yesterday · 16:28", "9 Jan 2026"],
  ["Camille Dubois", "camille.dubois@fintua.io", "consultant", "active", "Today · 07:55", "12 Feb 2026"],
  ["Elena Fischer", "elena.fischer@fintua.io", "tax_expert", "active", "Today · 10:14", "9 Jan 2026"],
  ["Niamh Brennan", "niamh.brennan@fintua.io", "tax_expert", "active", "30 Nov 2026 · 13:02", "3 Mar 2026"],
  ["Lars Pedersen", "lars.pedersen@fintua.io", "developer", "active", "Today · 11:22", "2 Apr 2026"],
  ["Freya Lindqvist", "freya.lindqvist@fintua.io", "developer", "active", "Today · 10:05", "6 May 2026"],
  [
    "Lucas Moreau", "lucas.moreau@fintua.io", "consultant", "removed", "21 Oct 2026 · 11:03", "9 Jan 2026",
    { by: "Annelies Vermeulen", on: "22 Oct 2026", reason: "Left the tax team." },
  ],
  [
    "Tobias Berger", "tobias.berger@fintua.io", "tax_expert", "removed", "4 Sep 2026 · 15:36", "18 Mar 2026",
    { by: "Theo Janssen", on: "5 Sep 2026", reason: "Contract ended." },
  ],
];

export const USERS: ConfigUser[] = ROWS.map(
  ([name, email, role, access, lastLogin, dateAdded, removed]) => ({
    id: idOf(name),
    name,
    email,
    role,
    access,
    lastLogin,
    dateAdded,
    initials: initialsOf(name),
    ...(removed ? { removedBy: removed.by, removedOn: removed.on, removedReason: removed.reason } : {}),
  }),
);

/* ── Granted set = defaults ∪ extras ───────────────────────────────────────────
   Admins always hold every permission (extras ignored). For everyone else the
   granted set is their role defaults plus whatever the admin has added. */
export function grantedIds(user: ConfigUser, extraIds: string[]): Set<string> {
  const s = new Set(ROLE_DEFAULTS[user.role]);
  // Administrator and Super Admin are locked seats — their sets are fixed (28/29)
  // and extras don't apply. Everyone else is role defaults plus admin-granted extras.
  if (user.role !== "admin" && user.role !== "super_admin")
    for (const id of extraIds) s.add(id);
  return s;
}

/** Whether this seat's permissions are fixed and can't be edited by an admin. */
export function isLockedSeat(role: RoleId): boolean {
  return role === "admin" || role === "super_admin";
}

export function grantedCount(user: ConfigUser, extraIds: string[]): number {
  return grantedIds(user, extraIds).size;
}

/** Whether a user has a stored permission entry yet (distinguishes "never edited"
    from "edited to empty" — matters for the editable Administrator model). */
export function hasUserExtras(map: Record<string, string[]>, userId: string): boolean {
  return Object.prototype.hasOwnProperty.call(map, userId);
}

/** Granted count that respects the editable Administrator model: an admin's
    permissions are a free, editable set (all 23 until an admin edits them), while
    every other role is its locked role-defaults plus any extras. */
export function grantedCountFor(user: ConfigUser, map: Record<string, string[]>): number {
  // Locked seats are their fixed role totals (Administrator 28, Super Admin 29);
  // everyone else is role defaults plus whatever extras the admin has granted.
  if (isLockedSeat(user.role)) return ROLE_DEFAULTS[user.role].size;
  return grantedCount(user, getUserExtras(map, user.id));
}

/** A real portrait for a user, deterministic per email. Served LOCALLY from
    public/avatars/1.jpg … 20.jpg (bundled free portraits), mapped by a stable
    hash — same-origin so it can't be blocked by ad/privacy extensions or network
    filters the way a third-party avatar CDN (pravatar etc.) can. Falls back to
    initials only if the file is genuinely missing. */
export function avatarUrl(email: string): string {
  let h = 0;
  for (let i = 0; i < email.length; i++) h = (h * 31 + email.charCodeAt(i)) >>> 0;
  return `/avatars/${(h % 20) + 1}.jpg`;
}

/* Apply a checkbox toggle with the Edit-includes-View rule, keeping only the
   genuine extras (role defaults are implicit and never stored). */
export function toggleExtra(
  extras: Set<string>,
  row: PermRow,
  target: string,
  checked: boolean,
  defaults: Set<string>,
): Set<string> {
  const next = new Set(extras);
  if (row.kind === "single") {
    if (checked) next.add(target);
    else next.delete(target);
  } else if (target === row.edit) {
    // Edit implies View.
    if (checked) {
      next.add(row.edit);
      next.add(row.view);
    } else {
      next.delete(row.edit);
    }
  } else {
    // Unticking View also unticks Edit.
    if (checked) next.add(row.view);
    else {
      next.delete(row.view);
      next.delete(row.edit);
    }
  }
  // Defaults are always granted — never keep them as stored extras.
  for (const d of defaults) next.delete(d);
  return next;
}

/* ── Extra-grants store (sessionStorage) ───────────────────────────────────────
   Per-user list of extra permission ids. Mirrors the approvals store: a versioned
   key, a window-event bus (sessionStorage doesn't fire `storage` same-tab), and a
   parse guard so a stale shape is dropped, not crashed on. */
type ExtrasMap = Record<string, string[]>;
const KEY = "atlas:config:extras:v2";
const EVENT = "atlas:config:extras:change";

/* Two seeded users carry extra access above their role default, so the sample
   roster matches the spec on both the Users table and the Access control screen:
   Priya Shah (Consultant) 22/29 and Freya Lindqvist (Developer) 10/29. Written
   once, on first read, if nothing is stored yet. */
const SEED_EXTRAS: ExtrasMap = {
  "priya-shah": ["menu.audit.view", "menu.approvals.edit"],
  "freya-lindqvist": ["menu.maintenance.view"],
};

export function loadExtras(): ExtrasMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) {
      try {
        sessionStorage.setItem(KEY, JSON.stringify(SEED_EXTRAS));
      } catch {
        /* storage unavailable — fall back to the seed in memory */
      }
      return { ...SEED_EXTRAS };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") throw new Error("malformed");
    return parsed as ExtrasMap;
  } catch {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    return {};
  }
}

function save(map: ExtrasMap) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(map));
  } catch {
    /* storage unavailable — the event still updates live readers */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function getUserExtras(map: ExtrasMap, userId: string): string[] {
  return map[userId] ?? [];
}

/** Persist a user's extra grants (ids), replacing whatever was there. */
export function setUserExtras(userId: string, ids: string[]): void {
  const map = loadExtras();
  if (ids.length === 0) delete map[userId];
  else map[userId] = ids;
  save(map);
}

/** Live view of the extras map — re-reads on the change event. */
export function useExtras(): ExtrasMap {
  const [map, setMap] = React.useState<ExtrasMap>({});
  React.useEffect(() => {
    const read = () => setMap(loadExtras());
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  return map;
}
