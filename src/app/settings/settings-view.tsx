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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Pager } from "@/components/pager";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { CircleAlert, ListPlus, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { COUNTRY_OPTIONS } from "@/lib/countries-master";
import { SearchableSelect } from "@/components/searchable-select";
import { MANDATORY_GROUPS } from "@/lib/mandatory-fields";
import { formatEopOffset } from "@/lib/eop";
import { Switch } from "@/components/ui/switch";

import {
  useCatalogues,
  addItem,
  editItem,
  setActive,
  isDuplicate,
  usageCount,
  type CatalogueKey,
  type CatalogueItem,
  type Fields,
} from "@/lib/fixed-fields-store";

/* Settings — the admin's add / switch on-and-off for the master lists the
   onboarding steps pick from. Each list's columns follow its Compliance database
   table (see src/lib/fixed-fields-store.ts). A prototype: changes live in this
   session and are not yet synced to Comply. */

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

/* The per-row Edit action is off for now — the code stays, flip this to bring the
   Actions column back. */
const SHOW_ROW_EDIT = false;

type FieldDef = {
  key: string;
  label: string;
  kind: "text" | "number" | "decimal" | "date" | "select" | "switch";
  required?: boolean;
  options?: { value: string; label: string }[];
  /** A select whose stored value is a number (an id). */
  numeric?: boolean;
  /** Largest value a number / decimal field accepts. */
  max?: number;
  placeholder?: string;
  /** Appended to the value in the table, e.g. "%". */
  suffix?: string;
  /** Sits half-width beside the next field in the dialog. */
  half?: boolean;
};

type Section = {
  key: CatalogueKey;
  tab: string;
  singular: string;
  plural: string;
  fields: FieldDef[];
  /** What makes two items "the same thing" — worded for the duplicate message. */
  sameAs: string;
  /** One line on what the list is for — shown on the tab and in its dialogs. */
  purpose?: string;
  /** Builds the name from the other fields while the admin hasn't typed their own. */
  suggestName?: (v: Values) => string;
};

type Values = Record<string, string | boolean>;

const SECTIONS: Section[] = [
  {
    key: "frequencies",
    tab: "Frequencies",
    singular: "frequency",
    plural: "frequencies",
    sameAs: "name",
    fields: [{ key: "name", label: "Name", kind: "text", required: true, placeholder: "e.g. Monthly" }],
  },
  {
    key: "returnTypes",
    tab: "Return types",
    singular: "return type",
    plural: "return types",
    sameAs: "name",
    fields: [
      { key: "name", label: "Name", kind: "text", required: true, placeholder: "e.g. VAT Return" },
      {
        key: "type",
        label: "Type",
        kind: "select",
        required: true,
        options: [
          { value: "vat", label: "VAT" },
          { value: "statistical", label: "Statistical" },
        ],
      },
      /* The ids that occur in the Compliance data; the database has no table naming them. */
      {
        key: "groupId",
        label: "Return-type group ID",
        kind: "select",
        numeric: true,
        options: [1, 3, 4, 5].map((g) => ({ value: String(g), label: String(g) })),
      },
    ],
  },
  {
    key: "deadlines",
    tab: "Deadline models",
    singular: "deadline model",
    plural: "deadline models",
    sameAs: "name",
    purpose: "When a return must be filed or its VAT paid. Both the filing and payment deadlines in Step 2 pick from this list.",
    fields: [
      { key: "name", label: "Name", kind: "text", required: true, placeholder: "e.g. EOP + 10 Days" },
      { key: "months", label: "End of period + months", kind: "number", required: true, max: 255, half: true },
      { key: "days", label: "End of period + days", kind: "number", required: true, max: 255, half: true },
      { key: "position", label: "Position", kind: "number" },
    ],
    suggestName: (v) =>
      String(v.months).trim() === "" && String(v.days).trim() === ""
        ? ""
        : formatEopOffset(Number(v.months || 0), Number(v.days || 0)),
  },
  {
    key: "subcategories",
    tab: "Subcategories",
    singular: "subcategory",
    plural: "subcategories",
    sameAs: "code",
    fields: [
      { key: "code", label: "Code", kind: "text", required: true, placeholder: "e.g. CNS" },
      { key: "description", label: "Description", kind: "text", required: true },
      { key: "detailed", label: "Detailed description", kind: "text", required: true },
      { key: "countryId", label: "Country", kind: "select", numeric: true, options: COUNTRY_OPTIONS },
    ],
  },
  {
    key: "mandatoryFields",
    tab: "Mandatory fields",
    singular: "mandatory field",
    plural: "mandatory fields",
    sameAs: "name in this group",
    fields: [
      { key: "name", label: "Field", kind: "text", required: true, placeholder: "e.g. Invoice number" },
      {
        key: "group",
        label: "Return-type group",
        kind: "select",
        required: true,
        options: MANDATORY_GROUPS.map((g) => ({ value: g, label: g })),
      },
    ],
  },
  {
    key: "deductibleRates",
    tab: "Deductible rates",
    singular: "deductible rate",
    plural: "deductible rates",
    sameAs: "country, rate and dates",
    fields: [
      { key: "countryId", label: "Country", kind: "select", numeric: true, options: COUNTRY_OPTIONS, required: true, half: true },
      { key: "rate", label: "Deductible rate", kind: "decimal", required: true, max: 100, suffix: "%", half: true },
      { key: "isDefault", label: "Default rate", kind: "switch" },
    ],
  },
];

/* ── Value helpers ───────────────────────────────────────────────────────────── */
const lower = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);
const digits = (raw: string, max?: number) => {
  const d = raw.replace(/[^0-9]/g, "");
  return d === "" ? "" : String(max === undefined ? parseInt(d, 10) : Math.min(parseInt(d, 10), max));
};
const decimal = (raw: string, max?: number) => {
  const m = raw.replace(/[^0-9.]/g, "").match(/^\d*(?:\.\d{0,2})?/);
  const v = m ? m[0] : "";
  return max !== undefined && v !== "" && Number(v) > max ? String(max) : v;
};

