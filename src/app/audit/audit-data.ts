/* ── Audit log data ────────────────────────────────────────────────────────────
   The user-facing record of every MANUAL action taken while a country is
   onboarded and approved — "this person did this thing, here, then." It answers
   who owns each manual entry and each approval decision.

   What it is NOT: anything the system or the AI did (that's the backend's System
   activity log).

   It covers two kinds of manual action:
     • country work — an edit or approval on a jurisdiction's onboarding, carrying
       a `countryCode`; and
     • workspace changes — the configuration actions an admin takes on people and
       access (inviting a user, changing a role, granting or revoking a screen,
       deactivating a seat). These carry NO `countryCode`; the table shows them
       under a "Workspace" marker where the country would be, on the Configuration
       stage. (They used to be kept out of this log; they're surfaced now so the
       history is complete.)

   One entry = one manual action. The shape is flat on purpose so it drops
   straight into the table columns (R3): Country, User, Stage, Action,
   Date & time, Before, After. `before`/`after` hold either a status (Pending →
   Approved) or a value (Box 12 → Box 14); either side may be absent, which the
   table renders as an em dash. `field` and `comment` don't get their own column —
   they surface in the row-details panel (R5).

   All fixture data, pending the real event stream. The log is read-only: nothing
   here is ever edited or deleted from the screen. */

/* ── Stages (R2) ───────────────────────────────────────────────────────────────
   The seven stages a manual action can happen on. This is the onboarding +
   approval flow — Query Builder and Approval are stages in their own right, not
   onboarding steps, so the list is defined here rather than indexed off the
   stepper. The order is the flow order; the table shows the label. */
export type Stage =
  | "select_country"
  | "return_types"
  | "tax_form_retrieval"
  | "form_mapping"
  | "tax_rules"
  | "query_builder"
  | "approval"
  | "maintenance"
  | "configuration";

export const STAGES: { key: Stage; label: string }[] = [
  { key: "select_country", label: "Return Types" },
  { key: "return_types", label: "Frequencies & Deadlines" },
  { key: "tax_form_retrieval", label: "Tax Form Retrieval" },
  { key: "form_mapping", label: "Form Annotations & Return Boxes" },
  { key: "tax_rules", label: "Tax Rules Generation" },
  { key: "query_builder", label: "Query Builder" },
  { key: "approval", label: "Approval" },
  // Maintenance re-checks a published country and applies the changes the AI
  // found — a stage in its own right, after the onboarding flow.
  { key: "maintenance", label: "Maintenance" },
  // Configuration is the one workspace-level stage: user and access changes that
  // belong to no single country.
  { key: "configuration", label: "Configuration" },
];

export const STAGE_LABEL: Record<Stage, string> = Object.fromEntries(
  STAGES.map((s) => [s.key, s.label]),
) as Record<Stage, string>;

/* The action vocabulary each stage can log (R2). Kept as data so the fixtures
   stay honest — every entry's action is one of these — and so a filter or legend
   could enumerate them later. */
export const STAGE_ACTIONS: Record<Stage, string[]> = {
  select_country: ["Started onboarding"],
  return_types: ["Added", "Removed", "Edited"],
  tax_form_retrieval: ["Uploaded", "Replaced", "Removed"],
  form_mapping: ["Edited mapping"],
  tax_rules: ["Edited rule"],
  query_builder: ["Edited", "Finalized"],
  approval: [
    "Sent for approval",
    "Resubmitted",
    "Approved",
    "Rejected",
    "Commented",
    "Requested edit",
    "Edit request approved",
    "Edit request rejected",
  ],
  maintenance: [
    "Schedule changed",
    "Maintenance started",
    "Alert acknowledged",
    "Accepted change",
    "Kept original",
    "Sent for approval",
    "Approved",
    "Sent back",
    "Published",
  ],
  // Workspace-level actions on people and access (no country). Roles are set at
  // invite and owned by the directory, so there's no "role changed" here — only
  // the things an admin actually does in Configuration.
  configuration: [
    "Invited user",
    "Activated user",
    "Deactivated user",
    "Access granted",
    "Access revoked",
  ],
};

/* The meaning layer for the Action pill — only approval outcomes and removals
   carry colour; the structural actions (added, edited, uploaded…) stay neutral,
   so the table doesn't light up for routine work. Matches the app's semantic
   tokens: settled (resolved), risk (undone/refused), attention (in flight). */
export type ActionTone = "settled" | "risk" | "attention" | "neutral";

