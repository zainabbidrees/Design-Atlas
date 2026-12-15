"use client";

import * as React from "react";
import {
  PURCHASES,
  PURCHASES_COLUMNS,
  RATES,
  RATES_COLUMNS,
  SALES,
  SALES_COLUMNS,
} from "./tax-rules-data";

export type SheetId = "rates" | "sales" | "purchases";

/* The kind of value a column the expert adds holds — shown under its name so a
   reader knows what Comply will store there. */
export type ColumnType = "text" | "number" | "boolean" | "date";

/** A rule, with an id that stays with it when rows above are added or removed. */
interface Rule {
  id: string;
  cells: string[];
}

const INITIAL_COLUMNS: Record<SheetId, readonly string[]> = {
  rates: RATES_COLUMNS,
  sales: SALES_COLUMNS,
  purchases: PURCHASES_COLUMNS,
};

/* A source row may hold fewer cells than its sheet has columns — the Sale and
   Purchase sheets gained Start/End date columns the source rows don't carry.
   Pad to the column count so every row has a cell under every column, and an
   edit to a trailing column (a date) lands on a real cell rather than falling
   off the end of the row. */
const pad = (cells: string[], width: number): string[] =>
  cells.length >= width ? cells : [...cells, ...Array(width - cells.length).fill("")];

const withIds = (sheet: SheetId, rows: string[][]): Rule[] =>
  rows.map((cells, i) => ({ id: `${sheet}-${i}`, cells: pad(cells, INITIAL_COLUMNS[sheet].length) }));

const INITIAL: Record<SheetId, Rule[]> = {
  rates: withIds("rates", RATES),
  sales: withIds("sales", SALES),
  purchases: withIds("purchases", PURCHASES),
};

let added = 0;
const newId = (sheet: SheetId) => `${sheet}-added-${Date.now()}-${added++}`;

/** A rule's key across the three sheets — its sheet and its id. */
const keyOf = (sheet: SheetId, id: string) => `${sheet}:${id}`;

/**
 * The generated rules while the expert corrects them — the same shape as the
 * spec sheets on step four. A row is read-only until its pen opens it; edits
 * collect in a draft, and nothing is kept until Save changes.
 *
 * Rows can be added, duplicated and deleted, and columns added. All are
 * drafts like any edit: a new or copied row is unsaved until Save, a deleted
 * one counts as a change until Save, and a new column marks every row of its
 * sheet as changed, since each one gained a cell.
 */
