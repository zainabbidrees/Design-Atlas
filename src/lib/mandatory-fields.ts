import { MANDATORY_COLUMNS, MANDATORY_ROWS } from "@/app/countries/[code]/rules/tables-data";

/* Mandatory template fields are set once at the return-type-GROUP level (VAT
   Related Returns, Intrastat Dispatches, Intrastat Arrivals, One Stop Shop
   Returns) — never per return type. That is why they live in Configuration,
   workspace-wide, rather than inside a single country's Step 4. This module
   flattens the generated group-keyed data into one typed list for that screen. */

export type MandatoryField = {
  id: string;
  field: string;
  group: string;
  active: boolean;
};

const ID = MANDATORY_COLUMNS.indexOf("id");
const FIELD = MANDATORY_COLUMNS.indexOf("template_field");
const GROUP = MANDATORY_COLUMNS.indexOf("return_type_group");
const ACTIVE = MANDATORY_COLUMNS.indexOf("is_active");

// The return-type groups, in the order the source file lists them.
export const MANDATORY_GROUPS: string[] = Object.keys(MANDATORY_ROWS);

// Every mandatory field across all groups — the full workspace-wide list.
export const MANDATORY_FIELDS: MandatoryField[] = Object.values(MANDATORY_ROWS)
  .flat()
  .map((r) => ({
    id: r[ID],
    field: r[FIELD],
    group: r[GROUP],
    active: r[ACTIVE] === "1",
  }));

// Count of fields per group, for the overview tiles.
export const MANDATORY_COUNT_BY_GROUP: Record<string, number> = Object.fromEntries(
  MANDATORY_GROUPS.map((g) => [g, (MANDATORY_ROWS[g] ?? []).length]),
);
