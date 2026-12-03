import * as React from "react";
import { Fin } from "@/components/brand/fin";

/* ── PageHeader ───────────────────────────────────────────────────────────────
   One header for every screen that opens from the sidebar: the Fin mark above a
   semibold title and a muted subtitle, with an optional action on the right. It
   matches the welcome header on Approvals / Query Builder / Audit / Configuration
   so switching tabs feels like one app. Change the mark size or type hierarchy
   here, never per page, so no two headers drift apart again. */
export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-3">
        <Fin state="idle" size={52} title="Fin" className="text-primary" />
        <div className="flex flex-col gap-1">
          <h1 className="text-[1.75rem] font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {subtitle ? (
            <p className="max-w-[72ch] text-[15px] text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
      </div>
      {action}
    </header>
  );
}
