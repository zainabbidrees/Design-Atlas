"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { SettingsShell } from "@/components/settings-shell";
import { USERS, ROLES, type TeamUser, type Role } from "@/lib/team";

/* ───────────────────────────────────────────────────────────────────────────
   Settings · Users — who the ATLAS users are.

   Scoped to exactly what the settings meeting asked for: the table shows name,
   role and email; each user has an active / inactive status that can be flipped
   (the one control on the screen). Rows are ordered by role so the groups still
   cluster, now as a Role column rather than section headings. All data is
   fixtures. ────────────────────────────────────────────────────────────────── */

function Avatar({ user }: { user: TeamUser }) {
  return (
    <span
      className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground ${
        user.active ? "" : "opacity-60"
      }`}
    >
      {user.initials}
    </span>
  );
}

/* ── Loading skeleton — same column rhythm as the table ──────────────────────── */
function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 border-b border-border px-4 py-3.5 last:border-0"
        >
          <Skeleton className="size-9 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export default function UsersPage() {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState(USERS);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, []);

  const toggle = (id: string, next: boolean) =>
    setUsers((list) => list.map((u) => (u.id === id ? { ...u, active: next } : u)));

  // Flattened into one table, ordered by role catalogue so roles still cluster.
  const rows: { user: TeamUser; role: Role }[] = ROLES.flatMap((role) =>
    users.filter((u) => u.role === role.id).map((user) => ({ user, role })),
  );

  return (
    <SettingsShell>
      <div className="flex w-full flex-col gap-8">
        {/* Header */}
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl">Users</h1>
          <p className="text-sm text-muted-foreground">
            The people with access to this ATLAS workspace.
          </p>
        </header>

        {/* Directory table */}
        {loading ? (
          <TableSkeleton />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ user, role }, i) => (
                  <TableRow
                    key={user.id}
                    className="rise"
                    style={{ "--index": i } as React.CSSProperties}
                    data-state={user.active ? undefined : "inactive"}
                  >
                    {/* User — avatar, name (+ inactive badge) */}
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar user={user} />
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm font-medium ${
                              user.active ? "text-foreground" : "text-muted-foreground"
                            }`}
                          >
                            {user.name}
                          </span>
                          {!user.active && <Badge variant="neutral">Inactive</Badge>}
                        </div>
                      </div>
                    </TableCell>

                    {/* Email */}
                    <TableCell className="text-sm text-muted-foreground" data-numeric>
                      {user.email}
                    </TableCell>

                    {/* Role */}
                    <TableCell className="text-sm text-muted-foreground">{role.label}</TableCell>

                    {/* The one control: active / inactive */}
                    <TableCell>
                      <div className="flex items-center justify-end gap-2.5">
                        <span
                          className={`text-xs ${
                            user.active ? "text-settled-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {user.active ? "Active" : "Inactive"}
                        </span>
                        <Switch
                          checked={user.active}
                          onCheckedChange={(v) => toggle(user.id, v)}
                          aria-label={`${user.name} is ${user.active ? "active" : "inactive"}`}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </SettingsShell>
  );
}
