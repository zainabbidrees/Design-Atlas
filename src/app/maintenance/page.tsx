"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { PAGE_FRAME } from "@/lib/page-frame";
import { useRole, ROLE_LABEL, type Role } from "@/lib/approvals";
import { MaintenanceTable } from "./maintenance-table";
import { ReviewScreen } from "./review-screen";

/* The Maintenance tool — its own sidebar item, between Query Builder and
   Approvals. Two screens, held in local state like the Query Builder: the
   maintenance table (alerts + table), and, when a run's View Updates is opened,
   that run's review screen. `?country=xx` deep-links straight to a run's review. */

/* Maintenance View is held by every seat except Developers (R1). */
function canViewMaintenance(role: Role): boolean {
  return role !== "developer";
}

function Chrome({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar active="maintenance" />
      <SidebarInset className="bg-background">
        <Toaster />
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}

type Screen = { name: "table" } | { name: "review"; code: string; runId: string };

function MaintenanceInner() {
  const params = useSearchParams();
  const [role] = useRole();
  const initialCountry = params.get("country")?.toLowerCase() ?? null;
  const initialRun = params.get("run") ?? null;
  const [screen, setScreen] = useState<Screen>(
    initialCountry && initialRun
      ? { name: "review", code: initialCountry, runId: initialRun }
      : { name: "table" },
  );

  // ── Access guard (R1) — everyone but Developers ──────────────────────────────
  if (!canViewMaintenance(role)) {
    return (
      <Chrome>
        <main className={`${PAGE_FRAME} flex flex-1 items-center justify-center py-20`}>
          <div className="flex max-w-sm flex-col items-center gap-3 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
              <ShieldAlert className="size-6" />
            </span>
            <h1 className="text-xl">You don&apos;t have access to Maintenance</h1>
            <p className="text-sm text-muted-foreground">
              Maintenance is available to Tax Experts, Tax Consultants and Administrators. You&apos;re
              signed in as a {ROLE_LABEL[role]} — ask an administrator to grant you access in
              Configuration.
            </p>
            <Button asChild className="mt-1">
              <Link href="/countries">Go to home</Link>
            </Button>
          </div>
        </main>
      </Chrome>
    );
  }

  return (
    <Chrome>
      <main className={`${PAGE_FRAME} flex-1 py-6`}>
        {screen.name === "review" ? (
          <ReviewScreen
            key={`${screen.code}:${screen.runId}`}
            code={screen.code}
            runId={screen.runId}
            onBack={() => setScreen({ name: "table" })}
          />
        ) : (
          <MaintenanceTable onReview={(code, runId) => setScreen({ name: "review", code, runId })} />
        )}
      </main>
    </Chrome>
  );
}

export default function MaintenancePage() {
  return (
    <Suspense>
      <MaintenanceInner />
    </Suspense>
  );
}
