"use client";

import * as React from "react";
import { ListFilter, Search } from "lucide-react";
import { cn } from "cn";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

/* ── Column filters ──────────────────────────────────────────────────────────────
   A header-level filter for a data table, the same shape as the Confidence filter:
   a column whose values fall into a short list gets a funnel in its header that
   opens a checklist of those values. The parent owns the selection and does the
   row filtering; this just renders the control and the facet it filters on.

   Only low-cardinality columns are worth a dropdown — an id or a description has a
   value per row, better reached through the search box — so `columnFacets` tallies
   each column's distinct values and `isFilterable` keeps the ones short enough. */

/** A column's distinct non-empty values, each with how many rows carry it. */
export type ColumnFacet = Map<string, number>;

/** How many distinct values a column may have and still earn a dropdown filter —
    past this it's free text, served better by the search box. */
export const FILTER_MAX_VALUES = 12;

/** The distinct non-empty values (with counts) of every column, over `rows`.
    Positional: facet `i` describes the cell at index `i` in each row. */
export function columnFacets(columnCount: number, rows: string[][]): ColumnFacet[] {
  const facets: ColumnFacet[] = Array.from({ length: columnCount }, () => new Map());
  for (const row of rows) {
    for (let i = 0; i < columnCount; i++) {
      const v = (row[i] ?? "").trim();
      if (v === "") continue;
      facets[i].set(v, (facets[i].get(v) ?? 0) + 1);
    }
  }
  return facets;
}

/** A column earns a filter when its values fall into a short, repeated list. */
export function isFilterable(facet: ColumnFacet): boolean {
  return facet.size >= 2 && facet.size <= FILTER_MAX_VALUES;
}

/** True when a row clears every column that has a value selected (AND across
    columns, OR within a column). An empty selection for a column passes. */
export function matchesColumnFilters(
  row: string[],
  filters: Record<number, Set<string>>,
): boolean {
  for (const key in filters) {
    const set = filters[key];
    if (!set || set.size === 0) continue;
    if (!set.has((row[Number(key)] ?? "").trim())) return false;
  }
  return true;
}

/** Reads a stored cell for a reader: 0/1 and true/false columns show as No/Yes,
    so a boolean filter (e.g. is_numeric) lists words, not digits. */
export function valueLabel(value: string): string {
  const v = value.trim().toLowerCase();
  if (v === "1" || v === "true") return "Yes";
  if (v === "0" || v === "false") return "No";
  return value;
}

/** True only when every distinct value is a genuine boolean (0/1/true/false).
    A column like return_box_value that also holds a "2" is a code, not a flag,
    so its "1" must stay "1" rather than being read as "Yes". */
export function isBooleanFacet(facet: ColumnFacet): boolean {
  if (facet.size === 0) return false;
  for (const v of facet.keys()) {
    const t = v.trim().toLowerCase();
    if (t !== "0" && t !== "1" && t !== "true" && t !== "false") return false;
  }
  return true;
}

export function ColumnFilterHeader({
  label,
  facet,
  active,
  onChange,
  align = "start",
  className,
}: {
  label: string;
  facet: ColumnFacet;
  active: Set<string>;
  onChange: (next: Set<string>) => void;
  align?: "start" | "center" | "end";
  className?: string;
}) {
  const on = active.size > 0;
  const [query, setQuery] = React.useState("");
  // Only a genuine boolean column reads 1/0 as Yes/No; a code column (e.g.
  // return_box_value, which also holds a "2") shows its raw digits.
  const boolean = isBooleanFacet(facet);
  const label2 = (v: string) => (boolean ? valueLabel(v) : v);
  const toggle = (value: string) => {
    const next = new Set(active);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    onChange(next);
  };
  // Most-used values first, then alphabetical, so the common ones lead.
  const allValues = [...facet.entries()].sort(
    (a, b) => b[1] - a[1] || label2(a[0]).localeCompare(label2(b[0])),
  );
  // A long list (e.g. calculation_order, position_nr) gets its own search so it
  // stays usable; short lists don't need one.
  const searchable = allValues.length > 8;
  const q = query.trim().toLowerCase();
  const values =
    searchable && q
      ? allValues.filter(([v]) => label2(v).toLowerCase().includes(q))
      : allValues;
  return (
    <DropdownMenu onOpenChange={(o) => !o && setQuery("")}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={on ? `Filter by ${label} (${active.size} shown)` : `Filter by ${label}`}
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
      <DropdownMenuContent align={align} className="max-h-80 w-56 overflow-y-auto">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Filter by {label}
        </DropdownMenuLabel>
        {searchable && (
          <div className="px-1 pb-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={`Search ${label}…`}
                className="h-8 w-full rounded-md border border-border bg-background pl-7 pr-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                aria-label={`Search ${label} values`}
              />
            </div>
          </div>
        )}
        {values.length === 0 && (
          <div className="px-2 py-1.5 text-xs text-muted-foreground">
            {allValues.length === 0 ? "No values to filter yet." : "No values match your search."}
          </div>
        )}
        {values.map(([value, count]) => (
          <DropdownMenuCheckboxItem
            key={value}
            checked={active.has(value)}
            onCheckedChange={() => toggle(value)}
            onSelect={(e) => e.preventDefault()}
          >
            <span className="truncate" title={label2(value)}>
              {label2(value)}
            </span>
            <span data-numeric className="ml-auto pl-2 text-xs text-muted-foreground">
              {count}
            </span>
          </DropdownMenuCheckboxItem>
        ))}
        {on && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onChange(new Set())}>Clear filter</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
