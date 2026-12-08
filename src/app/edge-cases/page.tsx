"use client";

import * as React from "react";
import { Layers } from "lucide-react";
import { cn } from "cn";
import {
  Sidebar,
  SidebarProvider,
  SidebarInset,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  SidebarRail,
} from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { CATALOG, findEntry, FIRST_ENTRY_ID } from "./registry";

/* The Edge-Case gallery. A standalone showcase (like /styleguide) with the
   product sidebar: categories in the rail, one navigable screen per edge case.
   Walk a lead through every state here; later, pick a built case and apply it to
   a real screen. Entry status: green dot = built into the product, grey = spec. */
export default function EdgeCasesPage() {
  const [selected, setSelected] = React.useState<string>(FIRST_ENTRY_ID);

  // Deep-link support: #entry-id selects a case, so links are shareable.
  React.useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.replace(/^#/, "");
      if (id && findEntry(id)) setSelected(id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const select = (id: string) => {
    setSelected(id);
    window.history.replaceState(null, "", `#${id}`);
  };

  const { category, entry } = findEntry(selected) ?? findEntry(FIRST_ENTRY_ID)!;

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-1.5">
            <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Layers className="size-4" aria-hidden />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold leading-tight">Edge Cases</span>
              <span className="text-xs leading-tight text-muted-foreground">
                ATLAS states gallery
              </span>
            </div>
          </div>
        </SidebarHeader>

        <SidebarContent>
          {CATALOG.map((cat) => (
            <SidebarGroup key={cat.id}>
              <SidebarGroupLabel>{cat.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {cat.entries.map((e) => (
                    <SidebarMenuItem key={e.id}>
                      <SidebarMenuButton
                        isActive={e.id === selected}
                        onClick={() => select(e.id)}
                      >
                        <span
                          className={cn(
                            "size-1.5 shrink-0 rounded-full",
                            e.status === "built"
                              ? "bg-emerald-500"
                              : "bg-muted-foreground/40",
                          )}
                          aria-hidden
                        />
                        <span className="truncate">{e.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <span className="text-sm text-muted-foreground">{category.label}</span>
          <span className="text-muted-foreground">/</span>
          <span className="text-sm font-medium text-foreground">{entry.title}</span>
        </header>

        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                {entry.title}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">{entry.blurb}</p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                entry.status === "built"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {entry.status === "built" ? "Built" : "Spec"}
            </span>
          </div>

          <div className="overflow-auto rounded-xl border bg-background">
            {entry.preview}
          </div>
        </div>
      </SidebarInset>
      <Toaster />
    </SidebarProvider>
  );
}