const ACTION_TONE: Record<string, ActionTone> = {
  Approved: "settled",
  Finalized: "settled",
  "Edit request approved": "settled",
  "Accepted change": "settled",
  Published: "settled",
  Rejected: "risk",
  Removed: "risk",
  "Edit request rejected": "risk",
  "Sent back": "risk",
  "Deactivated user": "risk",
  "Access revoked": "risk",
  "Sent for approval": "attention",
  Resubmitted: "attention",
  "Requested edit": "attention",
  "Maintenance started": "attention",
  "Invited user": "attention",
  "Activated user": "settled",
  "Access granted": "settled",
};

export function actionTone(action: string): ActionTone {
  return ACTION_TONE[action] ?? "neutral";
}

export type AuditEntry = {
  id: string;
  /** Lowercase ISO-3166 alpha-2 code the onboarding routes use. Absent on a
      workspace-level (Configuration) entry, which belongs to no country. */
  countryCode?: string;
  /** Who did it — full name, shown even if the person is now inactive. */
  user: string;
  stage: Stage;
  /** One of STAGE_ACTIONS[stage]. */
  action: string;
  /** ISO timestamp; the table renders it in the viewer's local time, newest first. */
  at: string;
  /** Status or value before the change — absent when there wasn't one (shows —). */
  before?: string;
  /** Status or value after the change — absent when there isn't one (shows —). */
  after?: string;
  /** What was touched — not a column; shown in the row details (R5). */
  field?: string;
  /** A note attached to the action, e.g. a rejection reason — shown in details. */
  comment?: string;
};

/* Newest first is applied in the view; the `at` timestamp is the single source of
   sequence. Spread across several days and countries, every stage and action in
   R2 represented, and a handful authored by people who are now inactive (Lucas
   Moreau, Søren Dahlgaard) so their history can still be found and read. */
