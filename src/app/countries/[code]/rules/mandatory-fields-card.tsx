"use client";

import * as React from "react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  MANDATORY_FIELDS,
  MANDATORY_GROUPS,
  type MandatoryField,
} from "@/lib/mandatory-fields";

/* Mandatory fields — a card of its own on Step 4, SEPARATE from the box-mapping
   card above it, and grouped by return-type GROUP (VAT Related Returns, Intrastat
   Dispatches, Intrastat Arrivals, One Stop Shop Returns). They're set once per
   group, not per the return type picked in the dropdown, so they don't belong
   inside the return-type-scoped box mapping. The list is fixed — fields can be
   ticked to act on a selection, but none can be added here. */

/** A stable per-field key for selection — the id when present, else group+name. */
const keyOf = (f: MandatoryField) => f.id || `${f.group}:${f.field}`;

export function MandatoryFieldsCard() {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  // One entry per return-type group, carrying its field list — the groups are the tabs.
  const allGroups = React.useMemo(
    () =>
      MANDATORY_GROUPS.map((group) => ({
        group,
        all: MANDATORY_FIELDS.filter((f) => f.group === group),
      })),
    [],
  );

  // Header roll-up across all groups.
  const totalActive = React.useMemo(
    () => MANDATORY_FIELDS.filter((f) => f.active).length,
    [],
  );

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
      </div>

      {/* One tab per return-type group — switch tab to see that type's fields. */}
      <Tabs defaultValue={MANDATORY_GROUPS[0]} className="gap-4 p-5">
        {/* Selection bar — appears once any field is ticked, acting across all tabs. */}
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand bg-brand-quiet px-4 py-2.5 text-[13px] text-foreground">
            <span className="min-w-0 flex-1 font-medium">
              {selected.size} field{selected.size === 1 ? "" : "s"} selected
            </span>
            <Button size="sm" variant="ghost" onClick={clearSelection}>
              Clear
            </Button>
          </div>
        )}

        <TabsList
          variant="line"
          className="w-full justify-start gap-1 overflow-x-auto border-b border-border"
        >
          {allGroups.map(({ group, all }) => (
            <TabsTrigger key={group} value={group} className="flex-none gap-2">
              {group}
              <Badge variant="neutral" data-numeric>
                {all.length}
              </Badge>
            </TabsTrigger>
          ))}
        </TabsList>

        {allGroups.map(({ group, all }) => {
          const activeN = all.filter((f) => f.active).length;
          const shownKeys = all.map(keyOf);
          const allShownSelected = all.length > 0 && shownKeys.every((k) => selected.has(k));
          const someShownSelected = shownKeys.some((k) => selected.has(k));
          return (
            <TabsContent key={group} value={group} className="flex flex-col gap-3">
              {/* Select-all for this tab on the left; the group's status roll-up on the right. */}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
                  <Checkbox
                    checked={allShownSelected ? true : someShownSelected ? "indeterminate" : false}
                    onCheckedChange={(v) => setMany(shownKeys, v === true)}
                    disabled={all.length === 0}
                    aria-label={`Select all in ${group}`}
                  />
                  Select all
                </label>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      activeN === all.length ? "bg-settled" : "bg-muted-foreground",
                    )}
                    aria-hidden
                  />
                  {activeN === all.length ? "All active" : `${activeN} of ${all.length} active`}
                </span>
              </div>

              <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {all.map((f) => {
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
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
