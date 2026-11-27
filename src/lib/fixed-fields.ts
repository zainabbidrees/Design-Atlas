/* Fixed field values — the canonical option sets the product allows, taken
 * verbatim from "Fixed Fields Information.docx". These are enums, not per-country
 * data: they constrain the pickers, they do not say which values apply to a given
 * jurisdiction. Per-country assignments (which return types a country files, each
 * one's frequency and deadline) are separate data, not defined here.
 */

/* The fixed set of filing frequencies. Source: document § "Frequency". */
export const FREQUENCIES = [
  "Monthly",
  "Quarterly",
  "Bi-Monthly",
  "Four-Monthly",
  "Semi-Annually",
  "Annually",
  "Every 4 days",
] as const;

export type Frequency = (typeof FREQUENCIES)[number];

/* The fixed set of return types. Source: document § "Return Type", verbatim and
 * in document order. This is the master catalogue of valid return-type names; it
 * does not assign them to countries. */
export const RETURN_TYPES = [
  "E-services VAT Return",
  "VAT Return",
  "Annual VAT Return",
  "Reconciliation",
  "DVR Park Template",
  "Park Template",
  "US VAT Park Template",
  "Intrastat Dispatches",
  "VIES Return",
  "Car Lease Park Template",
  "FOIP",
  "Statistical report",
  "SOX correction",
  "Refund Request",
  "VAT IOSS",
  "VAT OSS Non-EU",
  "Chamber contribution",
  "Chamber contribution Parking",
  "Intrastat Arrivals",
  "VAT OSS EU",
  "Aviation Tax Return",
  "VAT Payment Request",
  "Annual Client Listing",
  "Control List",
  "Account statement",
  "Account statement Park Template",
  "Noise Tax Return",
  "Toblerone report",
  "VAT Advanced Payment",
  "Real time reporting",
  "M-Sheet",
  "VAT EPF",
  "VAT MOSS",
  "CLPI report",
  "FOGA",
  "VAT Deposit Payment",
  "VAT Payment",
  "WHT Payment Request",
  "Withholding Tax",
  "Import VAT Park Template",
  "SAF-T",
  "Reconciliation of received e-invoices",
  "Reconciliation of received E-VAT",
  "E-Facture Download",
  "Downloading of e-TVA Prepopulated VAT Return",
  "Space Lease Park Template",
  "Assets Sales Park Template",
  "Annual  Return Mainland (modelo 347)",
  "SII",
  "Data extraction",
  "WHT Return Mainland (modelo 190)",
  "WHT Return Mainland (modelo 296)",
  "WHT Return Navarra (modelo 190)",
  "WHT Return Mainland (modelo 216)",
  "WHT Return Navarra (modelo 216)",
  "Annual  Return Mainland (modelo 345)",
  "WHT Return Gipuzcoa (modelo 190)",
  "WHT Return Alava (modelo 111)",
  "WHT Return Vizkaya (modelo 111)",
  "WHT Return Gipuzcoa (modelo 111)",
  "WHT Return Navarra (modelo 745)",
  "WHT Payment Request Mainland (modelo 111)",
  "WHT Payment Request Mainland (modelo 216)",
  "WHT Payment Request  Navarra (modelo 216)",
  "WHT Payment Request  Navarra (modelo 745)",
  "WHT Return Alava (modelo 190)",
  "WHT Return Vizkaya (modelo 190)",
  "VAT (Navarra) Payment Request",
  "WHT Return Mainland (modelo 111)",
  "WHT Payment Request Alava (modelo 111)",
  "WHT Payment Request Vizkaya (modelo 111)",
  "WHT Payment Request Gipuzkoa (modelo 111)",
  "Installment",
] as const;

export type ReturnTypeName = (typeof RETURN_TYPES)[number];

/* The fixed set of filing deadlines (the `return_deadline` catalogue). These are
 * the values that appear in Germany's real data; the full catalogue (~471 rows)
 * is still owed, so this list is the subset currently in use and will be extended
 * when the complete export is provided. `name` verbatim from the source. */
export const DEADLINES = [
  "EOP + 10 Days",
  "EOP + 25 Days",
  "EOP + 15 Working Days",
  "EOP + 1 Month + 0 Days",
  "EOP + 1 Month + 7 Days",
  "EOP + 1 Month + 10 Days",
  "EOP + 1 Month - 4 Working Days",
  "EOP + 7 Months + 0 Days",
  "EOP + 8 Months + 2 Days",
  "EOP + 9 Months + 2 Days",
  "EOP + 14 months + 0 Days",
  "EOP + 16 Months + 0 Days",
  "EOP + 17 Months + 2 Days",
  "EOP + 19 Months + 0 Days",
  "EOP - 11 Months + 10 Days",
] as const;

export type Deadline = (typeof DEADLINES)[number];