function initialValues(section: Section, target: CatalogueItem | null, list: CatalogueItem[]): Values {
  const out: Values = {};
  for (const f of section.fields) {
    const v = target?.[f.key];
    out[f.key] = f.kind === "switch" ? v === true : v === null || v === undefined ? "" : String(v);
  }
  if (!target && section.key === "deadlines") {
    out.months = "0";
    out.days = "0";
    out.position = String(list.reduce((m, i) => Math.max(m, Number(i.position) || 0), 0) + 1);
  }
  return out;
}

/* Turn what was typed into the fields the store keeps. */
function toFields(section: Section, v: Values): Fields {
  const out: Fields = {};
  for (const f of section.fields) {
    const raw = v[f.key];
    if (f.kind === "switch") out[f.key] = raw === true;
    else if (f.kind === "number" || f.kind === "decimal") out[f.key] = String(raw).trim() === "" ? null : Number(raw);
    else if (f.kind === "date") out[f.key] = String(raw) === "" ? null : String(raw);
    else if (f.kind === "select" && f.numeric) out[f.key] = String(raw) === "" ? null : Number(raw);
    else out[f.key] = String(raw).trim() === "" && !f.required ? null : String(raw).trim();
  }
  return out;
}

function show(f: FieldDef, item: CatalogueItem): string {
  const v = item[f.key];
  if (v === null || v === undefined || v === "") return "—";
  if (f.kind === "select") return f.options?.find((o) => o.value === String(v))?.label ?? String(v);
  if (f.kind === "switch") return v ? "Yes" : "No";
  return f.suffix ? `${v}${f.suffix}` : String(v);
}

