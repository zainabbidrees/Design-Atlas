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
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { Pager } from "@/components/pager";
import Link from "next/link";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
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
import {
  Search,
  Users as UsersIcon,
  UserCheck,
  UserX,
  ShieldCheck,
  MoreHorizontal,
  Eye,
  Ban,
  Power,
  Lock,
  ListFilter,
} from "lucide-react";
import { toast } from "sonner";
import {
  USERS,
  ROLE_LABEL,
  avatarUrl,
  grantedCountFor,
  useExtras,
  TOTAL_PERMISSIONS,
  type ConfigUser,
  type RoleId,
} from "@/lib/configuration";

/* Configuration · Users (R2) — the directory synced from Comply, styled after the
   reference admin panel: a stat strip, search + role/status filters, avatars with
   real portraits, role and status chips, a row actions menu, and pagination. The
   one thing an admin changes is active/inactive (behind a confirm, logged to the
   audit); roles and identities are read-only. */

const PAGE_SIZE = 8;
type StatusFilter = "all" | "active" | "inactive";

const ROLE_FILTER_ORDER: RoleId[] = ["admin", "consultant", "tax_expert", "developer"];

/* The Role column header doubles as a filter — same pattern as the Permissions
   table and the confidence filter on the onboarding steps: a label + funnel that
   opens a checkbox list, multi-select, with per-role counts. */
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

/* ── Primitives ─────────────────────────────────────────────────────────────── */
function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  sub: string;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-border bg-card px-4 py-3.5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        {icon}
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="text-xl font-semibold text-foreground tabular-nums">{value}</span>
        <span className="text-[11px] text-muted-foreground">{sub}</span>
      </div>
    </div>
  );
}

function UserAvatar({ user }: { user: ConfigUser }) {
  return (
    <Avatar className={`size-9 ${user.status === "active" ? "" : "opacity-60"}`}>
      <AvatarImage src={avatarUrl(user.email)} alt="" />
      <AvatarFallback className="bg-muted text-[11px] font-medium text-foreground">
        {user.initials}
      </AvatarFallback>
    </Avatar>
  );
}

function RoleBadge({ role }: { role: RoleId }) {
  return (
    <Badge
      variant="neutral"
      className={role === "admin" ? "border-brand-edge bg-brand-quiet text-primary" : ""}
    >
      {role === "admin" ? <ShieldCheck /> : null}
      {ROLE_LABEL[role]}
    </Badge>
  );
}

