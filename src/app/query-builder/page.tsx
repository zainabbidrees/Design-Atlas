"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Toaster } from "@/components/ui/sonner";
import { PAGE_FRAME } from "@/lib/page-frame";
import { CountryList } from "./country-list";
import { QueryTable } from "./query-table";
import { canOpenInQueryBuilder } from "./qb-data";

/* The Query Builder — its own sidebar tool, between Countries and Approvals (no
   longer an onboarding step). Its landing is the country dashboard (every country
   whose onboarding is approved); clicking a country opens that country's query
   table. Each country's Comply data status is a column on the dashboard — there is
   no separate box-level Comply screen. A deep link (`?country=xx`, e.g. an
   approver's "Open" or the Countries list) opens that table directly. */

function QueryBuilderInner() {
  const params = useSearchParams();
  const initial = params.get("country")?.toLowerCase();
  // A deep-linked country reached directly (e.g. an approver opening a pending
  // Query Builder submission) opens its table straight away.
  const valid = initial && canOpenInQueryBuilder(initial) ? initial : null;
  const [code, setCode] = useState<string | null>(valid);

  let body;
  if (code) {
    // The table owns its own layout — a PAGE_FRAME main plus the full-bleed sticky
    // footer bar that matches the onboarding steps (Step 1's bottom bar).
    body = <QueryTable key={code} code={code} onBack={() => setCode(null)} />;
  } else {
    body = (
      <main className={`${PAGE_FRAME} flex-1 py-6`}>
        <CountryList onOpen={setCode} />
      </main>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar active="query-builder" />
      <SidebarInset className="bg-background">
        <Toaster />
        {body}
      </SidebarInset>
    </SidebarProvider>
  );
}

export default function QueryBuilderPage() {
  return (
    <Suspense>
      <QueryBuilderInner />
    </Suspense>
  );
}
