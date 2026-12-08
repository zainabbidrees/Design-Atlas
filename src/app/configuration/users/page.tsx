"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
import { Textarea } from "@/components/ui/textarea";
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
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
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
import { Pager } from "@/components/pager";
import { InviteDialog } from "../invite-dialog";
import {
  Search,
  UserCheck,
  UserX,
  MailPlus,
  ShieldCheck,
  Crown,
  MoreHorizontal,
  SlidersHorizontal,
  Ban,
  Lock,
  ListFilter,
  UserPlus,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import {
  USERS,
  ROLE_LABEL,
  avatarUrl,
  grantedCountFor,
  useExtras,
  isLockedSeat,
  CURRENT_ADMIN_EMAIL,
  TOTAL_PERMISSIONS,
  type ConfigUser,
  type RoleId,
  type AccessStatus,
} from "@/lib/configuration";
import { useInvites } from "@/lib/invites";

/* Configuration · Users (Administration R1) — the directory matched from Comply.
   Where an Administrator sees who has access and removes it; new people are added
   from the separate Invitations page. No role is ever changed here. Locked seats
   — your own row, other Administrators, the Super Admin — show a lock, not a menu,
   because only the Super Admin can change those. */

const PAGE_SIZE = 25;
const CURRENT_ADMIN_NAME = "Annelies Vermeulen";

type AccessFilter = "all" | AccessStatus;
const ROLE_FILTER_ORDER: RoleId[] = ["super_admin", "admin", "consultant", "tax_expert", "developer"];

/* ── Role filter header (funnel in the Role column) ─────────────────────────── */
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
            className={`inline-flex items-center gap-0.5 rounded-sm px-1 py-0.5 ${on ? "bg-primary/10" : ""}`}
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
      <DropdownMenuContent align="start" className="w-56">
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
/* An overview number — label, tally, tone-tinted icon. Matches the StatTile used
   on the Approvals and Countries dashboards, so the whole app reads as one. */
const TILE_TONE: Record<"attention" | "neutral" | "risk" | "settled" | "brand", string> = {
  attention: "bg-attention-quiet text-attention-foreground",
  neutral: "bg-muted text-muted-foreground",
  risk: "bg-risk-quiet text-risk-foreground",
  settled: "bg-settled-quiet text-settled-foreground",
  brand: "bg-brand-quiet text-primary",
};

function StatTile({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: number;
  tone: keyof typeof TILE_TONE;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full [&_svg]:size-3.5 ${TILE_TONE[tone]}`}>
          {icon}
        </span>
      </div>
      <span className="text-2xl font-semibold text-foreground" data-numeric>
        {value}
      </span>
    </div>
  );
}

function RoleBadge({ role }: { role: RoleId }) {
  const brand = isLockedSeat(role);
  return (
    <Badge variant="neutral" className={brand ? "border-brand-edge bg-brand-quiet text-primary" : ""}>
      {role === "super_admin" ? <Crown /> : role === "admin" ? <ShieldCheck /> : null}
      {ROLE_LABEL[role]}
    </Badge>
  );
}

function AccessBadge({ access }: { access: AccessStatus }) {
  return access === "active" ? (
    <Badge variant="settled">
      <span className="size-1.5 rounded-full bg-settled" aria-hidden />
      Active
    </Badge>
  ) : (
    <Badge variant="neutral">
      <span className="size-1.5 rounded-full bg-muted-foreground" aria-hidden />
      Removed
    </Badge>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border px-5 py-3.5 last:border-0">
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="ml-auto h-5 w-24 rounded-4xl" />
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-6 w-6 rounded-md" />
        </div>
      ))}
    </div>
  );
}

/* ── Page ───────────────────────────────────────────────────────────────────── */
export default function ConfigurationUsersPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [usersError, setUsersError] = useState(false);
  const [users, setUsers] = useState(USERS);
  const extrasMap = useExtras();
  const invites = useInvites();

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<Set<RoleId>>(new Set());
  const [accessFilter, setAccessFilter] = useState<AccessFilter>("all");
  const [page, setPage] = useState(1);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<ConfigUser | null>(null);
  const [removeReason, setRemoveReason] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, []);

  // ── Stats ──
  const activeCount = users.filter((u) => u.access === "active").length;
  const removedCount = users.filter((u) => u.access === "removed").length;
  const adminCount = users.filter((u) => u.role === "admin").length;
  const pendingCount = invites.filter((i) => i.status === "pending").length;

  const roleCounts = useMemo(() => {
    const c = { super_admin: 0, admin: 0, consultant: 0, tax_expert: 0, developer: 0 } as Record<RoleId, number>;
    for (const u of users) c[u.role]++;
    return c;
  }, [users]);

  // ── Filtering ──
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (q === "" || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
        (roleFilter.size === 0 || roleFilter.has(u.role)) &&
        (accessFilter === "all" || u.access === accessFilter),
    );
  }, [users, query, roleFilter, accessFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => setPage((p) => Math.min(p, pageCount)), [pageCount]);
  useEffect(() => setPage(1), [query, roleFilter, accessFilter]);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, (page - 1) * PAGE_SIZE + PAGE_SIZE);

  const anyFilter = query !== "" || roleFilter.size > 0 || accessFilter !== "all";
  function clearFilters() {
    setQuery("");
    setRoleFilter(new Set());
    setAccessFilter("all");
  }

  // ── Actions ──
  function confirmRemove() {
    if (!removeTarget || removeReason.trim() === "") return;
    const name = removeTarget.name;
    setUsers((list) =>
      list.map((u) =>
        u.id === removeTarget.id
          ? {
              ...u,
              access: "removed",
              removedBy: CURRENT_ADMIN_NAME,
              removedOn: "Today",
              removedReason: removeReason.trim(),
            }
          : u,
      ),
    );
    setRemoveTarget(null);
    setRemoveReason("");
    toast.success(`Access removed for ${name}.`);
  }

  function onInviteCreated(email: string) {
    toast.success(`Invite created for ${email}.`, {
      description: "Let them know they can sign in with Comply.",
    });
    router.push("/configuration/invitations");
  }

  return (
    <ConfigShell>
      <div className="flex flex-col gap-6">
        <ConfigWelcome subtitle="The people with access to this ATLAS workspace, matched from Comply." />

        {/* Stat strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile tone="settled" icon={<UserCheck />} label="Active" value={activeCount} />
          <StatTile tone="neutral" icon={<UserX />} label="Removed" value={removedCount} />
          <StatTile tone="attention" icon={<MailPlus />} label="Pending invites" value={pendingCount} />
          <StatTile tone="brand" icon={<ShieldCheck />} label="Administrators" value={adminCount} />
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email…"
              className="pl-9"
              aria-label="Search users"
            />
          </div>
          <div className="flex items-center gap-2">
            <Select value={accessFilter} onValueChange={(v) => setAccessFilter(v as AccessFilter)}>
              <SelectTrigger className="h-9 w-[160px] bg-card">
                <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                <SelectValue placeholder="All access" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All access</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="removed">Removed</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => setInviteOpen(true)}>
              <UserPlus /> Invite user
            </Button>
          </div>
        </div>

        {/* Table / states */}
        {loading ? (
          <TableSkeleton />
        ) : usersError ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-risk-quiet">
              <AlertTriangle className="size-4 text-risk-foreground" />
            </span>
            <p className="text-sm font-medium text-foreground">We couldn&apos;t load users.</p>
            <Button variant="outline" size="sm" className="mt-1" onClick={() => setUsersError(false)}>
              <RotateCcw /> Retry
            </Button>
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted">
              <MailPlus className="size-4 text-muted-foreground" />
            </span>
            <p className="text-sm font-medium text-foreground">No users yet. Invite the first person.</p>
            <Button size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus /> Invite user
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted">
              <Search className="size-4 text-muted-foreground" />
            </span>
            <p className="text-sm font-medium text-foreground">No users match your search.</p>
            {anyFilter ? (
              <Button variant="outline" size="sm" className="mt-1" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table className="[&_td]:px-4 [&_td]:py-3.5 [&_th]:px-4 [&_td:first-child]:pl-6 [&_th:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th:last-child]:pr-6">
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>
                    <RoleFilterHeader active={roleFilter} onChange={setRoleFilter} counts={roleCounts} />
                  </TableHead>
                  <TableHead>Access</TableHead>
                  <TableHead>Last sign-in</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead className="w-12 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((u, i) => {
                  const removed = u.access === "removed";
                  const locked = isLockedSeat(u.role);
                  const isSelf = u.email === CURRENT_ADMIN_EMAIL;
                  return (
                    <TableRow
                      key={u.id}
                      className={`rise ${removed ? "bg-muted/40" : ""}`}
                      style={{ "--index": i } as React.CSSProperties}
                    >
                      <TableCell>
                        <span className="flex items-center gap-3">
                          <Avatar className={`size-9 ${removed ? "opacity-50 grayscale" : ""}`}>
                            <AvatarImage src={avatarUrl(u.email)} alt="" />
                            <AvatarFallback className="bg-muted text-[11px] font-medium text-foreground">
                              {u.initials}
                            </AvatarFallback>
                          </Avatar>
                          <span
                            className={`text-sm font-medium ${removed ? "text-muted-foreground" : "text-foreground"}`}
                          >
                            {u.name}
                            {isSelf ? (
                              <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>
                            ) : null}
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
                        {removed ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="cursor-default">
                                <AccessBadge access={u.access} />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              Access removed by {u.removedBy} on {u.removedOn}. Reason: {u.removedReason}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <AccessBadge access={u.access} />
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground" data-numeric>
                        {u.lastLogin}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground" data-numeric>
                        {u.dateAdded}
                      </TableCell>
                      <TableCell className="text-sm tabular-nums">
                        {removed ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <span className="text-foreground">
                            {grantedCountFor(u, extrasMap)}
                            <span className="text-muted-foreground"> / {TOTAL_PERMISSIONS}</span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {locked ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="inline-flex size-8 items-center justify-center text-muted-foreground">
                                <Lock className="size-4" />
                                <span className="sr-only">Locked</span>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>Only the Super Admin can change this user.</TooltipContent>
                          </Tooltip>
                        ) : (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${u.name}`}>
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem onSelect={() => router.push("/configuration/acl")}>
                                <SlidersHorizontal /> Edit access
                              </DropdownMenuItem>
                              {!removed ? (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onSelect={() => {
                                      setRemoveReason("");
                                      setRemoveTarget(u);
                                    }}
                                    className="text-risk-foreground focus:bg-risk-quiet focus:text-risk-foreground"
                                  >
                                    <Ban /> Remove access
                                  </DropdownMenuItem>
                                </>
                              ) : null}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {!loading && !usersError && filtered.length > 0 && pageCount > 1 ? (
          <div className="flex justify-center sm:justify-end">
            <Pager page={page} pageCount={pageCount} onPageChange={setPage} />
          </div>
        ) : null}
      </div>

      {/* Invite dialog */}
      <InviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        invites={invites}
        invitedBy={CURRENT_ADMIN_NAME}
        onCreated={onInviteCreated}
        onViewInvite={() => {
          setInviteOpen(false);
          router.push("/configuration/invitations");
        }}
      />

      {/* Remove access */}
      <AlertDialog open={removeTarget !== null} onOpenChange={(o) => !o && setRemoveTarget(null)}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">Remove access for {removeTarget?.name}?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              {removeTarget?.name} is signed out and loses access to Atlas. Their past work
              stays under their name.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-2">
            <label htmlFor="remove-reason" className="text-sm font-medium text-foreground">
              Reason
            </label>
            <Textarea
              id="remove-reason"
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value.slice(0, 400))}
              maxLength={400}
              rows={3}
              placeholder="Why is access being removed?"
              aria-describedby="remove-reason-count"
            />
            <span id="remove-reason-count" className="self-end text-xs text-muted-foreground tabular-nums">
              {removeReason.length} / 400
            </span>
          </div>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Keep access</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRemove}
              disabled={removeReason.trim() === ""}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Remove access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfigShell>
  );
}
