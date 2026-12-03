"use client";

import { SettingsShell } from "@/components/settings-shell";
import { ShieldCheck } from "lucide-react";

/* ───────────────────────────────────────────────────────────────────────────
   Configuration · ACL — access control.

   The second section inside Configuration, alongside Users. Scaffolded and
   waiting on its data: once the access-control structure is shared (the roles,
   the actions, the defaults), this screen gets built out in the same language as
   Users. Until then it carries a clear, on-brand waiting state rather than
   invented rows. ──────────────────────────────────────────────────────────── */

export default function AclPage() {
  return (
    <SettingsShell>
      <div className="flex w-full flex-col gap-8">
        {/* Header */}
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl">ACL</h1>
          <p className="text-sm text-muted-foreground">
            Access control — what each role and user is allowed to do.
          </p>
        </header>

        {/* Awaiting data */}
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-20 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted">
            <ShieldCheck className="size-5 text-muted-foreground" />
          </span>
          <p className="text-sm font-medium text-foreground">ACL is ready to build</p>
          <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
            Share the access-control structure — the roles, the actions and the defaults — and
            this screen gets built to match, in the same language as Users.
          </p>
        </div>
      </div>
    </SettingsShell>
  );
}
