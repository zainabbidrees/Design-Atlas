"use client";

import * as React from "react";
import { CalendarDays, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import type { Role } from "@/lib/approvals";
import { saveSchedule } from "./maint-store";
import {
  SCHEDULE_TYPES,
  nextScheduledLabel,
  todayISODate,
  type MaintCountry,
  type ScheduleType,
  type Schedule,
} from "./maint-data";

/* R5 — the schedule settings dialog (⚙). Schedule type, and when the type isn't
   None, a start date (today or later) and start time, with a live preview of the
   next maintenance date and time. Save updates the table; Cancel discards. */

function parseISODate(iso?: string): Date | undefined {
  if (!iso) return undefined;
  const [y, m, d] = iso.split("-").map((n) => parseInt(n, 10));
  return new Date(y, m - 1, d);
}

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

export function ScheduleDialog({
  country,
  role,
  open,
  onOpenChange,
}: {
  country: MaintCountry;
  role: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [type, setType] = React.useState<ScheduleType>(country.schedule.type);
  const [startDate, setStartDate] = React.useState<string>(
    country.schedule.startDate ?? todayISODate(),
  );
  const [startTime, setStartTime] = React.useState<string>(country.schedule.startTime ?? "09:00");
  const [dateOpen, setDateOpen] = React.useState(false);

  // The parent mounts this dialog fresh for each country it opens (and unmounts
  // it on close), so the state initializers above always start from the saved
  // schedule — Cancel simply discards the local edits by unmounting.

  const showDateTime = type !== "none";
  const todayISO = todayISODate();
  const today = parseISODate(todayISO)!;

  // The schedule the form currently describes — drives the live preview.
  const draft: Schedule =
    type === "none" ? { type } : { type, startDate: startDate ?? todayISO, startTime };
  const preview = nextScheduledLabel(draft);

  function save() {
    onOpenChange(false);
    saveSchedule(country.code, draft, role);
    toast.success(
      type === "none"
        ? `${country.name} is now run by hand only.`
        : `${country.name}'s schedule updated — next run ${preview}.`,
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-6 p-7 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Maintenance schedule — {country.name}</DialogTitle>
          <DialogDescription>
            How often this country is re-checked against the internet. A manual run is always
            available and doesn&apos;t change the schedule.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="schedule-type">Schedule type</Label>
            <Select value={type} onValueChange={(v) => setType(v as ScheduleType)}>
              <SelectTrigger id="schedule-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SCHEDULE_TYPES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {showDateTime ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label>Start date</Label>
                <Popover open={dateOpen} onOpenChange={setDateOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start gap-2 font-normal">
                      <CalendarDays className="size-4 text-muted-foreground" />
                      {startDate
                        ? parseISODate(startDate)!.toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={parseISODate(startDate)}
                      onSelect={(d) => {
                        if (d) setStartDate(toISODate(d));
                        setDateOpen(false);
                      }}
                      // Today or later only (R5).
                      disabled={{ before: today }}
                      autoFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="schedule-time">Start time</Label>
                <Input
                  id="schedule-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          {/* Live preview of the next maintenance date and time (R5). */}
          <div className="flex items-start gap-2.5 rounded-lg border border-brand-edge bg-brand-quiet px-3.5 py-3 text-sm">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="flex flex-col">
              <span className="font-medium text-primary">Next maintenance</span>
              <span className="text-muted-foreground">
                {type === "none"
                  ? "No automatic runs — this country is maintained by hand."
                  : preview}
              </span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
