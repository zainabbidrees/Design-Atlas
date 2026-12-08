"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Toaster } from "@/components/ui/sonner";
import { PAGE_FRAME } from "@/lib/page-frame";
import { CountryList } from "./country-list";
import { QueryTable } from "./query-table";
import { PUBLISHED_COUNTRIES } from "./qb-data";

/* The Query Builder — its own sidebar tool, between Countries and Approvals (no
   longer an onboarding step). It has two screens: a list of published countries,
   and, when one is opened, that country's query table. Which screen shows is held
   here in `code` (null = the list); `?country=xx` opens a country straight away. */

function QueryBuilderInner() {
  const params = useSearchParams();
  const initial = params.get("country")?.toLowerCase();
  const valid = initial && PUBLISHED_COUNTRIES.some((c) => c.code === initial) ? initial : null;
  const [code, setCode] = useState<string | null>(valid);

  return (
    <SidebarProvider>
      <AppSidebar active="query-builder" />
      <SidebarInset className="bg-background">
        <Toaster />
        {code ? (
          // The table owns its own layout — a PAGE_FRAME main plus the full-bleed
          // sticky footer bar that matches the onboarding steps (Step 1's bottom bar).
          <QueryTable key={code} code={code} onBack={() => setCode(null)} />
        ) : (
          <main className={`${PAGE_FRAME} flex-1 py-6`}>
            <CountryList onOpen={setCode} />
          </main>
        )}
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
