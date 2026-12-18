"use client";

import * as React from "react";
import { AlertTriangle, CalendarDays, Check, Copy, FileText, Pencil, Trash2, X } from "lucide-react";
import { cn } from "cn";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  ConfidenceBadge,
  ConfidenceFilterHeader,
  type Scored,
  type Confidence,
  type ConfidenceCounts,
} from "@/components/confidence";
import { ColumnFilterHeader, type ColumnFacet } from "@/components/column-filter";

/* The percentage column shows a rate as "27%". A bare number gains the symbol;
   a value that already carries it, a blank, or a sentinel like "NUL" / "N/A"
   (either case) is left exactly as the sheet holds it — so nothing reads "NUL%". */
const PERCENT_COL = /percentage/i;

function fmtPercent(v: string): string {
  const t = v.trim();
  if (!t) return "";
  if (t.includes("%")) return t;
  if (/^-?\d+([.,]\d+)?$/.test(t)) return `${t}%`;
  return t;
}

/* A date column takes a date picker when its row is open, not a free-text field.
   The sheet's own date columns are named "… date"; a column the expert adds as a
   date carries the "Date" type label. Its value is kept as yyyy-mm-dd, or the
   sheet's own "NUL" sentinel (a start before 2015, or an end not yet determined),
   or blank — none of which a plain <input type=date> can hold, hence this. */
const DATE_COL = /date/i;

function parseCellDate(v: string): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim());
  if (!m) return undefined;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function toCellDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/* Anything that isn't a real date — the sheet's "NUL" / "N/A" sentinels, or a
   blank — means "not set", and the whole sheet shows that one way: an em dash. */
const NOT_SET = /^(nul|null|n\/?a)$/i;

/* A stored date shown the way the rest of the product shows dates ("15 Jan 2026");
   a not-set value is shown as "—", never the raw "NUL". */
function fmtCellDate(v: string): string {
  const d = parseCellDate(v);
  if (d) return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const t = v.trim();
  return !t || NOT_SET.test(t) ? "—" : t;
}

/* The date cell's editor: a calendar for a real date, plus NUL (not set) and
   Clear — so the sheet's own sentinels stay reachable. It is always clickable,
   so a date can be set straight from the table, not only with the row's pen
   open; `editing` just switches it from a plain cell to a bordered field. */
export function DateCellEditor({
  value,
  label,
  editing,
  onChange,
  compact = false,
}: {
  value: string;
  label: string;
  editing: boolean;
  onChange: (value: string) => void;
  /* In a table cell the editing field takes a fixed min-width so columns stay
     aligned; inline (e.g. the set-level validity strip) that min-width just makes
     an empty "—" field look like a big empty box, so `compact` drops it and the
     field sizes to its content. */
  compact?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const date = parseCellDate(value);
  const display = fmtCellDate(value); // a real date, or "—" when not set
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          data-numeric=""
          className={cn(
            "group inline-flex h-8 items-center gap-2 rounded-md px-2 text-left text-[13px] focus:outline-none",
            // The negative margin offsets the table cell's own padding; inline
            // (compact) it would pull the two fields on top of each other.
            !compact && "-mx-2",
            editing
              ? cn(
                  "border border-brand-edge bg-card focus:border-brand",
                  !compact && "min-w-[9.5rem]",
                )
              : "border border-transparent hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50",
            date ? "text-foreground" : "text-muted-foreground/70",
          )}
        >
          <CalendarDays
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground",
              !editing && "opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
            )}
            aria-hidden
          />
          <span className="truncate">{display}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={(d) => {
            if (d) {
              onChange(toCellDate(d));
              setOpen(false);
            }
          }}
          autoFocus
        />
        <div className="flex items-center justify-end border-t border-border p-2">
          {/* One way to say "no date": not set, shown as "—". */}
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
            className="rounded px-2 py-1 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Not set (—)
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** The sheet's column letters, so a cell can be traced back to the workbook. */
export function columnLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/* Box references and rate codes keep tabular figures so they sit in step. */
/* Right-aligned, digits-only columns. A return-box column is NOT here: a box
   reference is an identifier, often a comma-separated list like "01, 37", so it
   takes free text — a numeric filter would reject the comma and leave no way to
   enter it. */
