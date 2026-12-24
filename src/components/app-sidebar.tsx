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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
  Database,
  Wrench,
  ClipboardCheck,
  ScrollText,
  Users,
  ShieldCheck,
  MailPlus,
  SlidersHorizontal,
  Settings,
  ChevronRight,
  ChevronsUpDown,
  LogOut,
  Check,
  Repeat,
  CalendarClock,
  FileText,
  Timer,
  Tags,
  Percent,
} from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { NotificationsMenu } from "@/components/notifications-menu";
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

export type NavKey =
  | "countries"
  | "query-builder"
  | "maintenance"
  | "approvals"
  | "audit"
  | "settings"
  | "configuration";

// Where the consultant last was, so an approver round-trip returns them there.
const CONSULTANT_PATH_KEY = "atlas:consultant:lastPath";

const NAV: { key: NavKey; icon: typeof Globe; label: string; href: string }[] = [
  { key: "countries", icon: Globe, label: "Countries", href: "/countries" },
  { key: "query-builder", icon: Database, label: "Query Builder", href: "/query-builder" },
  { key: "maintenance", icon: Wrench, label: "Maintenance", href: "/maintenance" },
  { key: "approvals", icon: ClipboardCheck, label: "Approvals", href: "/approvals" },
  { key: "audit", icon: ScrollText, label: "Audit log", href: "/audit" },
];

// Configuration's nested sections (admin only) — the spine group's sub-items.
const CONFIG_ITEMS: { icon: typeof Globe; label: string; href: string }[] = [
  { icon: Users, label: "Users", href: "/configuration/users" },
  { icon: MailPlus, label: "Invitations", href: "/configuration/invitations" },
  { icon: ShieldCheck, label: "Permissions", href: "/configuration/acl" },
];

// Settings' nested lists (admin only) — the spine group's sub-items, one page each.
const SETTINGS_ITEMS: { icon: typeof Globe; label: string; href: string }[] = [
  { icon: CalendarClock, label: "Frequencies", href: "/settings/frequencies" },
  { icon: FileText, label: "Return types", href: "/settings/return-types" },
  { icon: Timer, label: "Deadline models", href: "/settings/deadline-models" },
  { icon: Tags, label: "Subcategories", href: "/settings/subcategories" },
  { icon: Percent, label: "Deductible rates", href: "/settings/deductible-rates" },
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
    if (seat === "admin") {
      router.push("/configuration/users");
      return;
    }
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
  const pending =
    role === "consultant" || role === "admin" ? 0 : pendingCountForGroup(requests, role);
  const SEATS: Role[] = ["consultant", "tax_expert", "developer", "admin"];
  // Audit log view is a Tax Expert / Administrator privilege (R1). Hide the
  // sidebar item for seats without it — a Tax Consultant or Developer shouldn't
  // see a screen they can't open. (The page itself also guards on this.)
  const canSeeAudit = role === "tax_expert" || role === "admin";
  // Maintenance View is held by every seat except Developers (R1). Hide the item
  // for a Developer — the page guards on this too.
  const canSeeMaintenance = role !== "developer";
  const navItems = NAV.filter(
    (item) =>
      (item.key !== "audit" || canSeeAudit) &&
      (item.key !== "maintenance" || canSeeMaintenance),
  );
  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader>
        <div className="flex items-center justify-between gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Wordmark className="text-xl text-foreground group-data-[collapsible=icon]:hidden" />
          <div className="flex items-center gap-0.5 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1">
            <NotificationsMenu role={role} />
            <SidebarTrigger className="text-muted-foreground [&_svg]:size-5!" />
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>General</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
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

              {/* Settings — admin only. Opens to the master lists an admin keeps
                  (frequencies, return types, …), one page each, the same way
                  Configuration opens to its sections. */}
              {role === "admin" ? (
                <Collapsible asChild defaultOpen={active === "settings"} className="group/settings">
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        tooltip="Settings"
                        isActive={active === "settings"}
                        className="h-10 gap-3 px-3 text-[0.925rem] [&>svg]:size-5 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground"
                      >
                        <Settings />
                        <span className="group-data-[collapsible=icon]:hidden">Settings</span>
                        <ChevronRight className="ml-auto size-4 text-muted-foreground transition-transform group-data-[state=open]/settings:rotate-90 group-data-[collapsible=icon]:hidden" />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="group-data-[collapsible=icon]:hidden">
                      <SidebarMenuSub className="mr-0 pr-0">
                        {SETTINGS_ITEMS.map((sub) => (
                          <SidebarMenuSubItem key={sub.href}>
                            <SidebarMenuSubButton
                              asChild
                              isActive={pathname === sub.href}
                              className="h-9 gap-2.5 [&>svg]:size-4 data-[active=true]:bg-brand-quiet data-[active=true]:font-medium data-[active=true]:text-primary"
                            >
                              <Link href={sub.href}>
                                <sub.icon />
                                <span>{sub.label}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              ) : null}

              {/* Configuration — admin only. A spine group that opens to its two
                  nested sections (Users, ACL); the active one carries the purple
                  wash, the parent only marks you're inside Configuration. */}
              {role === "admin" ? (
                <Collapsible asChild defaultOpen={active === "configuration"} className="group/config">
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        tooltip="Configuration"
                        isActive={active === "configuration"}
                        className="h-10 gap-3 px-3 text-[0.925rem] [&>svg]:size-5 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground"
                      >
                        <SlidersHorizontal />
                        <span className="group-data-[collapsible=icon]:hidden">Configuration</span>
                        <ChevronRight className="ml-auto size-4 text-muted-foreground transition-transform group-data-[state=open]/config:rotate-90 group-data-[collapsible=icon]:hidden" />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="group-data-[collapsible=icon]:hidden">
                      <SidebarMenuSub className="mr-0 pr-0">
                        {CONFIG_ITEMS.map((sub) => (
                          <SidebarMenuSubItem key={sub.href}>
                            <SidebarMenuSubButton
                              asChild
                              isActive={pathname === sub.href}
                              className="h-9 gap-2.5 [&>svg]:size-4 data-[active=true]:bg-brand-quiet data-[active=true]:font-medium data-[active=true]:text-primary"
                            >
                              <Link href={sub.href}>
                                <sub.icon />
                                <span>{sub.label}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              ) : null}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex min-h-12 w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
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
