"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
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
  Check,
  Repeat,
} from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import {
  type Role,
  ROLE_PERSON,
  ROLE_LABEL,
  useRole,
  useApprovals,
  pendingCountForGroup,
} from "@/lib/approvals";

/* The app's single left spine — one source of truth so every screen shares the
   same chrome (light panel, purple active pill, working account menu). */

export type NavKey = "countries" | "approvals" | "audit" | "settings";

// Where the consultant last was, so an approver round-trip returns them there.
const CONSULTANT_PATH_KEY = "atlas:consultant:lastPath";

const NAV: { key: NavKey; icon: typeof Globe; label: string; href: string }[] = [
  { key: "countries", icon: Globe, label: "Countries", href: "/countries" },
  { key: "approvals", icon: ClipboardCheck, label: "Approvals", href: "/approvals" },
  { key: "audit", icon: ScrollText, label: "Audit log", href: "/audit" },
  { key: "settings", icon: Settings, label: "Settings", href: "/settings/system-activity" },
];

export function AppSidebar({ active }: { active: NavKey }) {
  // The current seat drives whose account shows and what the badge counts. The
  // switcher in the footer moves between consultant and the two approver groups.
  const [role, setRole] = useRole();
  const router = useRouter();
  const pathname = usePathname();
  const { requests } = useApprovals();
  const who = ROLE_PERSON[role];

  // While acting as the consultant, remember the workspace page they're on, so
  // switching into an approver seat and back drops them exactly where they left
  // (e.g. Step 4 with its decision pop-up) — never a visit to /approvals.
  React.useEffect(() => {
    if (role === "consultant" && pathname.startsWith("/countries")) {
      try {
        sessionStorage.setItem(CONSULTANT_PATH_KEY, pathname);
      } catch {
        /* storage unavailable — fall back to /countries on return */
      }
    }
  }, [role, pathname]);

  // Switching seat takes you to that seat's home: an approver lands on their
  // Pending Approvals queue; the consultant returns to exactly where they left.
  function switchSeat(seat: Role) {
    if (seat === role) return;
    setRole(seat);
    if (seat !== "consultant") {
      router.push("/approvals");
      return;
    }
    let back = "/countries";
    try {
      back = sessionStorage.getItem(CONSULTANT_PATH_KEY) || "/countries";
    } catch {
      /* ignore */
    }
    // On a step page, skip the re-intro so any decision pop-up shows at once.
    const isStep = /^\/countries\/[^/]+\/(returns|forms|rules|build|approval)$/.test(back);
    router.push(isStep ? `${back}?jump=1` : back);
  }
  // The badge is an approver's own queue — the screens their group must review.
  // A consultant doesn't review, so it stays clear for them.
  const pending = role === "consultant" ? 0 : pendingCountForGroup(requests, role);
  const SEATS: Role[] = ["consultant", "tax_expert", "developer"];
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
          <DropdownMenuContent align="start" side="top" className="w-[15rem]">
            <DropdownMenuLabel className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
              <Repeat className="size-3.5" /> Switch seat
            </DropdownMenuLabel>
            {SEATS.map((seat) => {
              const p = ROLE_PERSON[seat];
              const current = seat === role;
              return (
                <DropdownMenuItem
                  key={seat}
                  onSelect={() => switchSeat(seat)}
                  className="gap-2.5"
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-[11px] font-medium text-sidebar-primary-foreground">
                    {p.initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {p.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {ROLE_LABEL[seat]}
                    </span>
                  </span>
                  {current ? <Check className="size-4 text-primary" /> : null}
                </DropdownMenuItem>
              );
            })}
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
