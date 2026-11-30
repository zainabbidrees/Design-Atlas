"use client";

import Link from "next/link";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Globe,
  ClipboardCheck,
  ScrollText,
  Settings,
  ChevronsUpDown,
  LogOut,
} from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { EXPERT, APPROVER, useApprovals, pendingCount } from "@/lib/approvals";

/* The app's single left spine — one source of truth so every screen shares the
   same chrome (light panel, purple active pill, working account menu). */

export type NavKey = "countries" | "approvals" | "audit" | "settings";

const NAV: { key: NavKey; icon: typeof Globe; label: string; href: string }[] = [
  { key: "countries", icon: Globe, label: "Countries", href: "/countries" },
  { key: "approvals", icon: ClipboardCheck, label: "Approvals", href: "/approvals" },
  { key: "audit", icon: ScrollText, label: "Audit log", href: "/audit" },
  { key: "settings", icon: Settings, label: "Settings", href: "/settings/system-activity" },
];

export function AppSidebar({
  active,
  persona = "expert",
}: {
  active: NavKey;
  /* Whose seat this is. The Approvals screen is reviewed as the approver, so it
     passes "approver"; everywhere else the expert's account shows. */
  persona?: "expert" | "approver";
}) {
  // Live count of what's still waiting on an approver — drives the badge.
  const { requests } = useApprovals();
  const pending = pendingCount(requests);
  const who = persona === "approver" ? APPROVER : EXPERT;
  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader>
        <div className="flex items-center justify-between gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Wordmark className="text-xl text-foreground group-data-[collapsible=icon]:hidden" />
          <SidebarTrigger className="text-muted-foreground [&_svg]:size-5!" />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>General</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map((item) => (
                <SidebarMenuItem key={item.key}>
                  <SidebarMenuButton
                    asChild
                    isActive={item.key === active}
                    tooltip={item.label}
                    className="h-10 gap-3 px-3 text-[0.925rem] [&>svg]:size-5 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! data-[active=true]:bg-sidebar-primary data-[active=true]:font-medium data-[active=true]:text-sidebar-primary-foreground"
                  >
                    <Link href={item.href}>
                      <item.icon />
                      <span className="group-data-[collapsible=icon]:hidden">{item.label}</span>
                      {item.key === "approvals" && pending > 0 ? (
                        <span className="ml-auto inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-attention-quiet px-1 text-[10px] font-medium text-attention-foreground group-data-[collapsible=icon]:hidden">
                          {pending}
                        </span>
                      ) : null}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-xs font-medium text-sidebar-primary-foreground">
                {who.initials}
              </span>
              <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <span className="block truncate text-sm font-medium text-foreground">
                  {who.name}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {who.title}
                </span>
              </span>
              <ChevronsUpDown className="size-4 text-muted-foreground group-data-[collapsible=icon]:hidden" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-[13.5rem]">
            <DropdownMenuLabel>
              <span className="block text-sm font-medium text-foreground">
                {who.name}
              </span>
              <span className="block text-xs font-normal text-muted-foreground">
                {who.email}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings/system-activity">
                <Settings /> Account settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
