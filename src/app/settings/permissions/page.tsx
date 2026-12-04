"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { SettingsShell } from "@/components/settings-shell";
import {
  Search,
  ChevronRight,
  Check,
  Globe,
  Database,
  Wrench,
  ClipboardCheck,
  ScrollText,
  Settings as SettingsIcon,
  EyeOff,
  CircleSlash,
} from "lucide-react";
import {
  USERS,
  ROLE_BY_ID,
  MANAGEABLE_SCREENS,
  grantedCount,
  type TeamUser,
  type ScreenKey,
  type ScreenAccess,
} from "@/lib/team";

/* ───────────────────────────────────────────────────────────────────────────
   Settings · Permissions — which screens each user sees.

   Master-detail, straight from the meeting: a list of users on the left; pick
   one and the right pane carries their name and every screen as a checkbox.
   Tick a box and that screen joins the person's sidebar; un-tick it and the
   screen disappears for them. The preview under the boxes shows exactly that —
   the spine they'll actually get. Access lives in component state (a front-end
   stand-in for the back end); the “Saved” tick stands in for the write.
   All data is fixtures. ─────────────────────────────────────────────────────── */

const SCREEN_ICON: Record<ScreenKey, typeof Globe> = {
  countries: Globe,
  "query-builder": Database,
  maintenance: Wrench,
  approvals: ClipboardCheck,
  audit: ScrollText,
};

type AccessMap = Record<string, ScreenAccess>;

function initialMap(): AccessMap {
  return Object.fromEntries(USERS.map((u) => [u.id, { ...u.access }]));
}

