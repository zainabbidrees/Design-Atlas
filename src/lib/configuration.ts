"use client";

import * as React from "react";

/* ── Configuration data model ──────────────────────────────────────────────────
   The admin-only Configuration area: the users synced from Comply, the fixed
   23-permission catalogue, each role's locked defaults, and the per-user EXTRA
   permissions an admin grants on top. Users and roles are owned by Comply — this
   is a read model of that, plus the one thing ATLAS writes: extra grants.

   Everything is a front-end prototype. Extra grants live in sessionStorage so a
   Save survives navigation within the session. ──────────────────────────────── */

export type RoleId = "consultant" | "tax_expert" | "developer" | "admin";

export const ROLE_LABEL: Record<RoleId, string> = {
  consultant: "Tax Consultant",
  tax_expert: "Tax Expert",
  developer: "Developer",
  admin: "Administrator",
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
export type GroupId = "menu" | "steps" | "actions";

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
];

/** The ids a row owns (both halves of a pair, or the single id). */
export function rowIds(row: PermRow): string[] {
  return row.kind === "pair" ? [row.view, row.edit] : [row.id];
}

/** Every permission id, in catalogue order. Length is the "total" (23). */
export const ALL_PERMISSION_IDS: string[] = PERMISSION_GROUPS.flatMap((g) =>
  g.rows.flatMap(rowIds),
);
export const TOTAL_PERMISSIONS = ALL_PERMISSION_IDS.length; // 23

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
   Encoded to the exact totals: Consultant 20, Expert 14, Developer 9, Admin 26.
   The Maintenance ticket adds Maintenance View / Edit / Review maintenance
   changes (+3) to every seat except Developer. Admin is every id. */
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
  admin: ALL_PERMISSION_IDS,
};

export const ROLE_DEFAULTS: Record<RoleId, Set<string>> = {
  consultant: new Set(ROLE_DEFAULT_IDS.consultant),
  tax_expert: new Set(ROLE_DEFAULT_IDS.tax_expert),
  developer: new Set(ROLE_DEFAULT_IDS.developer),
  admin: new Set(ROLE_DEFAULT_IDS.admin),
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
export type UserStatus = "active" | "inactive";

export type ConfigUser = {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  status: UserStatus;
  lastLogin: string;
  dateAdded: string;
  initials: string;
};

function initialsOf(name: string): string {
  return name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}
function emailOf(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z\s]/g, "")
      .trim()
      .replace(/\s+/g, ".") + "@fintua.io"
  );
}

// [name, role, status, lastLogin, dateAdded]
type Row = [string, RoleId, UserStatus, string, string];
const ROWS: Row[] = [
  ["Annelies Vermeulen", "admin", "active", "Just now", "4 Jan 2026"],
  ["Theo Janssen", "admin", "active", "Today · 08:12", "4 Jan 2026"],
  ["Marco Rossi", "consultant", "active", "Today · 09:41", "9 Jan 2026"],
  ["Priya Shah", "consultant", "active", "Yesterday · 16:28", "9 Jan 2026"],
  ["Lucas Moreau", "consultant", "inactive", "21 Oct 2026 · 11:03", "9 Jan 2026"],
  ["Camille Dubois", "consultant", "active", "Today · 07:55", "12 Feb 2026"],
  ["Mateusz Kowalski", "consultant", "active", "2 Dec 2026 · 14:19", "12 Feb 2026"],
  ["Ingrid Holm", "consultant", "active", "1 Dec 2026 · 10:47", "3 Mar 2026"],
  ["Rafael Oliveira", "consultant", "active", "Today · 11:22", "3 Mar 2026"],
  ["Chiara Bianchi", "consultant", "active", "28 Nov 2026 · 09:10", "18 Mar 2026"],
  ["Tobias Berger", "consultant", "inactive", "4 Sep 2026 · 15:36", "18 Mar 2026"],
  ["Aisha Rahman", "consultant", "active", "Today · 08:49", "2 Apr 2026"],
  ["Pavel Novak", "consultant", "active", "30 Nov 2026 · 13:02", "2 Apr 2026"],
  ["Marta Soler", "consultant", "active", "Yesterday · 12:15", "21 Apr 2026"],
  ["Hugo Almeida", "consultant", "active", "2 Dec 2026 · 17:40", "21 Apr 2026"],
  ["Freya Lindqvist", "consultant", "active", "Today · 10:05", "6 May 2026"],
  ["Elena Fischer", "tax_expert", "active", "Today · 09:18", "9 Jan 2026"],
  ["Niamh Brennan", "tax_expert", "active", "Yesterday · 14:52", "9 Jan 2026"],
  ["Sofia Costa", "tax_expert", "active", "1 Dec 2026 · 16:07", "27 Jan 2026"],
  ["Johan Visser", "tax_expert", "active", "Today · 08:33", "27 Jan 2026"],
  ["Katarzyna Zielinska", "tax_expert", "active", "29 Nov 2026 · 11:49", "19 Feb 2026"],
  ["Diego Fernandez", "tax_expert", "active", "2 Dec 2026 · 15:24", "19 Feb 2026"],
  ["Liam O'Connor", "tax_expert", "active", "Today · 07:41", "10 Mar 2026"],
  ["Hana Dvorakova", "tax_expert", "inactive", "12 Aug 2026 · 10:20", "10 Mar 2026"],
  ["Lars Pedersen", "developer", "active", "Today · 09:02", "9 Jan 2026"],
  ["Soren Dahlgaard", "developer", "inactive", "7 Nov 2026 · 18:55", "9 Jan 2026"],
  ["Nina Petrova", "developer", "active", "Yesterday · 13:37", "4 Feb 2026"],
  ["Omer Yilmaz", "developer", "active", "2 Dec 2026 · 16:44", "4 Feb 2026"],
  ["Bruno Caldeira", "developer", "active", "Today · 11:58", "24 Mar 2026"],
];

export const USERS: ConfigUser[] = ROWS.map(([name, role, status, lastLogin, dateAdded]) => ({
  id: name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z\s]/g, "").trim().replace(/\s+/g, "-"),
  name,
  email: emailOf(name),
  role,
  status,
  lastLogin,
  dateAdded,
  initials: initialsOf(name),
}));

/* ── Granted set = defaults ∪ extras ───────────────────────────────────────────
   Admins always hold every permission (extras ignored). For everyone else the
   granted set is their role defaults plus whatever the admin has added. */
export function grantedIds(user: ConfigUser, extraIds: string[]): Set<string> {
  const s = new Set(ROLE_DEFAULTS[user.role]);
  if (user.role !== "admin") for (const id of extraIds) s.add(id);
  return s;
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
  if (user.role === "admin") {
    return hasUserExtras(map, user.id) ? getUserExtras(map, user.id).length : TOTAL_PERMISSIONS;
  }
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
const KEY = "atlas:config:extras:v1";
const EVENT = "atlas:config:extras:change";

export function loadExtras(): ExtrasMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return {};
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