export function useRuleEdits() {
  const [saved, setSaved] = React.useState(INITIAL);
  const [draft, setDraft] = React.useState(INITIAL);
  const [columns, setColumns] = React.useState(INITIAL_COLUMNS);
  /* The columns the expert added, by sheet, with what each holds. Only these
     can be deleted: the sheet's own columns are what Comply already runs. */
  const [addedColumns, setAddedColumns] = React.useState<
    Record<SheetId, { name: string; type?: ColumnType }[]>
  >({ rates: [], sales: [], purchases: [] });
  /* A file the expert uploaded against a sheet, if any: its name and whether it
     replaced the sheet or was added to it. The prototype does not parse the
     file — the note is kept so the screen can say what came in, and where. */
  const [uploads, setUploads] = React.useState<
    Record<SheetId, { name: string; mode: "replace" | "add" } | undefined>
  >({ rates: undefined, sales: undefined, purchases: undefined });
  const [editing, setEditing] = React.useState<ReadonlySet<string>>(new Set());
  /* What each open row looked like when its pen opened it — a snapshot to put
     back if the edit is cancelled, or "new" for a row added or duplicated this
     session, which cancelling removes outright. */
  const origins = React.useRef<Map<string, string[] | "new">>(new Map());

  /** The key of the row at `index` in a sheet, for editing and change marks. */
  const ruleKey = (sheet: SheetId, index: number) =>
    keyOf(sheet, draft[sheet][index]?.id ?? String(index));

  function setCell(sheet: SheetId, row: number, col: number, value: string) {
    setDraft((d) => ({
      ...d,
      [sheet]: d[sheet].map((r, i) =>
        i === row ? { ...r, cells: r.cells.map((cell, c) => (c === col ? value : cell)) } : r,
      ),
    }));
  }

  /** Replaces each row's cells from a positional 2D array (row index → cells) in
   *  one draft update — for a bulk edit like "apply to all filtered", and its undo.
   *  Rows the array doesn't cover keep their current cells. */
  function setAllCells(sheet: SheetId, cellsByIndex: string[][]) {
    setDraft((d) => ({
      ...d,
      [sheet]: d[sheet].map((r, i) => (cellsByIndex[i] ? { ...r, cells: cellsByIndex[i] } : r)),
    }));
  }

  function open(sheet: SheetId, id: string) {
    setEditing((prev) => new Set(prev).add(keyOf(sheet, id)));
  }

  /** Appends a blank rule to a sheet, open for editing; returns its index. */
  function addRow(sheet: SheetId): number {
    const id = newId(sheet);
    /* Lands at the top so a just-added rule is the first row, ready to fill in. */
    setDraft((d) => ({ ...d, [sheet]: [{ id, cells: columns[sheet].map(() => "") }, ...d[sheet]] }));
    /* Added this session, so cancelling the edit takes it back out. */
    origins.current.set(keyOf(sheet, id), "new");
    open(sheet, id);
    return 0;
  }

  /** Copies a rule in beneath itself, open so what differs can be changed. */
  function duplicateRow(sheet: SheetId, index: number) {
    const source = draft[sheet][index];
    if (!source) return;
    const id = newId(sheet);
    setDraft((d) => {
      const rows = [...d[sheet]];
      rows.splice(index + 1, 0, { id, cells: [...source.cells] });
      return { ...d, [sheet]: rows };
    });
    /* A copy made this session, so cancelling the edit takes it back out. */
    origins.current.set(keyOf(sheet, id), "new");
    open(sheet, id);
  }

  /** Takes a rule out of the draft and returns it, for `restoreRow`. */
  function deleteRow(sheet: SheetId, index: number): Rule | undefined {
    const rule = draft[sheet][index];
    if (!rule) return undefined;
    setDraft((d) => ({ ...d, [sheet]: d[sheet].filter((r) => r.id !== rule.id) }));
    origins.current.delete(keyOf(sheet, rule.id));
    setEditing((prev) => {
      const next = new Set(prev);
      next.delete(keyOf(sheet, rule.id));
      return next;
    });
    return rule;
  }

  function restoreRow(sheet: SheetId, index: number, rule: Rule) {
    setDraft((d) => {
      if (d[sheet].some((r) => r.id === rule.id)) return d;
      const rows = [...d[sheet]];
      rows.splice(index, 0, rule);
      return { ...d, [sheet]: rows };
    });
  }

  /** Appends a column to a sheet, giving every row `value` in it. */
  function addColumn(sheet: SheetId, name: string, value: string, type?: ColumnType) {
    setColumns((c) => ({ ...c, [sheet]: [...c[sheet], name] }));
    setAddedColumns((a) => ({ ...a, [sheet]: [...a[sheet], { name, type }] }));
    setDraft((d) => ({ ...d, [sheet]: d[sheet].map((r) => ({ ...r, cells: [...r.cells, value] })) }));
  }

  /** What an added column holds; undefined for the sheet's own columns. */
  const addedColumn = (sheet: SheetId, name: string) =>
    addedColumns[sheet].find((c) => c.name === name);

  /** Takes an added column out, cells and all, from the draft and from what
   *  was saved — it never reached Comply, so there is nothing to keep. Returns
   *  what `restoreColumn` needs to put it back. */
  function deleteColumn(sheet: SheetId, name: string) {
    const at = columns[sheet].indexOf(name);
    const meta = addedColumn(sheet, name);
    if (at < 0 || !meta) return null;
    const cells = new Map(draft[sheet].map((r) => [r.id, r.cells[at] ?? ""]));
    const savedCells = new Map(saved[sheet].map((r) => [r.id, r.cells[at]]));
    const drop = (rules: Rule[]) =>
      rules.map((r) => ({ ...r, cells: r.cells.filter((_, c) => c !== at) }));
    setColumns((c) => ({ ...c, [sheet]: c[sheet].filter((_, i) => i !== at) }));
    setAddedColumns((a) => ({ ...a, [sheet]: a[sheet].filter((c) => c.name !== name) }));
    setDraft((d) => ({ ...d, [sheet]: drop(d[sheet]) }));
    /* A saved column goes from the saved sheet too, so removing it does not
       leave every row reading as changed. */
    if (saved[sheet][0]?.cells.length === columns[sheet].length) {
      setSaved((v) => ({ ...v, [sheet]: drop(v[sheet]) }));
    }
    return { sheet, at, meta, cells, savedCells };
  }

  /** Undoes `deleteColumn`: the column back in its place, each row's cell too. */
  function restoreColumn(taken: NonNullable<ReturnType<typeof deleteColumn>>) {
    const { sheet, at, meta, cells, savedCells } = taken;
    const put = (rules: Rule[], from: Map<string, string | undefined>) =>
      rules.map((r) => {
        const cell = from.get(r.id);
        if (cell === undefined) return r;
        const next = [...r.cells];
        next.splice(at, 0, cell);
        return { ...r, cells: next };
      });
    setColumns((c) => {
      const next = [...c[sheet]];
      next.splice(at, 0, meta.name);
      return { ...c, [sheet]: next };
    });
    setAddedColumns((a) => ({ ...a, [sheet]: [...a[sheet], meta] }));
    setDraft((d) => ({ ...d, [sheet]: put(d[sheet], cells) }));
    setSaved((v) => ({ ...v, [sheet]: put(v[sheet], savedCells) }));
  }

  /** Records a file added to a sheet's existing rules. The prototype does not
   *  parse it, so no rows change — the note is kept against the sheet. */
  function noteUpload(sheet: SheetId, fileName: string) {
    setUploads((u) => ({ ...u, [sheet]: { name: fileName, mode: "add" } }));
  }

  /** Replaces a sheet with an uploaded file of totally new rules: every current
   *  rule of that sheet goes, and the file is noted in their place. Only this
   *  sheet is touched. Returns what `restoreSheet` needs to undo it. */
  function replaceSheet(sheet: SheetId, fileName: string) {
    const rules = draft[sheet];
    const prevUpload = uploads[sheet];
    /* Close any open pens on the sheet's rows, and drop their edit origins. */
    setEditing((prev) => {
      const next = new Set(prev);
      for (const r of rules) next.delete(keyOf(sheet, r.id));
      return next;
    });
    for (const r of rules) origins.current.delete(keyOf(sheet, r.id));
    setDraft((d) => ({ ...d, [sheet]: [] }));
    setUploads((u) => ({ ...u, [sheet]: { name: fileName, mode: "replace" } }));
    return { sheet, rules, prevUpload };
  }

  /** Undoes `replaceSheet`: the sheet's rules back as they were, and its note. */
  function restoreSheet(taken: ReturnType<typeof replaceSheet>) {
    const { sheet, rules, prevUpload } = taken;
    setDraft((d) => ({ ...d, [sheet]: rules }));
    setUploads((u) => ({ ...u, [sheet]: prevUpload }));
  }

  /** Opens a row's pen, snapshotting its cells so the edit can be cancelled. */
  function openEdit(sheet: SheetId, index: number) {
    const row = draft[sheet][index];
    if (!row) return;
    const key = keyOf(sheet, row.id);
    /* Keep a "new" origin (an added or duplicated row) so cancelling still
       removes it; otherwise snapshot the cells as they are now. */
    if (origins.current.get(key) !== "new") origins.current.set(key, [...row.cells]);
    setEditing((prev) => new Set(prev).add(key));
  }

  /** Closes a row's pen, keeping its edits in the draft (Save changes keeps
      them for good). */
  function commitEdit(sheet: SheetId, index: number) {
    const row = draft[sheet][index];
    if (!row) return;
    const key = keyOf(sheet, row.id);
    origins.current.delete(key);
    setEditing((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }

  /** Backs out of a row's pen: an edited row returns to how it was when the pen
      opened; a row added or duplicated this session leaves the sheet. */
  function cancelEdit(sheet: SheetId, index: number) {
    const row = draft[sheet][index];
    if (!row) return;
    const key = keyOf(sheet, row.id);
    const origin = origins.current.get(key);
    origins.current.delete(key);
    setEditing((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
    if (origin === "new") {
      setDraft((d) => ({ ...d, [sheet]: d[sheet].filter((r) => r.id !== row.id) }));
    } else if (origin) {
      setDraft((d) => ({
        ...d,
        [sheet]: d[sheet].map((r) => (r.id === row.id ? { ...r, cells: origin } : r)),
      }));
    }
  }

  /** Keys of the rows whose draft differs from what was last saved — a new
      row, a new cell, or a changed one — plus rows deleted since. */
  const changed = React.useMemo(() => {
    const keys = new Set<string>();
    for (const sheet of Object.keys(draft) as SheetId[]) {
      const before = new Map(saved[sheet].map((r) => [r.id, r.cells]));
      const now = new Set(draft[sheet].map((r) => r.id));
      for (const { id, cells } of draft[sheet]) {
        const was = before.get(id);
        if (!was || cells.length !== was.length || cells.some((cell, c) => cell !== was[c])) {
          keys.add(keyOf(sheet, id));
        }
      }
      for (const id of before.keys()) if (!now.has(id)) keys.add(keyOf(sheet, id));
    }
    return keys;
  }, [draft, saved]);

  /** True while a row is open for editing with one or more empty cells — every
      field is required, so Continue must wait until the row is filled in. */
  const openIncomplete = React.useMemo(() => {
    for (const sheet of Object.keys(draft) as SheetId[]) {
      const cols = columns[sheet];
      /* Date columns are optional — a rule may have no start/end date (not set),
         so a blank date never counts as a missing required field. */
      for (const r of draft[sheet]) {
        if (
          editing.has(keyOf(sheet, r.id)) &&
          r.cells.some((c, i) => c.trim() === "" && !/date/i.test(cols[i] ?? ""))
        )
          return true;
      }
    }
    return false;
  }, [draft, editing, columns]);

  function save() {
    setSaved(draft);
    setEditing(new Set());
    origins.current.clear();
  }

  const rows = React.useMemo(
    () =>
      Object.fromEntries(
        (Object.keys(draft) as SheetId[]).map((sheet) => [sheet, draft[sheet].map((r) => r.cells)]),
      ) as Record<SheetId, string[][]>,
    [draft],
  );

  return {
    rows,
    columns,
    uploads,
    editing,
    changed,
    openIncomplete,
    ruleKey,
    noteUpload,
    replaceSheet,
    restoreSheet,
    setCell,
    setAllCells,
    addRow,
    duplicateRow,
    deleteRow,
    restoreRow,
    addColumn,
    addedColumn,
    deleteColumn,
    restoreColumn,
    openEdit,
    commitEdit,
    cancelEdit,
    save,
  };
}

export type RuleEdits = ReturnType<typeof useRuleEdits>;
