"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Toaster } from "@/components/ui/sonner";
import { Loader2, ShieldAlert, ArrowRight } from "lucide-react";
import { loadRole, ADMINISTRATOR } from "@/lib/approvals";
import { PAGE_FRAME } from "@/lib/page-frame";
import { PageHeader } from "@/components/page-header";

/* The welcome hero shared by both Configuration sections — Fin greets the admin,
   the same way the Query Builder greets the developer. Subtitle per section. */
export function ConfigWelcome({ subtitle }: { subtitle: string }) {
  const firstName = ADMINISTRATOR.name.split(" ")[0];
  return <PageHeader title={`Welcome back, ${firstName}.`} subtitle={subtitle} />;
}

/* ── Configuration shell ───────────────────────────────────────────────────────
   The frame for the admin-only Configuration area: the admin gate, then the app
   spine and the active section's own content. The two sections (Users, ACL) are
   nested under Configuration in the sidebar, so each carries its own header here
   rather than a shared tab bar.

   Access (R1): only an Administrator may be here. The sidebar never shows the
   Configuration group to anyone else, so the only way in as a non-admin is a
   direct URL — which lands on a clear no-access message and bounces home. The
   check reads the seat synchronously on mount (not the hydration default) so an
   admin never flashes the denied state. */

type Gate = "checking" | "ok" | "denied";

export function ConfigShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [gate, setGate] = React.useState<Gate>("checking");

  React.useEffect(() => {
    if (loadRole() === "admin") {
      setGate("ok");
      return;
    }
    setGate("denied");
    const t = setTimeout(() => router.replace("/countries"), 1800);
    return () => clearTimeout(t);
  }, [router]);

  if (gate === "checking") {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  if (gate === "denied") {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-risk-quiet">
          <ShieldAlert className="size-5 text-risk-foreground" />
        </span>
        <h1 className="text-xl">You don&apos;t have access to this page</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Configuration is available to administrators only. Taking you back to your workspace…
        </p>
        <Link
          href="/countries"
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          Go to Countries now <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar active="configuration" />
      <SidebarInset>
        <div className={`${PAGE_FRAME} min-h-[100dvh] py-6`}>{children}</div>
      </SidebarInset>
      <Toaster />
    </SidebarProvider>
  );
}
