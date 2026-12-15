"use client";

import * as React from "react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  Search,
  Download,
  FileText,
  FileSpreadsheet,
} from "lucide-react";
import { toast } from "sonner";
import {
  MANDATORY_FIELDS,
  MANDATORY_GROUPS,
  type MandatoryField,
} from "@/lib/mandatory-fields";

/* Mandatory fields — a card of its own on Step 4, SEPARATE from the box-mapping
   card above it, and grouped by return-type GROUP (VAT Related Returns, Intrastat
   Dispatches, Intrastat Arrivals, One Stop Shop Returns). They're set once per
   group, not per the return type picked in the dropdown, so they don't belong
   inside the return-type-scoped box mapping. Fields can be ticked to act on a
   selection; Export is offered in both CSV and Excel (prototype: toasts only). */

type Format = "csv" | "excel";
const FORMAT_LABEL: Record<Format, string> = { csv: "CSV", excel: "Excel" };

/** A stable per-field key for selection — the id when present, else group+name. */
const keyOf = (f: MandatoryField) => f.id || `${f.group}:${f.field}`;

export function MandatoryFieldsCard() {
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  // One entry per return-type group, each carrying its full field list and the
  // subset matching the search. Groups are never dropped — they're the tabs, so
  // the tab strip stays stable while search only thins each tab's contents.
  const allGroups = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (f: MandatoryField) => q === "" || f.field.toLowerCase().includes(q);
    return MANDATORY_GROUPS.map((group) => {
      const all = MANDATORY_FIELDS.filter((f) => f.group === group);
      return { group, all, fields: all.filter(match) };
    });
  }, [query]);

  const matchCount = React.useMemo(
    () => allGroups.reduce((n, g) => n + g.fields.length, 0),
    [allGroups],
  );

  // Header roll-up across all groups (not the filtered view).
  const totalActive = React.useMemo(() => MANDATORY_FIELDS.filter((f) => f.active).length, []);
  const filtering = query.trim() !== "";

  // Selection — a set of field keys, accumulated across tabs.
  const toggleOne = (k: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  const setMany = (keys: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (on) next.add(k);
        else next.delete(k);
      }
      return next;
    });
  const clearSelection = () => setSelected(new Set());

  function exportAll(format: Format) {
    toast(`Exporting ${matchCount} mandatory fields as ${FORMAT_LABEL[format]}…`, {
      description: "Grouped by return type.",
    });
  }

  function exportSelected(format: Format) {
    toast(`Exporting ${selected.size} selected field${selected.size === 1 ? "" : "s"} as ${FORMAT_LABEL[format]}…`, {
      description: "Grouped by return type.",
    });
  }

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex flex-col gap-4 border-b border-border p-5">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-semibold text-foreground">Mandatory fields</h3>
            <span className="flex items-center gap-x-2 text-xs text-muted-foreground" data-numeric>
              <span>{MANDATORY_FIELDS.length} fields</span>
              <span aria-hidden className="text-border">·</span>
              <span>{MANDATORY_GROUPS.length} return groups</span>
              <span aria-hidden className="text-border">·</span>
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-settled" aria-hidden />
                {totalActive === MANDATORY_FIELDS.length ? "all active" : `${totalActive} active`}
              </span>
            </span>
          </div>
          <p className="max-w-[78ch] text-sm text-muted-foreground">
            The template fields every return must carry, grouped by return type. Set once per group,
            they apply across all return types — not just the one selected above.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search template fields…"
              className="pl-9"
              aria-label="Search mandatory fields"
            />
          </div>
          {/* Export — CSV or Excel */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Download /> Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Export as</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => exportAll("csv")}>
                <FileText /> CSV file
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => exportAll("excel")}>
                <FileSpreadsheet /> Excel file
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

      </div>

      {/* One tab per return-type group — switch tab to see that type's fields.
          The tab strip is always the full set of groups; search only thins each
          tab's contents (and dims a tab with no matches). */}
      <Tabs defaultValue={MANDATORY_GROUPS[0]} className="gap-4 p-5">
        {/* Selection bar — appears once any field is ticked, acting across all tabs. */}
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand bg-brand-quiet px-4 py-2.5 text-[13px] text-foreground">
            <span className="min-w-0 flex-1 font-medium">
              {selected.size} field{selected.size === 1 ? "" : "s"} selected
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm">
                  <Download /> Export selected
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Export as</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => exportSelected("csv")}>
                  <FileText /> CSV file
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => exportSelected("excel")}>
                  <FileSpreadsheet /> Excel file
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="sm" variant="ghost" onClick={clearSelection}>
              Clear
            </Button>
          </div>
        )}

        <TabsList
          variant="line"
          className="w-full justify-start gap-1 overflow-x-auto border-b border-border"
        >
          {allGroups.map(({ group, all, fields }) => {
            const dim = filtering && fields.length === 0;
            return (
              <TabsTrigger
                key={group}
                value={group}
                className={cn("flex-none gap-2", dim && "opacity-40")}
              >
                {group}
                <Badge variant="neutral" data-numeric>
                  {filtering ? fields.length : all.length}
                </Badge>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {allGroups.map(({ group, all, fields }) => {
          const activeN = all.filter((f) => f.active).length;
          const shownKeys = fields.map(keyOf);
          const allShownSelected = fields.length > 0 && shownKeys.every((k) => selected.has(k));
          const someShownSelected = shownKeys.some((k) => selected.has(k));
          return (
            <TabsContent key={group} value={group} className="flex flex-col gap-3">
              {/* Select-all for this tab on the left; the group's status roll-up and
                  (while searching) its match count on the right. */}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
                  <Checkbox
                    checked={allShownSelected ? true : someShownSelected ? "indeterminate" : false}
                    onCheckedChange={(v) => setMany(shownKeys, v === true)}
                    disabled={fields.length === 0}
                    aria-label={`Select all shown in ${group}`}
                  />
                  Select all
                </label>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {filtering && (
                    <span>
                      {fields.length} of {all.length} {fields.length === 1 ? "field" : "fields"} match
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        activeN === all.length ? "bg-settled" : "bg-muted-foreground",
                      )}
                      aria-hidden
                    />
                    {activeN === all.length ? "All active" : `${activeN} of ${all.length} active`}
                  </span>
                </span>
              </div>

              {fields.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12 text-center">
                  <Search className="size-5 text-muted-foreground" aria-hidden />
                  <p className="text-sm font-medium text-foreground">
                    No fields in this group match &ldquo;{query.trim()}&rdquo;.
                  </p>
                  <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                </div>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {fields.map((f) => {
                    const k = keyOf(f);
                    const isSel = selected.has(k);
                    return (
                      <li key={k}>
                        <label
                          className={cn(
                            "flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 transition-colors",
                            isSel
                              ? "border-brand bg-brand-quiet"
                              : "border-border bg-background hover:bg-muted/50",
                          )}
                        >
                          <Checkbox
                            checked={isSel}
                            onCheckedChange={() => toggleOne(k)}
                            aria-label={`Select ${f.field}`}
                          />
                          <span
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              f.active ? "bg-settled" : "bg-muted-foreground/50",
                            )}
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={f.field}>
                            {f.field}
                          </span>
                          {!f.active && (
                            <Badge variant="neutral" className="shrink-0">
                              Inactive
                            </Badge>
                          )}
                          <span className="sr-only">{f.active ? "Active" : "Inactive"}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