export const AUDIT_ENTRIES: AuditEntry[] = [
  // ── Workspace / Configuration (no country) ───────────────────────────────────
  { id: "c05", user: "Annelies Vermeulen", stage: "configuration", action: "Invited user", at: "2026-12-04T09:12:00", after: "tomas.oliveira@fintua.io · Editor", field: "User invite", comment: "New editor joining the Iberia desk — invite sent with the Editor role." },
  { id: "c04", user: "Annelies Vermeulen", stage: "configuration", action: "Access granted", at: "2026-12-03T16:35:00", before: "No access", after: "Approvals", field: "Priya Shah — screen access", comment: "Priya is covering approvals while Elena is out." },
  { id: "c03", user: "Annelies Vermeulen", stage: "configuration", action: "Access granted", at: "2026-12-02T08:47:00", before: "No access", after: "Countries", field: "Niamh Brennan — screen access" },
  { id: "c02", user: "Annelies Vermeulen", stage: "configuration", action: "Deactivated user", at: "2026-11-30T18:20:00", before: "Active", after: "Inactive", field: "Lucas Moreau — seat", comment: "Lucas has left the team; seat kept for history, sign-in disabled." },
  { id: "c01", user: "Annelies Vermeulen", stage: "configuration", action: "Access revoked", at: "2026-11-27T13:05:00", before: "Query Builder", after: "No access", field: "Søren Dahlgaard — screen access" },

  // ── 03 Dec 2026 ──────────────────────────────────────────────────────────────
  { id: "a34", countryCode: "de", user: "Elena Fischer", stage: "approval", action: "Approved", at: "2026-12-03T15:48:00", before: "Pending", after: "Approved", field: "Frequencies & Deadlines — Germany", comment: "Frequencies and return set match the Finanzamt guidance. Signed off." },
  { id: "a33", countryCode: "de", user: "Marco Rossi", stage: "approval", action: "Resubmitted", at: "2026-12-03T14:22:00", before: "Rejected", after: "Pending", field: "Frequencies & Deadlines — Germany", comment: "Switched Annual VAT back on and corrected the VIES frequency as requested." },
  { id: "a32", countryCode: "de", user: "Elena Fischer", stage: "approval", action: "Rejected", at: "2026-12-03T11:05:00", before: "Pending", after: "Rejected", field: "Frequencies & Deadlines — Germany", comment: "Annual VAT return is missing, and VIES should be monthly above the €50k threshold. Please fix and resubmit." },
  { id: "a31", countryCode: "fr", user: "Priya Shah", stage: "return_types", action: "Added", at: "2026-12-03T10:40:00", after: "VAT return (CA3)", field: "France — return set" },
  { id: "a30", countryCode: "fr", user: "Priya Shah", stage: "select_country", action: "Started onboarding", at: "2026-12-03T10:31:00", after: "France", field: "New country workspace" },
  { id: "a29", countryCode: "de", user: "Marco Rossi", stage: "form_mapping", action: "Edited mapping", at: "2026-12-03T09:52:00", before: "Box 12", after: "Box 14", field: "UStVA · Net at 19% → grid box" },

  // ── 02 Dec 2026 ──────────────────────────────────────────────────────────────
  { id: "a28", countryCode: "it", user: "Lars Pedersen", stage: "query_builder", action: "Finalized", at: "2026-12-02T17:14:00", before: "Draft", after: "Finalized", field: "Italy — calculation SQL (4 return types)" },
  { id: "a27", countryCode: "it", user: "Lars Pedersen", stage: "query_builder", action: "Edited", at: "2026-12-02T16:50:00", before: "SUM(iva_vendite)", after: "SUM(iva_vendite) − note_credito", field: "Deductible VAT expression" },
  { id: "a26", countryCode: "be", user: "Niamh Brennan", stage: "approval", action: "Requested edit", at: "2026-12-02T15:30:00", before: "Approved", after: "Edit requested", field: "Form Annotations & Return Boxes — Belgium", comment: "Grid 71 mapping needs a second look after the Intervat schema update." },
  { id: "a25", countryCode: "be", user: "Marco Rossi", stage: "tax_rules", action: "Edited rule", at: "2026-12-02T13:11:00", before: "Round half up", after: "Round half to even", field: "Rounding rule" },
  { id: "a24", countryCode: "it", user: "Priya Shah", stage: "tax_form_retrieval", action: "Replaced", at: "2026-12-02T11:26:00", before: "modello_iva_2025.pdf", after: "modello_iva_2026.pdf", field: "Source form — annual VAT" },
  { id: "a23", countryCode: "de", user: "Marco Rossi", stage: "return_types", action: "Edited", at: "2026-12-02T10:18:00", before: "Monthly", after: "Quarterly", field: "VAT return frequency", comment: "Prior-year liability below €7,500, so the return moves to quarterly." },
  { id: "a22", countryCode: "nl", user: "Lucas Moreau", stage: "approval", action: "Commented", at: "2026-12-02T09:03:00", field: "Frequencies & Deadlines — Netherlands", comment: "Holding this until the OSS registration is confirmed — don't approve yet." },

  // ── 01 Dec 2026 ──────────────────────────────────────────────────────────────
  { id: "a21", countryCode: "nl", user: "Elena Fischer", stage: "approval", action: "Approved", at: "2026-12-01T16:44:00", before: "Pending", after: "Approved", field: "Tax Rules Generation — Netherlands" },
  { id: "a20", countryCode: "nl", user: "Priya Shah", stage: "approval", action: "Sent for approval", at: "2026-12-01T15:20:00", before: "Draft", after: "Pending", field: "Tax Rules Generation — Netherlands" },
  { id: "a19", countryCode: "nl", user: "Priya Shah", stage: "tax_rules", action: "Edited rule", at: "2026-12-01T14:58:00", before: "input_vat", after: "input_vat − private_use", field: "Deductible VAT — private-use correction" },
  { id: "a18", countryCode: "be", user: "Niamh Brennan", stage: "approval", action: "Edit request rejected", at: "2026-12-01T12:37:00", before: "Edit requested", after: "Approved", field: "Query Builder — Belgium", comment: "The finalized SQL is correct; the reported discrepancy was a stale preview. Keeping it approved." },
  { id: "a17", countryCode: "be", user: "Søren Dahlgaard", stage: "approval", action: "Requested edit", at: "2026-12-01T11:12:00", before: "Approved", after: "Edit requested", field: "Query Builder — Belgium", comment: "Box 71 total looks off by the rounding delta — can we re-open and check?" },
  { id: "a16", countryCode: "de", user: "Marco Rossi", stage: "tax_form_retrieval", action: "Uploaded", at: "2026-12-01T10:05:00", after: "UStVA_2026.pdf", field: "Source form — monthly VAT" },
  { id: "a15", countryCode: "de", user: "Marco Rossi", stage: "return_types", action: "Added", at: "2026-12-01T09:40:00", after: "Intrastat (dispatches)", field: "Germany — return set" },

  // ── 30 Nov 2026 ──────────────────────────────────────────────────────────────
  { id: "a14", countryCode: "fi", user: "Niamh Brennan", stage: "approval", action: "Approved", at: "2026-11-30T17:02:00", before: "Pending", after: "Approved", field: "Form Annotations & Return Boxes — Finland" },
  { id: "a13", countryCode: "fi", user: "Priya Shah", stage: "form_mapping", action: "Edited mapping", at: "2026-11-30T15:49:00", before: "Unmapped", after: "sales.net_standard", field: "Box 301 — Tax on domestic sales" },
  { id: "a12", countryCode: "fi", user: "Priya Shah", stage: "tax_form_retrieval", action: "Removed", at: "2026-11-30T14:21:00", before: "oma_vero_annex_legacy.pdf", field: "Source form — superseded annex" },
  { id: "a11", countryCode: "no", user: "Lars Pedersen", stage: "query_builder", action: "Finalized", at: "2026-11-30T12:08:00", before: "Draft", after: "Finalized", field: "Norway — calculation SQL" },
  { id: "a10", countryCode: "no", user: "Lucas Moreau", stage: "return_types", action: "Removed", at: "2026-11-30T11:33:00", before: "EC Sales List", field: "Norway — return set", comment: "Norway isn't in the EU; EC Sales List doesn't apply here." },
  { id: "a09", countryCode: "no", user: "Lucas Moreau", stage: "return_types", action: "Edited", at: "2026-11-30T11:10:00", before: "Bi-Monthly", after: "Monthly", field: "VAT return frequency" },
  { id: "a08", countryCode: "no", user: "Lucas Moreau", stage: "select_country", action: "Started onboarding", at: "2026-11-30T10:02:00", after: "Norway", field: "New country workspace" },

  // ── 27 Nov 2026 ──────────────────────────────────────────────────────────────
  { id: "a07", countryCode: "ch", user: "Annelies Vermeulen", stage: "approval", action: "Approved", at: "2026-11-27T16:40:00", before: "Pending", after: "Approved", field: "Frequencies & Deadlines — Switzerland" },
  { id: "a06", countryCode: "ch", user: "Marco Rossi", stage: "approval", action: "Sent for approval", at: "2026-11-27T15:55:00", before: "Draft", after: "Pending", field: "Frequencies & Deadlines — Switzerland" },
  { id: "a05", countryCode: "ch", user: "Marco Rossi", stage: "return_types", action: "Added", at: "2026-11-27T15:12:00", after: "VAT return (effective method)", field: "Switzerland — return set" },
  { id: "a04", countryCode: "ch", user: "Marco Rossi", stage: "select_country", action: "Started onboarding", at: "2026-11-27T14:30:00", after: "Switzerland", field: "New country workspace" },
  { id: "a03", countryCode: "gr", user: "Søren Dahlgaard", stage: "query_builder", action: "Edited", at: "2026-11-27T11:48:00", before: "Draft", after: "Draft", field: "Greece — MyDATA reconciliation query" },
  { id: "a02", countryCode: "gr", user: "Priya Shah", stage: "form_mapping", action: "Edited mapping", at: "2026-11-27T10:26:00", before: "Optional", after: "Required", field: "Mandatory flag — MyDATA code" },
  { id: "a01", countryCode: "gr", user: "Priya Shah", stage: "select_country", action: "Started onboarding", at: "2026-11-27T09:15:00", after: "Greece", field: "New country workspace" },
];