/* ── Left: the user list ────────────────────────────────────────────────────── */
function UserList({
  users,
  selectedId,
  onSelect,
  map,
}: {
  users: TeamUser[];
  selectedId: string;
  onSelect: (id: string) => void;
  map: AccessMap;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }, [users, query]);

  return (
    <div className="flex min-h-0 flex-col border-b border-border lg:border-r lg:border-b-0">
      <div className="border-b border-border p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users"
            className="h-9 pl-9"
            aria-label="Search users"
          />
        </div>
      </div>
      <div
        role="listbox"
        aria-label="Users"
        className="max-h-[22rem] overflow-y-auto lg:max-h-[calc(100dvh-16rem)]"
      >
        {filtered.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs text-muted-foreground">No users found.</p>
        ) : (
          filtered.map((u) => {
            const selected = u.id === selectedId;
            const granted = grantedCount(map[u.id]);
            return (
              <button
                key={u.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onSelect(u.id)}
                className={`flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left outline-none transition-colors last:border-0 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset ${
                  selected ? "bg-brand-quiet" : "hover:bg-muted"
                }`}
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${
                    selected ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                  } ${u.active ? "" : "opacity-60"}`}
                >
                  {u.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-sm font-medium ${
                      selected ? "text-primary" : "text-foreground"
                    }`}
                  >
                    {u.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {ROLE_BY_ID[u.role].label}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {granted}/{MANAGEABLE_SCREENS.length}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ── Right: the permission detail for one user ──────────────────────────────── */
function Detail({
  user,
  access,
  onToggle,
  justSaved,
}: {
  user: TeamUser;
  access: ScreenAccess;
  onToggle: (screen: ScreenKey, next: boolean) => void;
  justSaved: boolean;
}) {
  const isAdmin = user.role === "admin";
  const granted = grantedCount(access);

  return (
    <div className="flex min-w-0 flex-col">
      {/* Identity header */}
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-foreground ${
            user.active ? "" : "opacity-60"
          }`}
        >
          {user.initials}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground">{user.name}</h2>
            <Badge variant="neutral">{ROLE_BY_ID[user.role].label}</Badge>
            {!user.active && <Badge variant="neutral">Inactive</Badge>}
          </div>
          <p className="truncate text-xs text-muted-foreground" data-numeric>
            {user.email}
          </p>
        </div>
        <span
          className={`flex items-center gap-1.5 text-xs text-settled-foreground transition-opacity duration-300 ${
            justSaved ? "opacity-100" : "opacity-0"
          }`}
          aria-live="polite"
        >
          <Check className="size-3.5" /> Saved
        </span>
      </div>

      {/* Inactive notice */}
      {!user.active && (
        <div className="flex items-start gap-2.5 border-b border-border bg-muted/40 px-5 py-2.5 text-xs text-muted-foreground">
          <CircleSlash className="mt-px size-3.5 shrink-0" />
          <p>
            This user is inactive and can&apos;t sign in. Access is kept so it&apos;s ready if
            they&apos;re reactivated.
          </p>
        </div>
      )}

      <div className="grid gap-6 p-5 lg:grid-cols-[1fr_15rem]">
        {/* Checkboxes — one per screen */}
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between pb-1">
            <h3 className="text-sm font-semibold text-foreground">Screens</h3>
            <span className="text-xs text-muted-foreground">
              <span className="tabular-nums">{granted}</span> of{" "}
              <span className="tabular-nums">{MANAGEABLE_SCREENS.length}</span> on
            </span>
          </div>
          {MANAGEABLE_SCREENS.map((screen) => {
            const Icon = SCREEN_ICON[screen.key];
            const on = access[screen.key];
            const id = `perm-${screen.key}`;
            return (
              <label
                key={screen.key}
                htmlFor={id}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-2 py-2.5 transition-colors hover:border-border hover:bg-muted/50"
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-md ${
                    on ? "bg-brand-quiet text-primary" : "bg-muted text-muted-foreground"
                  }`}
                >
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">{screen.label}</span>
                  <span className="block text-xs text-muted-foreground">{screen.blurb}</span>
                </span>
                <Checkbox
                  id={id}
                  checked={on}
                  onCheckedChange={(v) => onToggle(screen.key, v === true)}
                  aria-label={`${screen.label} visible to ${user.name}`}
                />
              </label>
            );
          })}
        </div>

        {/* Live preview — the sidebar this user actually gets */}
        <aside className="flex flex-col gap-2">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            What {user.name.split(" ")[0]} sees
          </h3>
          <div className="overflow-hidden rounded-xl border border-border bg-card p-2 shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
            <div className="px-2 py-1.5 text-xs font-semibold text-foreground">ATLAS</div>
            <div className="flex flex-col gap-0.5">
              {MANAGEABLE_SCREENS.map((screen) => {
                const Icon = SCREEN_ICON[screen.key];
                const on = access[screen.key];
                return (
                  <div
                    key={screen.key}
                    className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-xs transition-colors ${
                      on ? "text-foreground" : "text-muted-foreground/40"
                    }`}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span className="flex-1 truncate">{screen.label}</span>
                    {!on && <EyeOff className="size-3 shrink-0" aria-label="hidden" />}
                  </div>
                );
              })}
              {/* Settings rides on the admin role, not a per-screen tick. */}
              {isAdmin && (
                <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-xs text-foreground">
                  <SettingsIcon className="size-3.5 shrink-0" />
                  <span className="flex-1 truncate">Settings</span>
                </div>
              )}
            </div>
          </div>
          {granted === 0 && !isAdmin && (
            <p className="text-xs text-risk-foreground">
              No screens — this user would sign in to an empty workspace.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ── Page body (reads ?user= — kept under Suspense) ─────────────────────────── */
function PermissionsInner() {
  const params = useSearchParams();
  const requested = params.get("user");

  const [map, setMap] = useState<AccessMap>(initialMap);
  const firstValid = requested && USERS.some((u) => u.id === requested) ? requested : USERS[0].id;
  const [selectedId, setSelectedId] = useState(firstValid);
  const [savedPing, setSavedPing] = useState(0);

  // Follow a deep link (e.g. from the Users screen) to the right person.
  useEffect(() => {
    if (requested && USERS.some((u) => u.id === requested)) setSelectedId(requested);
  }, [requested]);

  const selected = USERS.find((u) => u.id === selectedId)!;
  const access = map[selectedId];

  const toggle = (screen: ScreenKey, next: boolean) => {
    setMap((m) => ({ ...m, [selectedId]: { ...m[selectedId], [screen]: next } }));
    setSavedPing((n) => n + 1);
  };

  // Flash the "Saved" tick briefly after each change.
  const [justSaved, setJustSaved] = useState(false);
  useEffect(() => {
    if (savedPing === 0) return;
    setJustSaved(true);
    const t = setTimeout(() => setJustSaved(false), 1600);
    return () => clearTimeout(t);
  }, [savedPing]);

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[300px_1fr]">
      <UserList users={USERS} selectedId={selectedId} onSelect={setSelectedId} map={map} />
      <Detail user={selected} access={access} onToggle={toggle} justSaved={justSaved} />
    </div>
  );
}

function InnerSkeleton() {
  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[300px_1fr]">
      <div className="border-b border-border p-3 lg:border-r lg:border-b-0">
        <Skeleton className="h-9 w-full rounded-md" />
        <div className="mt-3 flex flex-col gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="p-5">
        <Skeleton className="h-11 w-64" />
        <div className="mt-6 flex flex-col gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function PermissionsPage() {
  return (
    <SettingsShell>
      <div className="flex w-full flex-col gap-6">
        {/* Header */}
        <header className="flex flex-col gap-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
            <Link href="/settings/users" className="hover:text-foreground">
              Users
            </Link>
            <ChevronRight className="size-3" />
            <span className="text-foreground">Permissions</span>
          </nav>
          <h1 className="text-2xl">Permissions</h1>
          <p className="text-sm text-muted-foreground">
            Pick a user, then tick the screens they can open. Un-ticking one removes it from
            their sidebar.
          </p>
        </header>

        <Suspense fallback={<InnerSkeleton />}>
          <PermissionsInner />
        </Suspense>
      </div>
    </SettingsShell>
  );
}
