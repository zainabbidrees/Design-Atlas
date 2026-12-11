"use client";

import * as React from "react";
import {
  Bell,
  Check,
  RotateCcw,
  Clock,
  MessageSquare,
  UserPlus,
  Sparkles,
  SlidersHorizontal,
  Globe,
  Database,
  Mail,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { type Role, useApprovals } from "@/lib/approvals";
import {
  useNotifications,
  approvalNotifications,
  BUCKET_ORDER,
  BUCKET_LABEL,
  type NotifIcon,
  type NotifTone,
  type ReadNotification,
} from "@/lib/notifications";
import { useMaintenance, maintenanceNotifications } from "@/app/maintenance/maint-store";
import { useComply, complyNotifications } from "@/app/query-builder/comply-store";

/* The notification bell + its pop-over feed. The bell sits in the sidebar header
   (beside the wordmark and the collapse toggle), not among the nav destinations,
   so it reads as an app-chrome control the way it does in real products. Every
   seat sees the same control with a feed scoped to that role (see
   `ROLE_NOTIFICATIONS`). The unread tally rides the bell as a badge; opening an
   item reads it, and because read-state is shared it stays read across pages. */

const ICON: Record<NotifIcon, typeof Bell> = {
  approved: Check,
  rejected: RotateCcw,
  pending: Clock,
  comment: MessageSquare,
  user: UserPlus,
  feature: Sparkles,
  system: SlidersHorizontal,
  country: Globe,
  data: Database,
  email: Mail,
};

const TONE: Record<NotifTone, string> = {
  settled: "bg-settled-quiet text-settled-foreground",
  risk: "bg-risk-quiet text-risk-foreground",
  attention: "bg-attention-quiet text-attention-foreground",
  neutral: "bg-muted text-muted-foreground",
  brand: "bg-brand-quiet text-primary",
};

export function NotificationsMenu({ role }: { role: Role }) {
  const maint = useMaintenance();
  const maintNotifs = React.useMemo(() => maintenanceNotifications(maint, role), [maint, role]);
  // The editor's "onboarding cleared approval" notices, read live off the approval
  // store, sit ahead of the maintenance events and the role fixtures.
  const { requests } = useApprovals();
  const apprNotifs = React.useMemo(() => approvalNotifications(requests, role), [requests, role]);
  // The comply pipeline's own events — a country sent to Comply (developer), its
  // queries approved (consultant) — sit alongside the approval and maintenance feeds.
  const comply = useComply();
  const complyNotifs = React.useMemo(() => complyNotifications(comply, role), [comply, role]);
  const extra = React.useMemo(
    () => [...complyNotifs, ...apprNotifs, ...maintNotifs],
    [complyNotifs, apprNotifs, maintNotifs],
  );
  const { items, unread, markRead, markAllRead } = useNotifications(role, extra);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ""}`}
          className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 [&_svg]:size-5"
        >
          <Bell />
          {unread > 0 ? (
            <span
              className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-attention px-1 text-[10px] font-semibold text-attention-foreground ring-2 ring-sidebar"
              data-numeric
            >
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>

      <PopoverContent
        side="right"
        align="start"
        sideOffset={10}
        className="w-[28rem] gap-0 p-0"
      >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
            <div className="flex items-center gap-2">
              <h3 className="text-[0.95rem] font-semibold text-foreground">Notifications</h3>
              {unread > 0 ? (
                <span
                  className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-attention-quiet px-1 text-[11px] font-medium text-attention-foreground"
                  data-numeric
                >
                  {unread}
                </span>
              ) : null}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={markAllRead}
              disabled={unread === 0}
            >
              Mark all read
            </Button>
          </div>

          <Tabs defaultValue="today" className="gap-0">
            <TabsList className="mx-4 mt-3.5 grid grid-cols-3">
              {BUCKET_ORDER.map((b) => (
                <TabsTrigger key={b} value={b} className="text-[0.8rem]">
                  {BUCKET_LABEL[b]}
                </TabsTrigger>
              ))}
            </TabsList>

            {BUCKET_ORDER.map((b) => {
              const list = items.filter((n) => n.bucket === b);
              return (
                <TabsContent key={b} value={b} className="m-0">
                  {list.length === 0 ? (
                    <p className="px-4 py-14 text-center text-sm text-muted-foreground">
                      Nothing {b === "today" ? "today" : "here"}.
                    </p>
                  ) : (
                    <ul className="max-h-[30rem] divide-y divide-border overflow-y-auto">
                      {list.map((n) => (
                        <NotificationRow key={n.id} n={n} onRead={() => markRead(n.id)} />
                      ))}
                    </ul>
                  )}
                </TabsContent>
              );
            })}
          </Tabs>
      </PopoverContent>
    </Popover>
  );
}

function NotificationRow({ n, onRead }: { n: ReadNotification; onRead: () => void }) {
  const Icon = ICON[n.icon];
  return (
    <li>
      <button
        type="button"
        onClick={onRead}
        className={`flex w-full items-start gap-3.5 px-4 py-4 text-left outline-none transition-colors hover:bg-muted focus-visible:bg-muted ${
          n.read ? "" : "bg-muted/50"
        }`}
      >
        <span
          className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-[1.15rem] ${TONE[n.tone]}`}
        >
          <Icon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-[0.95rem] font-medium text-foreground">{n.title}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{n.time}</span>
          </span>
          <span className="mt-1 block text-[0.825rem] leading-relaxed text-muted-foreground">
            {n.body}
          </span>
        </span>
        {!n.read ? (
          <span
            className="mt-1.5 size-2 shrink-0 rounded-full bg-attention"
            aria-label="Unread"
          />
        ) : null}
      </button>
    </li>
  );
}