const NUMERIC = /^Rate$|^Code$|Percentage|date/i;

/* Generous gutters between columns, and the table always spans the card: a
   short sheet like Rates spreads across the width rather than huddling left. */
const HEAD = "border-b border-border px-6 pb-2.5 pt-3 text-left align-bottom font-medium";
const CELL = "h-12 border-b border-border px-6 align-middle";

/* A row action: the pen, duplicate and delete share one square. */
const ACTION = "inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors";

/**
 * One generated sheet, as the workbook holds it: a row number and its pen,
 * then the sheet's own headers under its column letters.
 *
 * Every row is editable, one at a time: the pen opens it — the row tints and
 * its cells become fields — and a tick closes it. Edits are held as a draft
 * until Save changes; a closed row with unsaved edits carries a dot.
 *
 * Columns size to their content, so headers and values never clip; only a
 * long comment is capped, with the full text on hover. The number, the pen and
 * the leading columns stay pinned while the rest scroll sideways — their
 * offsets are read from the laid-out table, since content decides the widths.
 */
export function RuleSheet({
  columns,
  entries,
  pinned = 2,
  nameOf,
  isEditing,
  isChanged,
  onEdit,
  onDone,
  onCancel,
  onDuplicate,
  onDelete,
  onView,
  onCellChange,
  optionsFor,
  isDuplicate,
  addedColumn,
  onDeleteColumn,
  confidenceOf,
  confidenceFilter,
  columnFilter,
}: {
  columns: readonly string[];
  /** How sure Fin is of a generated row, from the row's own cells — a pinned
      leading column when given. `null` for a row Fin didn't generate (added by
      hand), which shows no score. Omit the prop to hide the column entirely. */
  confidenceOf?: (row: string[]) => Scored;
  /** Turns the Confidence header into a filter (funnel → High/Medium/Low). The
      parent owns the selection and does the row filtering; this just renders the
      control in the header. Only used when `confidenceOf` is given. */
  confidenceFilter?: {
    active: Set<Confidence>;
    onChange: (next: Set<Confidence>) => void;
    counts: ConfidenceCounts;
  };
  /** Turns a column's header into a value filter when its values fall into a
      short list. `facet(i)` is that column's distinct values, or null to leave it
      plain; the parent owns the selection and does the row filtering. */
  columnFilter?: {
    facet: (col: number) => ColumnFacet | null;
    active: (col: number) => Set<string>;
    onChange: (col: number, next: Set<string>) => void;
  };
  /** A column whose values come from a short, fixed list — edited with a
      dropdown instead of a free-text field, so a value can't be mistyped.
      Returns the allowed values for column `col` at index `i`, or null/undefined
      for free text. */
  optionsFor?: (col: string, i: number) => readonly string[] | null | undefined;
  /** True for a row that is identical, cell for cell, to another row in the
      sheet — so both members of a duplicate pair are flagged. The row is tinted
      with the risk colour and its leading cell carries a warning, so a repeat is
      never left sitting unnoticed however it arose (a copy, an edit that matched,
      or Apply to all). */
  isDuplicate?: (row: number) => boolean;
  /** For a column the expert added, what it holds — shown under its name;
      undefined for the sheet's own columns. */
  addedColumn?: (name: string) => { typeLabel?: string } | undefined;
  /** Takes out a column the expert added; absent once it can no longer go. */
  onDeleteColumn?: (name: string) => void;
  /** The rows to show, each with its index in the full sheet — what the
      number, and every edit, refer to. */
  entries: { row: string[]; index: number }[];
  /** How many of the sheet's own columns stay pinned after the number and pen. */
  pinned?: number;
  /** What a row is called, for its actions' labels. */
  nameOf: (row: string[]) => string;
  isEditing: (row: number) => boolean;
  isChanged: (row: number) => boolean;
  /** Opens a row's pen. */
  onEdit: (row: number) => void;
  /** Closes the pen, keeping the edits. */
  onDone: (row: number) => void;
  /** Backs out of the pen, putting the row back as it was. */
  onCancel: (row: number) => void;
  onDuplicate: (row: number) => void;
  onDelete: (row: number) => void;
  /** Opens the row's evidence drawer — where its values came from. The leading
      document action, shown when given. */
  onView?: (row: number) => void;
  onCellChange: (row: number, col: number, value: string) => void;
}) {
  const headRef = React.useRef<HTMLTableRowElement>(null);
  /* Left offsets of each pinned-left column. */
  const [left, setLeft] = React.useState<number[]>([]);
  /* The confidence column, when shown, leads the pinned-left region; the actions
     sit in a column pinned to the right edge (as on Step 4), not here. */
  const leading = confidenceOf ? 1 : 0;
  const lastPinned = leading + pinned - 1;

  React.useLayoutEffect(() => {
    const cells = headRef.current?.children;
    if (!cells) return;
    const offsets: number[] = [];
    let x = 0;
    for (let i = 0; i <= lastPinned; i++) {
      offsets.push(x);
      x += (cells[i] as HTMLElement).offsetWidth;
    }
    /* Entries are a fresh array each render, so only a real change in the
       offsets sets state — otherwise this would re-render without end. */
    setLeft((prev) =>
      prev.length === offsets.length && prev.every((x, i) => x === offsets[i]) ? prev : offsets,
    );
  }, [columns, entries, lastPinned]);

  /* `i` counts the actions as 0 and the sheet's first column as 1.
     Pinned cells carry their row's background, so an open row stays tinted. */
  const pin = (i: number, background = "bg-card") =>
    i <= lastPinned
      ? {
          className: cn(
            "sticky z-[1]",
            background,
            i === lastPinned && "shadow-[inset_-1px_0_0_var(--border)]",
          ),
          style: { left: left[i] ?? 0 } as React.CSSProperties,
        }
      : { className: undefined, style: undefined };

  return (
    <div className="overflow-x-auto [scrollbar-width:thin]">
      <table className="w-max min-w-full border-separate border-spacing-0 whitespace-nowrap text-[13px]">
        <thead className="bg-card">
          <tr ref={headRef}>
            {confidenceOf && (
              <th style={pin(0).style} className={cn(HEAD, "w-px pl-4 pr-5", pin(0).className)}>
                <span className="block text-[11px] leading-4 text-muted-foreground/70">Fin</span>
                {confidenceFilter ? (
                  <ConfidenceFilterHeader
                    active={confidenceFilter.active}
                    onChange={confidenceFilter.onChange}
                    counts={confidenceFilter.counts}
                    className="text-[12px] leading-4 text-muted-foreground"
                  />
                ) : (
                  <span className="block text-[12px] leading-4 text-muted-foreground">Confidence</span>
                )}
              </th>
            )}
            {columns.map((col, i) => (
              <th
                key={col + i}
                style={pin(i + leading).style}
                className={cn(HEAD, pin(i + leading).className)}
              >
                <span className="block text-[11px] leading-4 text-muted-foreground/70" data-numeric>
                  {columnLetter(i)}
                </span>
                {(() => {
                  const addc = addedColumn?.(col);
                  const facet = columnFilter?.facet(i) ?? null;
                  return (
                    <span className="flex items-end gap-1.5">
                      <span>
                        {facet ? (
                          <ColumnFilterHeader
                            label={col}
                            facet={facet}
                            active={columnFilter!.active(i)}
                            onChange={(next) => columnFilter!.onChange(i, next)}
                            className="text-[12px] leading-4 text-muted-foreground"
                          />
                        ) : (
                          <span className="block text-[12px] leading-4 text-muted-foreground">{col}</span>
                        )}
                        {addc?.typeLabel && (
                          <span className="block text-[11px] leading-4 text-muted-foreground/70">
                            {addc.typeLabel}
                          </span>
                        )}
                      </span>
                      {/* Only a column the expert added can be taken out, and
                          only until the country is published. */}
                      {addc && onDeleteColumn && (
                        <button
                          type="button"
                          onClick={() => onDeleteColumn(col)}
                          aria-label={`Delete column ${col}`}
                          title={`Delete column ${col}`}
                          className="-mb-0.5 grid size-5 place-items-center rounded text-muted-foreground/70 transition-colors hover:bg-risk-quiet hover:text-risk"
                        >
                          <X className="size-3.5" />
                        </button>
                      )}
                    </span>
                  );
                })()}
              </th>
            ))}
            {/* Actions pinned to the right edge (as on Step 4), so they stay in
                view as the rest of the row scrolls sideways. */}
            <th
              className={cn(
                HEAD,
                "sticky right-0 z-[1] w-px bg-card pl-5 pr-4 text-muted-foreground shadow-[inset_1px_0_0_var(--border)]",
              )}
            >
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map(({ row, index: r }) => {
            const editing = isEditing(r);
            /* A committed row identical to another is flagged in place — being
               edited takes priority (it's on its way to being fixed). */
            const duplicate = !editing && (isDuplicate?.(r) ?? false);
            const background = editing
              ? "bg-brand-quiet"
              : duplicate
                ? "bg-risk-quiet"
                : "bg-card";
            const name = nameOf(row);
            const label = editing ? `Done editing ${name}` : `Edit ${name}`;
            return (
              <tr key={r} className={background}>
                {confidenceOf && (() => {
                  const sc = confidenceOf(row);
                  return (
                    <td
                      style={pin(0, background).style}
                      className={cn(CELL, "w-px pl-4 pr-5", pin(0, background).className)}
                    >
                      {duplicate ? (
                        <span
                          className="inline-flex items-center gap-1 text-risk"
                          title="Identical to another row — change a value to tell them apart, or remove it."
                        >
                          <AlertTriangle className="size-3.5" aria-hidden />
                          <span className="text-[11px] font-medium">Duplicate</span>
                        </span>
                      ) : sc ? (
                        <ConfidenceBadge level={sc.level} reason={sc.reason} />
                      ) : (
                        <span className="text-muted-foreground/70">—</span>
                      )}
                    </td>
                  );
                })()}
                {columns.map((col, i) => {
                  const raw = row[i] ?? "";
                  const value = raw.replace(/\s*\n\s*/g, " ");
                  const numeric = NUMERIC.test(col) ? "" : undefined;
                  /* A date column is edited with a picker, and its real dates are
                     shown "15 Jan 2026" rather than as the stored yyyy-mm-dd. */
                  const dateCol = DATE_COL.test(col) || addedColumn?.(col)?.typeLabel === "Date";
                  /* A column drawn from a fixed list is picked, not typed. */
                  const options = dateCol ? null : optionsFor?.(col, i) ?? null;
                  const shown = dateCol
                    ? fmtCellDate(value)
                    : PERCENT_COL.test(col)
                      ? fmtPercent(value)
                      : value;
                  return (
                    <td
                      key={col + i}
                      style={pin(i + leading, background).style}
                      className={cn(
                        CELL,
                        value ? "text-foreground" : "text-muted-foreground/70",
                        pin(i + leading, background).className,
                      )}
                      data-numeric={numeric}
                    >
                      {dateCol ? (
                        /* A date column is always a picker, open the row or not —
                           so a date can be set straight from the table. */
                        <DateCellEditor
                          value={raw}
                          label={`${col} ${name}`}
                          editing={editing}
                          onChange={(v) => onCellChange(r, i, v)}
                        />
                      ) : editing && options ? (
                        /* A fixed-list column: a dropdown, so the value is
                           chosen from the exhaustive set and can't be mistyped.
                           A value already in the cell that isn't in the list
                           (a blank new row, or a legacy value) is kept as its
                           own option so opening the row never drops it. */
                        <select
                          value={raw}
                          onChange={(e) => onCellChange(r, i, e.target.value)}
                          aria-label={`${col} ${name}`}
                          data-numeric={numeric}
                          className="-mx-2 h-8 rounded-md border border-brand-edge bg-card px-2 text-[13px] text-foreground focus:border-brand focus:outline-none"
                        >
                          {!options.includes(raw) && (
                            <option value={raw}>{raw || "—"}</option>
                          )}
                          {options.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      ) : editing ? (
                        /* The field grows with its text and sits on the same
                           edge as the read-only value, so opening a row does
                           not shift its columns. */
                        <input
                          type="text"
                          inputMode={numeric === "" ? "decimal" : undefined}
                          value={raw}
                          onChange={(e) => {
                            const v = e.target.value;
                            // A numeric column only takes a number — reject a
                            // keystroke that would make it non-numeric, so a letter
                            // can't land in a number cell (build-cell-type).
                            if (numeric === "" && v !== "" && !/^-?\d*\.?\d*$/.test(v)) return;
                            onCellChange(r, i, v);
                          }}
                          aria-label={`${col} ${name}`}
                          placeholder="—"
                          data-numeric={numeric}
                          className="-mx-2 h-8 min-w-12 max-w-[360px] rounded-md border border-brand-edge bg-card px-2 text-[13px] text-foreground [field-sizing:content] placeholder:text-muted-foreground/70 focus:border-brand focus:outline-none"
                        />
                      ) : (
                        <span className="block max-w-[360px] truncate" title={shown || undefined}>
                          {shown || "—"}
                        </span>
                      )}
                    </td>
                  );
                })}
                {/* Actions pinned to the right edge (as on Step 4). The pair
                    holds the same width, so the columns never shift. */}
                <td
                  className={cn(
                    CELL,
                    "sticky right-0 z-[1] w-px bg-card pl-5 pr-4 shadow-[inset_1px_0_0_var(--border)]",
                    background,
                  )}
                >
                  {/* Edit, Duplicate, Delete — as on the spec sheets. While the
                      row is open they give way to its tick and a cross: finish
                      the edit, or back out of it and leave the row as it was
                      (for a pen opened by mistake). Delete and cancel take the
                      risk colour on hover only; at rest the actions are equal
                      and quiet. */}
                  <span
                    className={cn(
                      "relative flex items-center gap-0.5",
                      onView ? "w-[136px]" : "w-[104px]",
                    )}
                  >
                    {/* Evidence — where this row's values came from. Leads the
                        actions and stays available while a row is open. */}
                    {onView && (
                      <button
                        type="button"
                        onClick={() => onView(r)}
                        aria-label={`Where ${name} came from`}
                        title={`Where ${name} came from`}
                        className={cn(
                          ACTION,
                          "text-muted-foreground/70 hover:bg-muted hover:text-foreground",
                        )}
                      >
                        <FileText className="size-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => (editing ? onDone(r) : onEdit(r))}
                      aria-pressed={editing}
                      aria-label={label}
                      title={label}
                      className={cn(
                        ACTION,
                        editing
                          ? "bg-brand text-white hover:bg-brand-hover"
                          : "text-muted-foreground/70 hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {editing ? <Check className="size-4" /> : <Pencil className="size-3.5" />}
                    </button>
                    {editing ? (
                      <button
                        type="button"
                        onClick={() => onCancel(r)}
                        aria-label={`Cancel editing ${name}`}
                        title={`Cancel editing ${name}`}
                        className={cn(ACTION, "text-muted-foreground/70 hover:bg-risk-quiet hover:text-risk")}
                      >
                        <X className="size-4" />
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onDuplicate(r)}
                          aria-label={`Duplicate ${name}`}
                          title={`Duplicate ${name}`}
                          className={cn(ACTION, "text-muted-foreground/70 hover:bg-muted hover:text-foreground")}
                        >
                          <Copy className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(r)}
                          aria-label={`Delete ${name}`}
                          title={`Delete ${name}`}
                          className={cn(ACTION, "text-muted-foreground/70 hover:bg-risk-quiet hover:text-risk")}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </>
                    )}
                    {/* An unsaved change, marked on the row it lives in. */}
                    {isChanged(r) && !editing && (
                      <span
                        aria-label="Unsaved changes"
                        className={cn(
                          "absolute top-0.5 size-1.5 rounded-full bg-brand",
                          onView ? "left-[60px]" : "left-[26px]",
                        )}
                      />
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
