"use client";

import * as React from "react";
import { ListFilter } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";

/* ── Confidence ────────────────────────────────────────────────────────────────
   One shared way to show how sure Fin is of a value it filled, used on every step
   where the agent fills data: Return Types, Form Annotations & Return Boxes, Tax
   Rules Generation and the Query Builder. Three levels sit on the product's own
   meaning layer — high = settled (green), medium = attention (amber), low = risk
   (red) — and never rest on colour alone: each carries its word and a dot, with
   the reason Fin gives on hover and to assistive tech.

   The level is always DERIVED from signals already in that step's data (a box's
   match state, a rule's target box, a query's shape), never an invented number —
   so it stays honest in a prototype with no model score behind it. */

export type Confidence = "high" | "medium" | "low";

/* High first, so a tally reads best → worst. */
export const CONFIDENCE_ORDER: Confidence[] = ["high", "medium", "low"];

const META: Record<
  Confidence,
  { label: string; variant: "settled" | "attention" | "risk"; dot: string }
> = {
  high: { label: "High", variant: "settled", dot: "bg-settled" },
  medium: { label: "Medium", variant: "attention", dot: "bg-attention" },
  low: { label: "Low", variant: "risk", dot: "bg-risk" },
};

export function confidenceLabel(level: Confidence): string {
  return META[level].label;
}

/* A value Fin filled, with how sure it is and why. `null` means Fin did not fill
   this one (added by hand), so no score is shown. */
export type Scored = { level: Confidence; reason: string } | null;

/* The badge: a dot + the level, tinted on the meaning layer. When `reason` is
   given it sits behind a tooltip (hover / focus), so the score always carries its
   "why", never a bare colour. `showLabel={false}` drops the word for tight rows,
   keeping the dot and an accessible name. Pass `onClick` to make the pill a button
   that opens the full scoring detail — the tooltip still shows the short "why" on
   hover. */
export function ConfidenceBadge({
  level,
  reason,
  showLabel = true,
  className,
  onClick,
}: {
  level: Confidence;
  reason?: string;
  showLabel?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  const m = META[level];
  const badge = (
    <Badge
      variant={m.variant}
      className={cn("gap-1.5", className)}
      aria-label={`${m.label} confidence${reason ? ` — ${reason}` : ""}`}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", m.dot)} aria-hidden />
      {showLabel && m.label}
    </Badge>
  );

  // The focusable wrapper: a button when clickable (opens scoring detail), else a
  // plain focusable span that exists only to anchor the tooltip.
  const wrapClass = cn(
    "inline-flex rounded-4xl outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
    onClick && "cursor-pointer transition-opacity hover:opacity-80",
  );
  const trigger = onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${m.label} confidence — see how I scored this`}
      className={wrapClass}
    >
      {badge}
    </button>
  ) : (
    <span tabIndex={0} className={wrapClass}>
      {badge}
    </span>
  );

  if (!reason) return onClick ? trigger : badge;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{trigger}</TooltipTrigger>
        <TooltipContent className="max-w-xs text-left leading-relaxed">
          <span className="font-semibold">{m.label} confidence</span> — {reason}
          {onClick && (
            <span className="mt-1 block text-muted-foreground">Click for the full breakdown.</span>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export type ConfidenceCounts = Record<Confidence, number>;

/* Tally a set of levels into {high, medium, low}, skipping the ones Fin didn't
   fill. */
export function tallyConfidence(levels: Scored[]): ConfidenceCounts {
  const c: ConfidenceCounts = { high: 0, medium: 0, low: 0 };
  for (const s of levels) if (s) c[s.level]++;
  return c;
}

/* A compact tally across the values on a step — "18 high · 4 medium · 1 low" —
   for Fin's result line and step headers. Zero-count levels drop out so the line
   stays short; dots keep it readable without colour. */
export function ConfidenceSummary({
  counts,
  className,
}: {
  counts: ConfidenceCounts;
  className?: string;
}) {
  const shown = CONFIDENCE_ORDER.filter((l) => counts[l] > 0);
  if (shown.length === 0) return null;
  return (
    <span
      className={cn("inline-flex flex-wrap items-center gap-2", className)}
      aria-label={`Fin's confidence: ${shown
        .map((l) => `${counts[l]} ${META[l].label.toLowerCase()}`)
        .join(", ")}`}
    >
      {shown.map((l) => (
        <Badge key={l} variant={META[l].variant} className="gap-1.5" aria-hidden>
          <span className={cn("size-1.5 shrink-0 rounded-full", META[l].dot)} aria-hidden />
          <span data-numeric className="font-semibold">
            {counts[l]}
          </span>
          {META[l].label.toLowerCase()}
        </Badge>
      ))}
    </span>
  );
}

/* Does a scored value pass the active confidence filter? An empty set means no
   filter is on, so everything shows. When a filter IS on, a value Fin didn't fill
   (null — added by hand, no score) matches no level and drops out. */
export function matchesConfidence(scored: Scored, active: Set<Confidence>): boolean {
  if (active.size === 0) return true;
  return scored !== null && active.has(scored.level);
}

/* A column header that doubles as a confidence filter: the header word plus a
   funnel the user clicks to narrow the table to High / Medium / Low. Multi-select
   (pick any combination), each option shows its count, and levels Fin filled none
   of are disabled. The funnel turns primary and shows how many levels are picked
   while a filter is on. Drop it into any "Confidence" header cell in place of the
   plain text. */
export function ConfidenceFilterHeader({
  label = "Confidence",
  active,
  onChange,
  counts,
  align = "start",
  className,
}: {
  label?: string;
  active: Set<Confidence>;
  onChange: (next: Set<Confidence>) => void;
  counts: ConfidenceCounts;
  align?: "start" | "center" | "end";
  className?: string;
}) {
  const toggle = (level: Confidence) => {
    const next = new Set(active);
    if (next.has(level)) next.delete(level);
    else next.add(level);
    onChange(next);
  };
  const on = active.size > 0;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={
            on
              ? `Filter by confidence (${active.size} of 3 shown)`
              : "Filter by confidence"
          }
          className={cn(
            "inline-flex items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            on ? "text-primary" : "hover:text-foreground",
            className,
          )}
        >
          {label}
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-sm px-1 py-0.5",
              on && "bg-primary/10",
            )}
          >
            <ListFilter className="size-3.5" aria-hidden />
            {on && (
              <span data-numeric className="text-[10px] font-semibold leading-none">
                {active.size}
              </span>
            )}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-48">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Filter by confidence
        </DropdownMenuLabel>
        {CONFIDENCE_ORDER.map((level) => (
          <DropdownMenuCheckboxItem
            key={level}
            checked={active.has(level)}
            disabled={counts[level] === 0}
            onCheckedChange={() => toggle(level)}
            onSelect={(e) => e.preventDefault()}
          >
            <span className={cn("size-1.5 shrink-0 rounded-full", META[level].dot)} aria-hidden />
            <span>{META[level].label}</span>
            <span data-numeric className="ml-auto text-xs text-muted-foreground">
              {counts[level]}
            </span>
          </DropdownMenuCheckboxItem>
        ))}
        {on && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onChange(new Set())}>
              Clear filter
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
