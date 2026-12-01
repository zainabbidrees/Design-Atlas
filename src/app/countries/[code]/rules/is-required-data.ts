/* Is Required — Step 4's box-mapping tab that records, per return box, whether a
   value is required on the return.

   The real "Is Required" data is still owed by Zainab. Until it arrives she asked
   for stand-in values, so the rows below reuse the REAL return-box names from the
   field map and attach a PLACEHOLDER is_required flag by a simple rule (net
   columns optional, tax/flag boxes required). Only the flag is a placeholder —
   the box names are genuine — and the whole thing is replaced wholesale once her
   required-field workbook is supplied. Keyed by return type, to match the other
   per-return tabs. */

import { FIELD_MAP_BY_RETURN, BOX_COLUMNS } from "./field-map-data";

export const IS_REQUIRED_COLUMNS: string[] = ["return_box_name", "is_required"];

const NAME_IDX = BOX_COLUMNS.findIndex((c) => c.key === "box_name");

// Placeholder rule: a net column is optional; everything else (tax columns and
// single/flag boxes) is treated as required for now.
function placeholderRequired(boxName: string): string {
  return boxName.endsWith("_net") ? "No" : "Yes";
}

export const IS_REQUIRED_ROWS: Record<string, string[][]> = Object.fromEntries(
  Object.entries(FIELD_MAP_BY_RETURN).map(([returnType, rows]) => [
    returnType,
    rows.map((r) => {
      const name = r[NAME_IDX] ?? "";
      return [name, placeholderRequired(name)];
    }),
  ]),
);
