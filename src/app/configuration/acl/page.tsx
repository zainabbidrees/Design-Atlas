"use client";

import { useEffect, useMemo, useState } from "react";
import { ConfigShell, ConfigWelcome } from "@/components/config-shell";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Pager } from "@/components/pager";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Fin } from "@/components/brand/fin";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Search, Lock, ChevronRight, ListFilter, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { NoticeBanner } from "@/components/states/notice-banner";
import {
  USERS,
  ROLE_LABEL,
  CURRENT_ADMIN_EMAIL,
  PERMISSION_GROUPS,
  TOTAL_PERMISSIONS,
  defaultsForRole,
  grantedCount,
  grantedCountFor,
  isLockedSeat,
  toggleExtra,
  avatarUrl,
  useExtras,
  getUserExtras,
  setUserExtras,
  type ConfigUser,
  type PermRow,
  type RoleId,
} from "@/lib/configuration";

/* Configuration · ACL — access control. Grant extra permissions on top of a
   role's locked defaults. The table shows granted/total; opening a user reveals
   all 23 permissions grouped, with role defaults ticked and locked and the rest
   as checkboxes. Edit implies View. Changes are kept only on Save. */

const PAGE_SIZE = 8;

function eq(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

function RowAvatar({ user, size = "sm" }: { user: ConfigUser; size?: "sm" | "md" }) {
  return (
    <Avatar className={size === "md" ? "size-10" : "size-8"}>
      <AvatarImage src={avatarUrl(user.email)} alt="" />
      <AvatarFallback
        className={`bg-muted font-medium text-foreground ${size === "md" ? "text-sm" : "text-[11px]"}`}
      >
        {user.initials}
      </AvatarFallback>
    </Avatar>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      {Array.from({ length: PAGE_SIZE }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border px-4 py-3.5 last:border-0">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="ml-auto h-5 w-24 rounded-4xl" />
          <Skeleton className="h-4 w-12" />
        </div>
      ))}
    </div>
  );
}

const ROLE_FILTER_ORDER: RoleId[] = ["super_admin", "admin", "consultant", "tax_expert", "developer"];

/* The Role column header doubles as a filter — same pattern as the confidence
   filter on the onboarding steps: a label + funnel that opens a checkbox list. */
