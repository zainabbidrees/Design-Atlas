"use client";

import * as React from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { PAGE_FRAME } from "@/lib/page-frame";

/* ── Settings shell ────────────────────────────────────────────────────────────
   One frame for the Users / Permissions / System activity screens: the app spine,
   then the page's own full-width content. The secondary left nav was removed — each
   screen carries its own header, so there's no sub-index to keep in sync. */

export function SettingsShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar active="settings" />
      <SidebarInset>
        <div className={`${PAGE_FRAME} min-h-[100dvh] py-6`}>{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
