"use client";

import * as React from "react";
import { Plus, X, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Fin } from "@/components/brand/fin";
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
   selection, and a group isn't limited to the listed fields — "Add field" adds a
   custom one to that group (kept in session, removable). */

/** A stable per-field key for selection — the id when present, else group+name. */
const keyOf = (f: MandatoryField) => f.id || `${f.group}:${f.field}`;

/** A custom field added in-session carries a `custom:` id, so it can be told apart
    from the seeded ones (only custom fields can be removed). */
const isCustom = (f: MandatoryField) => f.id.startsWith("custom:");

export function MandatoryFieldsCard() {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  // Fields added by hand this session, on top of the seeded list.
  const [added, setAdded] = React.useState<MandatoryField[]>([]);
  // The "Add a field" dialog — the group it adds to, and the typed name.
  const [addGroup, setAddGroup] = React.useState<string | null>(null);
  const [addName, setAddName] = React.useState("");

  // The full field list = the seeded fields plus this session's additions.
  const fields = React.useMemo(() => [...MANDATORY_FIELDS, ...added], [added]);

  // One entry per return-type group, carrying its field list — the groups are the tabs.
  const allGroups = React.useMemo(
    () =>
      MANDATORY_GROUPS.map((group) => ({
        group,
        all: fields.filter((f) => f.group === group),
      })),
    [fields],
  );

  // Header roll-up across all groups.
  const totalActive = React.useMemo(() => fields.filter((f) => f.active).length, [fields]);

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

  // ── Add / remove a custom field ─────────────────────────────────────────────
  const openAdd = (group: string) => {
    setAddGroup(group);
    setAddName("");
  };
  // Live duplicate check against the group's existing fields (case-insensitive), so
  // the dialog can flag it as you type and block the Add.
  const addDuplicate =
    addGroup !== null &&
    addName.trim() !== "" &&
    fields.some(
      (f) => f.group === addGroup && f.field.trim().toLowerCase() === addName.trim().toLowerCase(),
    );
  const addError = addDuplicate
    ? "That field is already in this group."
    : null;
  const confirmAdd = () => {
    const name = addName.trim();
    if (addGroup === null || name === "" || addError) return;
    const f: MandatoryField = {
      id: `custom:${addGroup}:${name}:${Date.now()}`,
      field: name,
      group: addGroup,
      active: true,
    };
    setAdded((a) => [...a, f]);
    // A just-added field joins the current selection — it was added to be used.
    setSelected((s) => new Set(s).add(keyOf(f)));
    toast.success(`${name} added to ${addGroup}`, {
      description: "It joins this group's mandatory fields, unsaved until you save.",
      icon: <Fin state="done" size={18} decorative className="text-settled" />,
    });
    setAddGroup(null);
    setAddName("");
  };
  const removeAdded = (f: MandatoryField) => {
    setAdded((a) => a.filter((x) => keyOf(x) !== keyOf(f)));
    setSelected((s) => {
      const n = new Set(s);
      n.delete(keyOf(f));
      return n;
    });
    toast(`Removed ${f.field}`, {
      description: `It comes off ${f.group} when you save.`,
      icon: <Fin state="done" size={18} decorative className="text-settled" />,
    });
  };

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex flex-col gap-4 border-b border-border p-5">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-semibold text-foreground">Mandatory fields</h3>
            <span className="flex items-center gap-x-2 text-xs text-muted-foreground" data-numeric>
              <span>{fields.length} fields</span>
              <span aria-hidden className="text-border">·</span>
              <span>{MANDATORY_GROUPS.length} return groups</span>
              <span aria-hidden className="text-border">·</span>
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-settled" aria-hidden />
                {totalActive === fields.length ? "all active" : `${totalActive} active`}
              </span>
            </span>
          </div>
          <p className="max-w-[78ch] text-sm text-muted-foreground">
            The template fields every return must carry, grouped by return type. Set once per group,
            they apply across all return types — not just the one selected above. Need one that
            isn&rsquo;t listed? Add it to the group.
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
              {/* Select-all for this tab on the left; the group's status roll-up and
                  "Add field" on the right. */}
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
                <div className="flex items-center gap-3">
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
                  <Button size="sm" variant="outline" onClick={() => openAdd(group)}>
                    <Plus /> Add field
                  </Button>
                </div>
              </div>

              <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {all.map((f) => {
                  const k = keyOf(f);
                  const isSel = selected.has(k);
                  const custom = isCustom(f);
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
                        {custom && (
                          <Badge variant="secondary" className="shrink-0">
                            Added
                          </Badge>
                        )}
                        {!f.active && (
                          <Badge variant="neutral" className="shrink-0">
                            Inactive
                          </Badge>
                        )}
                        <span className="sr-only">{f.active ? "Active" : "Inactive"}</span>
                        {custom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              removeAdded(f);
                            }}
                            aria-label={`Remove ${f.field}`}
                            className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                          >
                            <X className="size-3.5" aria-hidden />
                          </button>
                        )}
                      </label>
                    </li>
                  );
                })}

                {/* The way to add a field that isn't listed — a dashed tile matching
                    the field chips, so a group is never limited to the seeded set. */}
                <li>
                  <button
                    type="button"
                    onClick={() => openAdd(group)}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground outline-none transition-colors hover:border-muted-foreground/50 hover:bg-muted/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <Plus className="size-4" aria-hidden /> Add field
                  </button>
                </li>
              </ul>
            </TabsContent>
          );
        })}
      </Tabs>

      {/* Add a mandatory field the list doesn't cover, to the chosen group. */}
      <Dialog open={addGroup !== null} onOpenChange={(o) => !o && setAddGroup(null)}>
        <DialogContent className="gap-5 p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add a mandatory field</DialogTitle>
            <DialogDescription>
              Adds a field to <span className="font-medium text-foreground">{addGroup}</span>. It
              applies to every return in that group.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Input
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") confirmAdd();
              }}
              placeholder="Field name, e.g. Reverse Charge Indicator"
              aria-label="New mandatory field name"
              aria-invalid={addError ? true : undefined}
              autoFocus
            />
            {addError && (
              <span className="flex items-center gap-1 text-[12px] text-risk-foreground">
                <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                {addError}
              </span>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button onClick={confirmAdd} disabled={addName.trim() === "" || !!addError}>
              <Plus /> Add field
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