function RoleFilterHeader({
  active,
  onChange,
  counts,
}: {
  active: Set<RoleId>;
  onChange: (next: Set<RoleId>) => void;
  counts: Record<RoleId, number>;
}) {
  const on = active.size > 0;
  const toggle = (r: RoleId) => {
    const next = new Set(active);
    if (next.has(r)) next.delete(r);
    else next.add(r);
    onChange(next);
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={on ? `Filter by role (${active.size} selected)` : "Filter by role"}
          className={`inline-flex items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
            on ? "text-primary" : "hover:text-foreground"
          }`}
        >
          Role
          <span
            className={`inline-flex items-center gap-0.5 rounded-sm px-1 py-0.5 ${
              on ? "bg-primary/10" : ""
            }`}
          >
            <ListFilter className="size-3.5" aria-hidden />
            {on && (
              <span data-numeric className="text-[10px] font-semibold leading-none">
                {active.size}
              </span>
            )}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Filter by role</DropdownMenuLabel>
        {ROLE_FILTER_ORDER.map((r) => (
          <DropdownMenuCheckboxItem
            key={r}
            checked={active.has(r)}
            disabled={counts[r] === 0}
            onCheckedChange={() => toggle(r)}
            onSelect={(e) => e.preventDefault()}
          >
            <span>{ROLE_LABEL[r]}</span>
            <span data-numeric className="ml-auto text-xs text-muted-foreground">
              {counts[r]}
            </span>
          </DropdownMenuCheckboxItem>
        ))}
        {on ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onChange(new Set())}>Clear filter</DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function ConfigurationAclPage() {
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState<Set<RoleId>>(new Set());
  const extrasMap = useExtras();

  // The open user's panel + its working draft of EXTRA permission ids.
  const [selected, setSelected] = useState<ConfigUser | null>(null);
  const [draft, setDraft] = useState<Set<string>>(new Set());
  const [showDiscard, setShowDiscard] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, []);

  // Everyone with access except the logged-in admin (their own row is not shown);
  // removed seats can't sign in, so they aren't listed here.
  const roster = useMemo(
    () => USERS.filter((u) => u.email !== CURRENT_ADMIN_EMAIL && u.access === "active"),
    [],
  );

  // Count per role across the roster, shown in the role filter dropdown.
  const roleCounts = useMemo(() => {
    const c = { super_admin: 0, admin: 0, consultant: 0, tax_expert: 0, developer: 0 } as Record<RoleId, number>;
    for (const u of roster) c[u.role]++;
    return c;
  }, [roster]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return roster.filter(
      (u) =>
        (q === "" || u.name.toLowerCase().includes(q)) &&
        (roleFilter.size === 0 || roleFilter.has(u.role)),
    );
  }, [roster, query, roleFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => {
    setPage((p) => Math.min(p, pageCount));
  }, [pageCount]);
  // Any filter change returns to page one.
  useEffect(() => {
    setPage(1);
  }, [query, roleFilter]);
  const start = (page - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  function onSearch(v: string) {
    setQuery(v);
    setPage(1);
  }

  function openUser(u: ConfigUser) {
    setSelected(u);
    setDraft(new Set(getUserExtras(extrasMap, u.id)));
  }

  const stored = selected ? new Set(getUserExtras(extrasMap, selected.id)) : new Set<string>();
  const dirty = selected ? !eq(draft, stored) : false;
  // Administrator and Super Admin seats are locked — their fixed sets can't be
  // changed by another admin (R3).
  const canSave = !!selected && !isLockedSeat(selected.role) && dirty;

  function close() {
    setSelected(null);
    setDraft(new Set());
    setShowDiscard(false);
  }

  function attemptClose() {
    if (dirty) setShowDiscard(true);
    else close();
  }

  function save() {
    if (!selected) return;
    setUserExtras(selected.id, [...draft]);
    toast.success(`Permissions updated for ${selected.name}`, {
      description: `${grantedCount(selected, [...draft])} of ${TOTAL_PERMISSIONS} permissions granted.`,
    });
    close();
  }

  const defaults = selected ? defaultsForRole(selected.role) : new Set<string>();
  const isAdminUser = selected ? isLockedSeat(selected.role) : false;

  function cbState(id: string) {
    const locked = defaults.has(id);
    return {
      checked: locked || draft.has(id),
      disabled: locked || isAdminUser,
    };
  }

  function onToggle(row: PermRow, id: string, checked: boolean) {
    setDraft((d) => toggleExtra(d, row, id, checked, defaults));
  }

  return (
    <ConfigShell>
      <div className="flex flex-col gap-4">
        {/* Welcome hero */}
        <ConfigWelcome subtitle="Access control — the permissions layered on each user's role." />

        {/* Toolbar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search by name"
              className="pl-9"
              aria-label="Search users by name"
            />
          </div>
          <span className="text-xs text-muted-foreground">
            <span className="tabular-nums">{filtered.length}</span>{" "}
            {filtered.length === 1 ? "user" : "users"}
          </span>
        </div>

        {/* Table */}
        {loading ? (
          <TableSkeleton />
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted">
              <Search className="size-4 text-muted-foreground" />
            </span>
            <p className="text-sm font-medium text-foreground">No users match your filters</p>
            <p className="text-xs text-muted-foreground">Try a different name or role.</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-1"
              onClick={() => {
                onSearch("");
                setRoleFilter(new Set());
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table className="[&_td]:px-4 [&_td]:py-3.5 [&_th]:px-4 [&_td:first-child]:pl-6 [&_th:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th:last-child]:pr-6 [&_tbody_tr:nth-child(odd)]:bg-muted/50">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>
                    <RoleFilterHeader
                      active={roleFilter}
                      onChange={setRoleFilter}
                      counts={roleCounts}
                    />
                  </TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((u, i) => {
                  const count = grantedCountFor(u, extrasMap);
                  const locked = isLockedSeat(u.role);
                  return (
                    <TableRow
                      key={u.id}
                      className="rise cursor-pointer"
                      style={{ "--index": i } as React.CSSProperties}
                      onClick={() => openUser(u)}
                    >
                      <TableCell>
                        <span className="flex items-center gap-3">
                          <RowAvatar user={u} />
                          <span className="text-sm font-medium text-foreground">{u.name}</span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">{ROLE_LABEL[u.role]}</Badge>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                          <span className="font-medium text-foreground tabular-nums">
                            {count}
                          </span>
                          <span className="tabular-nums">/ {TOTAL_PERMISSIONS}</span>
                          {locked && <Lock className="size-3 text-muted-foreground" aria-label="Locked" />}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <ChevronRight className="inline size-4 text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination */}
        {!loading && filtered.length > 0 && (
          <div className="flex justify-center sm:justify-end">
            <Pager page={page} pageCount={pageCount} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Permission side panel */}
      <Sheet open={selected !== null} onOpenChange={(open) => !open && attemptClose()}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[40rem]"
        >
          {selected && (
            <>
              <SheetHeader className="gap-1 border-b border-border p-5">
                <div className="flex items-center gap-3">
                  <RowAvatar user={selected} size="md" />
                  <div className="min-w-0 flex-1">
                    <SheetTitle className="truncate text-base">{selected.name}</SheetTitle>
                    <SheetDescription className="flex items-center gap-2">
                      <Badge variant="neutral">{ROLE_LABEL[selected.role]}</Badge>
                    </SheetDescription>
                  </div>
                </div>
                {isAdminUser ? (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock className="size-3" /> {grantedCountFor(selected, extrasMap)} of{" "}
                    {TOTAL_PERMISSIONS} permissions come from the {ROLE_LABEL[selected.role]} role
                    and are locked.
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Role defaults are locked. Tick extra permissions to grant them.
                  </p>
                )}
              </SheetHeader>

              {/* Grouped permission list */}
              <div className="flex-1 overflow-y-auto px-5 py-4">
                {/* A non-admin with nothing granted would sign in to a blank app —
                    warn before that's saved (config-zero-screens). */}
                {!isAdminUser && grantedCount(selected, [...draft]) === 0 && (
                  <NoticeBanner
                    tone="warning"
                    icon={<TriangleAlert aria-hidden />}
                    className="mb-4"
                  >
                    This user will have an empty workspace — grant at least one screen
                    below so they see something when they sign in.
                  </NoticeBanner>
                )}
                <div className="flex flex-col gap-6">
                  {PERMISSION_GROUPS.map((group) => (
                    <section key={group.id} className="flex flex-col">
                      <div className="flex items-center justify-between border-b border-border pb-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wide text-foreground">
                          {group.title}
                        </span>
                        <div className="flex gap-2 text-[11px] text-muted-foreground">
                          {group.id === "actions" ? (
                            <span className="w-10 text-center">On</span>
                          ) : (
                            <>
                              <span className="w-10 text-center">View</span>
                              <span className="w-10 text-center">Edit</span>
                            </>
                          )}
                        </div>
                      </div>
                      {group.rows.map((row) => (
                        <div
                          key={row.kind === "pair" ? row.view : row.id}
                          className="flex items-center justify-between gap-3 border-b border-border/60 py-2.5 last:border-0"
                        >
                          <span className="text-sm text-foreground">{row.label}</span>
                          {row.kind === "pair" ? (
                            <div className="flex gap-2">
                              {[row.view, row.edit].map((id) => {
                                const st = cbState(id);
                                return (
                                  <span key={id} className="flex w-10 justify-center">
                                    <Checkbox
                                      checked={st.checked}
                                      disabled={st.disabled}
                                      onCheckedChange={(v) => onToggle(row, id, v === true)}
                                      aria-label={`${row.label} ${id.endsWith(".edit") ? "Edit" : "View"}`}
                                      className={isAdminUser ? "disabled:opacity-100" : undefined}
                                    />
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="flex w-10 justify-center">
                              {(() => {
                                const st = cbState(row.id);
                                return (
                                  <Checkbox
                                    checked={st.checked}
                                    disabled={st.disabled}
                                    onCheckedChange={(v) => onToggle(row, row.id, v === true)}
                                    aria-label={row.label}
                                    className={isAdminUser ? "disabled:opacity-100" : undefined}
                                  />
                                );
                              })()}
                            </span>
                          )}
                        </div>
                      ))}
                    </section>
                  ))}
                </div>
              </div>

              <SheetFooter className="flex-row justify-end gap-2 border-t border-border p-4">
                <Button variant="outline" onClick={attemptClose}>
                  Cancel
                </Button>
                <Button onClick={save} disabled={!canSave}>
                  Save changes
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Discard unsaved changes */}
      <AlertDialog open={showDiscard} onOpenChange={setShowDiscard}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">Discard changes?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              You have unsaved permission changes{selected ? ` for ${selected.name}` : ""}. Closing
              now discards them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={close}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfigShell>
  );
}
