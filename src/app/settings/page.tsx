"use client";

import { useEffect, useMemo, useState } from "react";
import { SettingsShell } from "@/components/settings-shell";
import { PageHeader } from "@/components/page-header";
import { Toaster } from "@/components/ui/sonner";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { Pager } from "@/components/pager";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Fin } from "@/components/brand/fin";
import { CircleAlert, ListPlus, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { MANDATORY_GROUPS } from "@/lib/mandatory-fields";
import { formatEopOffset } from "@/lib/eop";
import { Checkbox } from "@/components/ui/checkbox";
import {
  useCatalogues,
  addItem,
  editItem,
  deleteItem,
  nameTaken,
  usageCount,
  type CatalogueKey,
  type CatalogueItem,
} from "@/lib/fixed-fields-store";

/* Settings — the admin's add / edit / delete for the option
   sets the onboarding steps pick from: frequencies, return types, deadline models
   and subcategories. Each row's actions sit behind a three-dots menu (Edit,
   Delete). A prototype: changes live in this session and are not yet synced to
   Comply. */

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

const SECTIONS: {
  key: CatalogueKey;
  tab: string;
  singular: string;
  plural: string;
  placeholder: string;
  /** Rows belong to a return-type group (mandatory fields). */
  grouped?: boolean;
  /** Rows are an EOP rule (months + days), and the name is built from it. */
  rule?: boolean;
  /** One line on what the list is for — shown on the tab and in its dialogs. */
  purpose?: string;
}[] = [
  { key: "frequencies", tab: "Frequencies", singular: "frequency", plural: "frequencies", placeholder: "e.g. Monthly" },
  { key: "returnTypes", tab: "Return types", singular: "return type", plural: "return types", placeholder: "e.g. VAT Return" },
  { key: "deadlines", tab: "Deadline models", singular: "deadline model", plural: "deadline models", placeholder: "e.g. EOP + 10 Days", rule: true, purpose: "When the return must be filed." },
  { key: "paymentDeadlines", tab: "Payment deadlines", singular: "payment deadline", plural: "payment deadlines", placeholder: "Enter a name", rule: true, purpose: "When the VAT must be paid — only for returns paid before submission." },
  { key: "subcategories", tab: "Subcategories", singular: "subcategory", plural: "subcategories", placeholder: "e.g. Standard rate" },
  { key: "mandatoryFields", tab: "Mandatory fields", singular: "mandatory field", plural: "mandatory fields", placeholder: "e.g. Invoice number", grouped: true },
];

type Section = (typeof SECTIONS)[number];

/* ── Add / edit dialog ───────────────────────────────────────────────────────── */
function ItemDialog({
  section,
  list,
  target,
  open,
  onOpenChange,
}: {
  section: Section;
  list: CatalogueItem[];
  /** null → adding a new item; otherwise the item being renamed. */
  target: CatalogueItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [group, setGroup] = useState("");
  const [months, setMonths] = useState("");
  const [days, setDays] = useState("");
  const [before, setBefore] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setName(target?.name ?? "");
      setGroup(target?.group ?? "");
      setMonths(target?.months ? String(target.months) : "");
      setDays(target?.days ? String(target.days) : "");
      setBefore(target?.before ?? false);
      setSubmitted(false);
    }
  }, [open, target]);

  // A rule section builds its name from months + days. A legacy entry that isn't a
  // plain months/days offset (e.g. "EOP + 15 Working Days") keeps a text name.
  const ruleMode = Boolean(section.rule) && (!target || target.months !== undefined);
  const hasRule = months.trim() !== "" || days.trim() !== "";
  const trimmed = ruleMode
    ? hasRule
      ? formatEopOffset(Number(months || 0), Number(days || 0), before)
      : ""
    : name.trim();
  const g = section.grouped ? group : undefined;
  const used = target ? usageCount(section.key, target.name) : 0;
  const digits = (raw: string, max?: number) => {
    const d = raw.replace(/[^0-9]/g, "");
    return d === "" ? "" : String(max === undefined ? parseInt(d, 10) : Math.min(parseInt(d, 10), max));
  };
  const error =
    trimmed === ""
      ? submitted
        ? ruleMode
          ? "Enter a month or day count."
          : `Enter a ${section.singular} name.`
        : null
      : nameTaken(list, trimmed, target?.id, g)
        ? `A ${section.singular} named “${trimmed}” already exists${g ? " in this group" : ""}.`
        : null;
  const groupError = section.grouped && submitted && group === "" ? "Choose a group." : null;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (trimmed === "" || nameTaken(list, trimmed, target?.id, g)) return;
    if (section.grouped && group === "") return;
    const extra = ruleMode
      ? { months: Number(months || 0), days: Number(days || 0), before }
      : { group: g };
    if (target) {
      editItem(section.key, target.id, trimmed, extra);
      toast.success(ruleMode ? `Updated to “${trimmed}”.` : `Renamed to “${trimmed}”.`);
    } else {
      addItem(section.key, trimmed, extra);
      toast.success(`Added “${trimmed}”.`);
    }
    onOpenChange(false);
  }

  const title = target ? `Edit ${section.singular}` : `Add ${section.singular}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {section.purpose ? `${section.purpose} ` : ""}
              {target
                ? ruleMode
                  ? `Change the rule for this ${section.singular}.`
                  : `Rename this ${section.singular}.`
                : `Add a new ${section.singular} to the list.`}
            </DialogDescription>
          </DialogHeader>
          {ruleMode ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="fixed-field-months">Rule</Label>
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-sm text-muted-foreground">EOP {before ? "−" : "+"}</span>
                <Input
                  id="fixed-field-months"
                  autoFocus
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  value={months}
                  onChange={(e) => setMonths(digits(e.target.value))}
                  aria-label="Months"
                  aria-invalid={!!error}
                  className="flex-1"
                />
                <span className="shrink-0 text-sm text-muted-foreground">Months</span>
                <Input
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  value={days}
                  onChange={(e) => setDays(digits(e.target.value, 30))}
                  aria-label="Days"
                  aria-invalid={!!error}
                  className="flex-1"
                />
                <span className="shrink-0 text-sm text-muted-foreground">Days</span>
              </div>
              <label className="flex w-fit items-center gap-2 text-sm text-foreground">
                <Checkbox checked={before} onCheckedChange={(v) => setBefore(v === true)} />
                Falls before the end of the period
              </label>
              {trimmed ? (
                <p className="text-[13px] text-muted-foreground">
                  Name: <span className="font-medium text-foreground" data-numeric>{trimmed}</span>
                </p>
              ) : null}
            {error ? (
              <p
                id="fixed-field-error"
                role="alert"
                className="flex items-center gap-1.5 text-xs text-risk-foreground"
              >
                <CircleAlert className="size-3.5 shrink-0" />
                {error}
              </p>
            ) : null}
          </div>
          ) : (
          <div className="flex flex-col gap-2">
              <Label htmlFor="fixed-field-name">Name</Label>
              <Input
                id="fixed-field-name"
                autoFocus
                autoComplete="off"
                placeholder={section.placeholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={!!error}
                aria-describedby={error ? "fixed-field-error" : undefined}
              />
              {error ? (
                <p
                  id="fixed-field-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs text-risk-foreground"
                >
                  <CircleAlert className="size-3.5 shrink-0" />
                  {error}
                </p>
              ) : null}
            </div>
          )}
          {used > 0 ? (
            <p className="flex items-start gap-1.5 rounded-lg border border-attention-edge bg-attention-quiet px-3 py-2.5 text-xs text-attention-foreground">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>
                {used} {used === 1 ? "row uses" : "rows use"} this {section.singular}. Changing it
                changes the deadline on every one of them.
              </span>
            </p>
          ) : null}
          {section.grouped ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="fixed-field-group">Return-type group</Label>
              <Select value={group} onValueChange={setGroup}>
                <SelectTrigger id="fixed-field-group" className="w-full" aria-invalid={!!groupError}>
                  <SelectValue placeholder="Choose a group" />
                </SelectTrigger>
                <SelectContent>
                  {MANDATORY_GROUPS.map((g) => (
                    <SelectItem key={g} value={g}>
                      {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {groupError ? (
                <p role="alert" className="flex items-center gap-1.5 text-xs text-risk-foreground">
                  <CircleAlert className="size-3.5 shrink-0" />
                  {groupError}
                </p>
              ) : null}
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{target ? "Save changes" : `Add ${section.singular}`}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ── One catalogue: toolbar + table ──────────────────────────────────────────── */
function CataloguePanel({ section, items }: { section: Section; items: CatalogueItem[] }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CatalogueItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CatalogueItem | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;
  }, [items, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => setPage((p) => Math.min(p, pageCount)), [pageCount]);
  useEffect(() => setPage(1), [query]);
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);

  function openAdd() {
    setEditTarget(null);
    setDialogOpen(true);
  }
  function openEdit(item: CatalogueItem) {
    setEditTarget(item);
    setDialogOpen(true);
  }
  const deleteUsed = deleteTarget ? usageCount(section.key, deleteTarget.name) : 0;
  function confirmDelete() {
    if (!deleteTarget) return;
    deleteItem(section.key, deleteTarget.id);
    toast.success(`Deleted “${deleteTarget.name}”.`);
    setDeleteTarget(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {section.purpose ? (
        <p className="text-sm text-muted-foreground">{section.purpose}</p>
      ) : null}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${section.plural}`}
            aria-label={`Search ${section.plural}`}
            className="h-9 bg-card pl-8"
          />
        </div>
        <Button onClick={openAdd}>
          <Plus /> Add {section.singular}
        </Button>
      </div>

      {/* Table / empty states */}
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <ListPlus className="size-4 text-muted-foreground" />
          </span>
          <p className="text-sm font-medium text-foreground">No {section.plural} yet.</p>
          <Button size="sm" onClick={openAdd}>
            <Plus /> Add {section.singular}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Search className="size-4 text-muted-foreground" />
          </span>
          <p className="text-sm font-medium text-foreground">
            No {section.plural} match “{query.trim()}”.
          </p>
          <Button variant="outline" size="sm" className="mt-1" onClick={() => setQuery("")}>
            Clear search
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table className="[&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_td:first-child]:pl-6 [&_th:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th:last-child]:pr-6">
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                {section.grouped ? <TableHead>Return-type group</TableHead> : null}
                <TableHead className="w-16 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="text-sm font-medium text-foreground">{item.name}</TableCell>
                  {section.grouped ? (
                    <TableCell className="text-sm text-muted-foreground">{item.group}</TableCell>
                  ) : null}
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Actions for ${item.name}`}
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem onSelect={() => openEdit(item)}>
                          <Pencil /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => setDeleteTarget(item)}
                        >
                          <Trash2 /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {filtered.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-[13px] text-muted-foreground">
          <div className="flex items-center gap-4">
            <span data-numeric>
              {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of{" "}
              {filtered.length}
              {filtered.length !== items.length && ` (filtered from ${items.length})`}
            </span>
            <label className="flex items-center gap-2">
              <span>Rows per page</span>
              <NativeSelect
                size="sm"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Rows per page"
              >
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <NativeSelectOption key={n} value={n}>
                    {n}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
          </div>
          <Pager page={page} pageCount={pageCount} onPageChange={setPage} always />
        </div>
      ) : null}

      <ItemDialog
        section={section}
        list={items}
        target={editTarget}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />

      {/* Delete confirmation — blocked while rows still use the item */}
      <AlertDialog open={deleteTarget !== null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent className="gap-6 p-6 data-[size=default]:sm:max-w-xl">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <Fin state="needs-input" size={40} className="shrink-0 text-primary" decorative />
              <AlertDialogTitle className="text-xl">
                {deleteUsed > 0 ? `Can’t delete this ${section.singular}` : `Delete ${section.singular}?`}
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-[15px] leading-relaxed">
              {deleteUsed > 0
                ? `“${deleteTarget?.name}” is used by ${deleteUsed} ${deleteUsed === 1 ? "row" : "rows"}. Switch ${deleteUsed === 1 ? "it" : "them"} to another ${section.singular} first, then delete this one.`
                : `“${deleteTarget?.name}” will be removed from the list of ${section.plural}.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 p-6">
            {deleteUsed > 0 ? (
              <AlertDialogCancel>Close</AlertDialogCancel>
            ) : (
              <>
                <AlertDialogCancel>Keep {section.singular}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={confirmDelete}
                  className="bg-destructive text-white hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-border px-6 py-3.5 last:border-0">
          <Skeleton className="h-3.5 w-56" />
          <Skeleton className="ml-auto size-8 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const catalogues = useCatalogues();

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, []);

  return (
    <SettingsShell>
      <div className="flex flex-col gap-6">
        <PageHeader title="Settings" subtitle="Add, edit and delete the frequencies, return types, deadline models, payment deadlines, subcategories and mandatory fields used across ATLAS." />

        <Tabs defaultValue="frequencies" className="gap-5">
          <TabsList className="h-auto flex-wrap">
            {SECTIONS.map((s) => (
              <TabsTrigger key={s.key} value={s.key}>
                {s.tab}
                <span className="text-xs text-muted-foreground" data-numeric>
                  {catalogues[s.key].length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
          {SECTIONS.map((s) => (
            <TabsContent key={s.key} value={s.key}>
              {loading ? <PanelSkeleton /> : <CataloguePanel section={s} items={catalogues[s.key]} />}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    <Toaster />
    </SettingsShell>
  );
}