/* ── Add / edit dialog ───────────────────────────────────────────────────────── */
function FieldControl({
  def,
  value,
  invalid,
  onChange,
}: {
  def: FieldDef;
  value: string | boolean;
  invalid: boolean;
  onChange: (v: string | boolean) => void;
}) {
  const id = `fixed-field-${def.key}`;
  if (def.kind === "switch") {
    return (
      <label htmlFor={id} className="flex w-fit items-center gap-2 text-sm text-foreground">
        <Switch id={id} checked={value === true} onCheckedChange={onChange} />
        {def.label}
      </label>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {def.label}
        {def.required ? (
          <span className="ml-1 align-middle text-lg leading-none text-attention-foreground" aria-hidden>
            *
          </span>
        ) : null}
      </Label>
      {def.kind === "select" && (def.options?.length ?? 0) > 20 ? (
        <SearchableSelect
          id={id}
          value={String(value)}
          onValueChange={onChange}
          options={def.options ?? []}
          placeholder={`Choose ${lower(def.label)}`}
          searchPlaceholder={`Search ${def.label.toLowerCase()}…`}
          emptyText={`No ${def.label.toLowerCase()} found.`}
        />
      ) : def.kind === "select" ? (
        <Select value={String(value)} onValueChange={onChange}>
          <SelectTrigger id={id} className="w-full" aria-invalid={invalid}>
            <SelectValue placeholder={`Choose ${lower(def.label)}`} />
          </SelectTrigger>
          <SelectContent>
            {def.options?.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <Input
          id={id}
          type={def.kind === "date" ? "date" : "text"}
          inputMode={def.kind === "number" ? "numeric" : def.kind === "decimal" ? "decimal" : undefined}
          autoComplete="off"
          placeholder={def.placeholder}
          value={String(value)}
          onChange={(e) =>
            onChange(
              def.kind === "number"
                ? digits(e.target.value, def.max)
                : def.kind === "decimal"
                  ? decimal(e.target.value, def.max)
                  : e.target.value,
            )
          }
          aria-invalid={invalid}
        />
      )}
    </div>
  );
}

function ItemDialog({
  section,
  list,
  target,
  open,
  onOpenChange,
}: {
  section: Section;
  list: CatalogueItem[];
  /** null → adding a new item; otherwise the item being edited. */
  target: CatalogueItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [vals, setVals] = useState<Values>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setVals(initialValues(section, target, list));
      setSubmitted(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, target, section]);

  function setField(key: string, value: string | boolean) {
    setVals((prev) => {
      const next = { ...prev, [key]: value };
      if (section.suggestName && (key === "months" || key === "days")) {
        const before = section.suggestName(prev);
        if (String(prev.name ?? "").trim() === "" || prev.name === before) next.name = section.suggestName(next);
      }
      return next;
    });
  }

  const used = target ? usageCount(section.key, target.name) : 0;
  const fields = toFields(section, vals);

  const errors: Record<string, string> = {};
  for (const f of section.fields) {
    const raw = vals[f.key];
    if (f.required && f.kind !== "switch" && String(raw ?? "").trim() === "") {
      errors[f.key] = f.kind === "select" ? `Choose a ${lower(f.label)}.` : `Enter ${lower(f.label)}.`;
    }
  }
  if (!errors.startDate && !errors.endDate && fields.startDate && fields.endDate && fields.endDate < fields.startDate) {
    errors.endDate = "The end date can’t be before the start date.";
  }
  const dupe =
    Object.keys(errors).length === 0 && isDuplicate(section.key, list, fields, target?.id)
      ? `A ${section.singular} with this ${section.sameAs} already exists.`
      : null;
  const shown = (key: string) => (submitted ? errors[key] : undefined);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0 || dupe) return;
    const ok = target ? editItem(section.key, target.id, fields) : addItem(section.key, fields);
    if (!ok) return;
    const label = String(fields.name ?? fields.code ?? section.singular);
    toast.success(target ? `Updated “${label}”.` : `Added “${label}”.`);
    onOpenChange(false);
  }

  // Half-width fields pair up with the next one.
  const rows: FieldDef[][] = [];
  for (let i = 0; i < section.fields.length; i++) {
    const f = section.fields[i];
    const nxt = section.fields[i + 1];
    if (f.half && nxt?.half) {
      rows.push([f, nxt]);
      i++;
    } else rows.push([f]);
  }

  const renderField = (f: FieldDef) => (
    <div key={f.key} className="flex flex-col gap-2">
      <FieldControl
        def={f}
        value={vals[f.key] ?? (f.kind === "switch" ? false : "")}
        invalid={!!shown(f.key) || (!!dupe && submitted)}
        onChange={(v) => setField(f.key, v)}
      />
      {shown(f.key) ? (
        <p role="alert" className="flex items-center gap-1.5 text-xs text-risk-foreground">
          <CircleAlert className="size-3.5 shrink-0" />
          {shown(f.key)}
        </p>
      ) : null}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{target ? `Edit ${section.singular}` : `Add ${section.singular}`}</DialogTitle>
            <DialogDescription>
              {section.purpose ? `${section.purpose} ` : ""}
              {target ? `Change this ${section.singular}.` : `Add a new ${section.singular} to the list.`}
            </DialogDescription>
          </DialogHeader>

          {rows.map((row) =>
            row.length === 2 ? (
              <div key={row[0].key} className="grid grid-cols-2 gap-3">
                {row.map(renderField)}
              </div>
            ) : (
              renderField(row[0])
            ),
          )}

          {submitted && dupe ? (
            <p role="alert" className="flex items-center gap-1.5 text-xs text-risk-foreground">
              <CircleAlert className="size-3.5 shrink-0" />
              {dupe}
            </p>
          ) : null}

          {used > 0 ? (
            <p className="flex items-start gap-1.5 rounded-lg border border-attention-edge bg-attention-quiet px-3 py-2.5 text-xs text-attention-foreground">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>
                {used} {used === 1 ? "row uses" : "rows use"} this {section.singular}. Changing it
                changes the deadline on every one of them.
              </span>
            </p>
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    /* Deductible rates sit together per country (low rate first), so the country
       name can be shown once above its rates. */
    const base =
      section.key === "deductibleRates"
        ? [...items].sort(
            (a, b) =>
              a.name.split(" · ")[0].localeCompare(b.name.split(" · ")[0]) ||
              Number(a.rate) - Number(b.rate),
          )
        : items;
    if (!q) return base;
    return base.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        section.fields.some((f) => show(f, i).toLowerCase().includes(q)),
    );
  }, [items, query, section]);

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
                {section.fields.map((f) => (
                  <TableHead key={f.key}>{f.label}</TableHead>
                ))}
                <TableHead className="w-28">Status</TableHead>
                {SHOW_ROW_EDIT ? <TableHead className="w-20 text-right">Actions</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((item, n) => {
                const inactive = item.active === false;
                /* Same country as the row above: its name is shown only once, and the
                   row above gets no divider so the rates read as one group. */
                const repeat =
                  section.key === "deductibleRates" && n > 0 && visible[n - 1].countryId === item.countryId;
                const joinsNext =
                  section.key === "deductibleRates" &&
                  n < visible.length - 1 &&
                  visible[n + 1].countryId === item.countryId;
                return (
                  <TableRow key={item.id} className={joinsNext ? "border-b-0" : undefined}>
                    {section.fields.map((f, i) => (
                      <TableCell
                        key={f.key}
                        className={`text-sm ${i === 0 ? "font-medium" : ""} ${inactive ? "text-muted-foreground" : i === 0 ? "text-foreground" : "text-muted-foreground"}`}
                      >
                        {repeat && i === 0 ? <span className="sr-only">{show(f, item)}</span> : show(f, item)}
                      </TableCell>
                    ))}
                    <TableCell>
                      <label className="flex w-fit items-center gap-2 text-sm text-muted-foreground">
                        <Switch
                          checked={!inactive}
                          onCheckedChange={(v) => {
                            setActive(section.key, item.id, v);
                            toast.success(`“${item.name}” is now ${v ? "active" : "inactive"}.`);
                          }}
                          aria-label={`${item.name} is ${inactive ? "inactive" : "active"}`}
                        />
                        {inactive ? "Inactive" : "Active"}
                      </label>
                    </TableCell>
                    {SHOW_ROW_EDIT ? (
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Edit"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => openEdit(item)}
                        >
                          <Pencil />
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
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

/* The URL slug of each list — one page per list, reached from the Settings group
   in the sidebar. Mandatory fields has no page for now (its code stays above). */
export const SETTINGS_PAGES: { slug: string; key: CatalogueKey }[] = [
  { slug: "frequencies", key: "frequencies" },
  { slug: "return-types", key: "returnTypes" },
  { slug: "deadline-models", key: "deadlines" },
  { slug: "subcategories", key: "subcategories" },
  { slug: "deductible-rates", key: "deductibleRates" },
];

export function SettingsListPage({ listKey }: { listKey: CatalogueKey }) {
  const [loading, setLoading] = useState(true);
  const catalogues = useCatalogues();
  const section = SECTIONS.find((s) => s.key === listKey)!;

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, []);

  return (
    <SettingsShell>
      <div className="flex flex-col gap-6">
        <PageHeader
          title={section.tab}
          subtitle={`Add and switch on or off the ${section.plural} used across ATLAS.`}
        />
        {loading ? (
          <PanelSkeleton />
        ) : (
          <CataloguePanel section={section} items={catalogues[section.key]} />
        )}
      </div>
      <Toaster />
    </SettingsShell>
  );
}