/* ── Derivations ───────────────────────────────────────────────────────────────
   Pure helpers over a list of entries, so the view and its filters read from one
   place. */

/** Two-letter initials from a full name, for the actor avatar. */
export function initialsOf(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
}

/** Distinct country codes present in the log, in first-seen order. Workspace
    entries carry no country, so they're skipped here (the Country filter offers a
    separate "Workspace" option for them). */
export function auditCountryCodes(entries: AuditEntry[] = AUDIT_ENTRIES): string[] {
  return [...new Set(entries.map((e) => e.countryCode).filter((c): c is string => !!c))];
}

/** Whether the log holds any workspace-level (country-less) entries, so the
    Country filter only offers the "Workspace" option when there's something to
    show. */
export function hasWorkspaceEntries(entries: AuditEntry[] = AUDIT_ENTRIES): boolean {
  return entries.some((e) => !e.countryCode);
}

/** Distinct user names present in the log, alphabetical. The User filter adds the
    inactive flag separately (R4) — history stays findable even once someone's
    seat is turned off. */
export function auditUserNames(entries: AuditEntry[] = AUDIT_ENTRIES): string[] {
  return [...new Set(entries.map((e) => e.user))].sort((a, b) => a.localeCompare(b));
}

/** Newest-first, by timestamp. */
export function byNewest(a: AuditEntry, b: AuditEntry): number {
  return b.at.localeCompare(a.at);
}

/** Split an ISO timestamp into the date and time the table shows, in the viewer's
    local time. Called after mount (the page gates on a loading flag), so there's
    no server/client locale mismatch. */
export function formatWhen(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
  };
}

/** Local calendar-day key (YYYY-MM-DD) for an entry, for the Date filter. */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