function StatusPill({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
        active ? "bg-settled-quiet text-settled-foreground" : "bg-risk-quiet text-risk-foreground"
      }`}
    >
      <span className={`size-1.5 rounded-full ${active ? "bg-settled" : "bg-risk"}`} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 py-2.5 last:border-0">
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right text-sm font-medium text-foreground">{children}</span>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      {Array.from({ length: PAGE_SIZE }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border px-4 py-3.5 last:border-0">
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="ml-auto h-5 w-24 rounded-4xl" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-6 w-6 rounded-md" />
        </div>
      ))}
    </div>
  );
}

/* ── Page ───────────────────────────────────────────────────────────────────── */
export default function ConfigurationUsersPage() {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState(USERS);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<Set<RoleId>>(new Set());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<{ user: ConfigUser; next: boolean } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [profileUser, setProfileUser] = useState<ConfigUser | null>(null);
  const extrasMap = useExtras();

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, []);

  // Stats — real counts off the directory, not invented trends.
  const total = users.length;
  const activeCount = users.filter((u) => u.status === "active").length;
  const inactiveCount = total - activeCount;
  const adminCount = users.filter((u) => u.role === "admin").length;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  // Count per role across the directory, shown in the role filter dropdown.
  const roleCounts = useMemo(() => {
    const c = { admin: 0, consultant: 0, tax_expert: 0, developer: 0 } as Record<RoleId, number>;
    for (const u of users) c[u.role]++;
    return c;
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (q === "" || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
        (roleFilter.size === 0 || roleFilter.has(u.role)) &&
        (statusFilter === "all" || u.status === statusFilter),
    );
  }, [users, query, roleFilter, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => {
    setPage((p) => Math.min(p, pageCount));
  }, [pageCount]);
  // Any filter change returns to page one.
  useEffect(() => {
    setPage(1);
  }, [query, roleFilter, statusFilter]);

  const start = (page - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  function confirmChange() {
    if (!target) return;
    const { user, next } = target;
    setUsers((list) =>
      list.map((u) => (u.id === user.id ? { ...u, status: next ? "active" : "inactive" } : u)),
    );
    setConfirmOpen(false);
    // Configuration actions are deliberately NOT written to the Audit log — only
    // the back-office System activity log records them.
    toast.success(next ? `${user.name} reactivated` : `${user.name} deactivated`, {
      description: next
        ? "They can sign in to Atlas again."
        : "They can no longer sign in to Atlas.",
    });
  }

  const anyFilter = query !== "" || roleFilter.size > 0 || statusFilter !== "all";

  return (
    <ConfigShell>
      <div className="flex flex-col gap-6">
        {/* Welcome hero */}
        <ConfigWelcome subtitle="The people with access to this ATLAS workspace, synced from Comply." />

        {/* Stat strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={<UsersIcon className="size-5" />}
            label="Total Users"
            value={total}
            sub="across all roles"
          />
          <StatCard
            icon={<UserCheck className="size-5 text-settled-foreground" />}
            label="Active Users"
            value={activeCount}
            sub={`${pct(activeCount)}% of users`}
          />
          <StatCard
            icon={<UserX className="size-5 text-risk-foreground" />}
            label="Inactive Users"
            value={inactiveCount}
            sub={`${pct(inactiveCount)}% of users`}
          />
          <StatCard
            icon={<ShieldCheck className="size-5 text-primary" />}
            label="Administrators"
            value={adminCount}
            sub="with full access"
          />
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search users by name, email…"
              className="pl-9"
              aria-label="Search users"
            />
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as StatusFilter)}
            >
              <SelectTrigger className="h-9 w-[150px] bg-card">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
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
            <p className="text-xs text-muted-foreground">Try a different search, role or status.</p>
            {anyFilter ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-1"
                onClick={() => {
                  setQuery("");
                  setRoleFilter(new Set());
                  setStatusFilter("all");
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table className="[&_td]:px-4 [&_td]:py-3.5 [&_th]:px-4 [&_td:first-child]:pl-6 [&_th:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th:last-child]:pr-6 [&_tbody_tr:nth-child(odd)]:bg-muted/50">
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>
                    <RoleFilterHeader
                      active={roleFilter}
                      onChange={setRoleFilter}
                      counts={roleCounts}
                    />
                  </TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="w-12 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((u, i) => {
                  const isAdmin = u.role === "admin";
                  const active = u.status === "active";
                  return (
                    <TableRow
                      key={u.id}
                      className="rise"
                      style={{ "--index": i } as React.CSSProperties}
                    >
                      <TableCell>
                        <span className="flex items-center gap-3">
                          <UserAvatar user={u} />
                          <span
                            className={`text-sm font-medium ${
                              active ? "text-foreground" : "text-muted-foreground"
                            }`}
                          >
                            {u.name}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground" data-numeric>
                        {u.email}
                      </TableCell>
                      <TableCell>
                        <RoleBadge role={u.role} />
                      </TableCell>
                      <TableCell>
                        <StatusPill active={active} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground" data-numeric>
                        {u.dateAdded}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for ${u.name}`}
                            >
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onSelect={() => setProfileUser(u)}>
                              <Eye /> View profile
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {isAdmin ? (
                              <DropdownMenuItem disabled>
                                <Lock /> Managed in Comply
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onSelect={() => {
                                  setTarget({ user: u, next: !active });
                                  setConfirmOpen(true);
                                }}
                                className={
                                  active
                                    ? "text-risk-foreground focus:bg-risk-quiet focus:text-risk-foreground"
                                    : ""
                                }
                              >
                                {active ? (
                                  <>
                                    <Ban /> Deactivate
                                  </>
                                ) : (
                                  <>
                                    <Power /> Activate
                                  </>
                                )}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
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

      {/* Profile panel (read-only) */}
      <Sheet open={profileUser !== null} onOpenChange={(o) => !o && setProfileUser(null)}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[40rem]"
        >
          {profileUser && (
            <>
              <SheetHeader className="gap-0 border-b border-border p-5">
                <div className="flex items-center gap-3.5">
                  <Avatar
                    className={`size-14 ${profileUser.status === "active" ? "" : "opacity-60"}`}
                  >
                    <AvatarImage src={avatarUrl(profileUser.email)} alt="" />
                    <AvatarFallback className="bg-muted text-base font-medium text-foreground">
                      {profileUser.initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <SheetTitle className="truncate text-lg">{profileUser.name}</SheetTitle>
                    <SheetDescription asChild>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <RoleBadge role={profileUser.role} />
                        <StatusPill active={profileUser.status === "active"} />
                      </div>
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto px-5 py-4">
                <DetailRow label="Email">
                  <span data-numeric>{profileUser.email}</span>
                </DetailRow>
                <DetailRow label="Role">{ROLE_LABEL[profileUser.role]}</DetailRow>
                <DetailRow label="Status">
                  {profileUser.status === "active" ? "Active" : "Inactive"}
                </DetailRow>
                <DetailRow label="Date added">
                  <span data-numeric>{profileUser.dateAdded}</span>
                </DetailRow>
                <DetailRow label="Last login">
                  <span data-numeric>{profileUser.lastLogin}</span>
                </DetailRow>
                <DetailRow label="Permissions">
                  <span className="tabular-nums">
                    {grantedCountFor(profileUser, extrasMap)} /{" "}
                    {TOTAL_PERMISSIONS}
                  </span>
                </DetailRow>
              </div>

              <SheetFooter className="flex-row justify-end gap-2 border-t border-border p-4">
                <SheetClose asChild>
                  <Button variant="outline">Close</Button>
                </SheetClose>
                <Button asChild>
                  <Link href="/configuration/acl">Manage access</Link>
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Confirm status change */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {target?.next ? "Reactivate" : "Deactivate"} {target?.user.name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {target?.next
                ? "They'll be able to sign in to Atlas again. Their role and history are unchanged."
                : "They won't be able to sign in to Atlas. Their access to Comply and other products isn't affected, and their country and approval work stays as-is."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmChange}>
              {target?.next ? "Reactivate" : "Deactivate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfigShell>
  );
}
