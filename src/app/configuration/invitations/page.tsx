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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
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
  MailPlus,
  UserPlus,
  ShieldCheck,
  Crown,
  SlidersHorizontal,
  RotateCcw,
  AlertTriangle,
  Clock,
  CircleCheck,
  CircleX,
} from "lucide-react";
import { toast } from "sonner";
import { ROLE_LABEL, isLockedSeat, type RoleId } from "@/lib/configuration";
import {
  useInvites,
  cancelInvite,
  type Invite,
  type InviteStatus,
} from "@/lib/invites";

/* Configuration · Invitations (Administration R1) — its own page alongside Users
   and Permissions. An Administrator (or the Super Admin) invites a person here;
   no email is sent in Release 1, so the admin tells them to sign in with Comply
   and Atlas matches the verified email on first sign-in. One pending invite per
   email; a pending invite can be cancelled. */

const PAGE_SIZE = 25;
const CURRENT_ADMIN_NAME = "Annelies Vermeulen";

type StatusFilter = "all" | InviteStatus;

const INVITE_BADGE: Record<InviteStatus, { label: string; variant: "attention" | "settled" | "neutral" }> = {
  pending: { label: "Pending", variant: "attention" },
  accepted: { label: "Accepted", variant: "settled" },
  cancelled: { label: "Cancelled", variant: "neutral" },
};

function RoleBadge({ role }: { role: RoleId }) {
  const brand = isLockedSeat(role);
  return (
    <Badge variant="neutral" className={brand ? "border-brand-edge bg-brand-quiet text-primary" : ""}>
      {role === "super_admin" ? <Crown /> : role === "admin" ? <ShieldCheck /> : null}
      {ROLE_LABEL[role]}
    </Badge>
  );
}

function InviteStatusBadge({ invite }: { invite: Invite }) {
  const { label, variant } = INVITE_BADGE[invite.status];
  return <Badge variant={variant}>{label}</Badge>;
}

/* An overview number — label, tally, tone-tinted icon. Matches the StatTile used
   on the Approvals and Countries dashboards, so the whole app reads as one. */
const TILE_TONE: Record<"attention" | "neutral" | "settled", string> = {
  attention: "bg-attention-quiet text-attention-foreground",
  neutral: "bg-muted text-muted-foreground",
  settled: "bg-settled-quiet text-settled-foreground",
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

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border px-5 py-3.5 last:border-0">
          <Skeleton className="h-3.5 w-48" />
          <Skeleton className="h-5 w-24 rounded-4xl" />
          <Skeleton className="ml-auto h-3.5 w-28" />
          <Skeleton className="h-5 w-20 rounded-4xl" />
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export default function ConfigurationInvitationsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const invites = useInvites();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Invite | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, []);

  const pendingCount = invites.filter((i) => i.status === "pending").length;
  const acceptedCount = invites.filter((i) => i.status === "accepted").length;
  const cancelledCount = invites.filter((i) => i.status === "cancelled").length;

  const filtered = useMemo(
    () => invites.filter((i) => statusFilter === "all" || i.status === statusFilter),
    [invites, statusFilter],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  useEffect(() => setPage((p) => Math.min(p, pageCount)), [pageCount]);
  useEffect(() => setPage(1), [statusFilter]);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, (page - 1) * PAGE_SIZE + PAGE_SIZE);

  function confirmCancel() {
    if (!cancelTarget) return;
    const email = cancelTarget.email;
    cancelInvite(cancelTarget.id);
    setCancelTarget(null);
    toast.success(`Invite for ${email} cancelled.`);
  }

  function onInviteCreated(email: string) {
    toast.success(`Invite created for ${email}.`, {
      description: "Let them know they can sign in with Comply.",
    });
    setStatusFilter("all");
    setPage(1);
  }

  return (
    <ConfigShell>
      <div className="flex flex-col gap-6">
        <ConfigWelcome subtitle="Invite people to this ATLAS workspace and track who hasn't signed in yet." />

        {/* Stat strip */}
        <div className="grid grid-cols-3 gap-4">
          <StatTile tone="attention" icon={<Clock />} label="Pending" value={pendingCount} />
          <StatTile tone="settled" icon={<CircleCheck />} label="Accepted" value={acceptedCount} />
          <StatTile tone="neutral" icon={<CircleX />} label="Cancelled" value={cancelledCount} />
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger className="h-9 w-[170px] bg-card">
              <SlidersHorizontal className="size-3.5 text-muted-foreground" />
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="accepted">Accepted</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus /> Invite user
          </Button>
        </div>

        {/* Table / states */}
        {loading ? (
          <TableSkeleton />
        ) : error ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-risk-quiet">
              <AlertTriangle className="size-4 text-risk-foreground" />
            </span>
            <p className="text-sm font-medium text-foreground">We couldn&apos;t load invites.</p>
            <Button variant="outline" size="sm" className="mt-1" onClick={() => setError(false)}>
              <RotateCcw /> Retry
            </Button>
          </div>
        ) : invites.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted">
              <MailPlus className="size-4 text-muted-foreground" />
            </span>
            <p className="text-sm font-medium text-foreground">No pending invites.</p>
            <Button size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus /> Invite user
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-16 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted">
              <MailPlus className="size-4 text-muted-foreground" />
            </span>
            <p className="text-sm font-medium text-foreground">No invites match these filters.</p>
            <Button variant="outline" size="sm" className="mt-1" onClick={() => setStatusFilter("all")}>
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table className="[&_td]:px-4 [&_td]:py-3.5 [&_th]:px-4 [&_td:first-child]:pl-6 [&_th:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th:last-child]:pr-6">
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Invited by</TableHead>
                  <TableHead>Invited on</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((inv, i) => (
                  <TableRow key={inv.id} className="rise" style={{ "--index": i } as React.CSSProperties}>
                    <TableCell className="text-sm font-medium text-foreground" data-numeric>
                      {inv.email}
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={inv.role} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{inv.invitedBy}</TableCell>
                    <TableCell className="text-sm text-muted-foreground" data-numeric>
                      {inv.invitedOn}
                    </TableCell>
                    <TableCell>
                      <InviteStatusBadge invite={inv} />
                    </TableCell>
                    <TableCell className="text-right">
                      {inv.status === "pending" ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-risk-foreground hover:bg-risk-quiet hover:text-risk-foreground"
                          onClick={() => setCancelTarget(inv)}
                        >
                          Cancel invite
                        </Button>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && pageCount > 1 ? (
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
          setStatusFilter("pending");
        }}
      />

      {/* Cancel invite */}
      <AlertDialog open={cancelTarget !== null} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">Cancel invite?</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              {cancelTarget?.email} won&apos;t be able to sign in with this invite. You can re-invite
              them later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            <AlertDialogCancel>Keep invite</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmCancel}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Cancel invite
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfigShell>
  );
}
