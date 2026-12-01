/* Real return-type catalogue, mapped to each jurisdiction.
 *
 * FIRST-PASS mapping by name signal (modelo/region → Spain, Intrastat/VIES/OSS →
 * EU-wide, SAF-T → PL/PT/RO, real-time reporting → IT/HU, etc.). Anything whose
 * country wasn't obvious from the name sits in UNMAPPED below for review — it is
 * not shown under any country until it's placed. Correct freely: this is the one
 * source of truth the onboarding steps read from.
 */

export type ReturnTypeDef = {
  name: string;
  rationale: string;
};

/* Returns every EU VAT-registered jurisdiction files. */
const EU_CORE: ReturnTypeDef[] = [
  { name: "VAT Return", rationale: "Periodic VAT return; mandatory for every VAT-registered taxable person." },
  { name: "Annual VAT Return", rationale: "Year-end summary VAT return reconciling the periodic filings." },
  { name: "VIES Return", rationale: "Recapitulative statement of intra-Community B2B supplies." },
  { name: "Intrastat Dispatches", rationale: "Statistical declaration of goods dispatched to other EU member states." },
  { name: "Intrastat Arrivals", rationale: "Statistical declaration of goods received from other EU member states." },
  { name: "VAT OSS EU", rationale: "One-Stop-Shop return for intra-EU distance sales." },
  { name: "VAT OSS Non-EU", rationale: "One-Stop-Shop return for non-EU established suppliers of services." },
  { name: "VAT IOSS", rationale: "Import One-Stop-Shop for low-value imported consignments." },
];

/* Operational filings most EU jurisdictions share. */
const COMMON_OPS: ReturnTypeDef[] = [
  { name: "VAT Payment", rationale: "Settlement of the VAT due for the period." },
  { name: "VAT Payment Request", rationale: "Request to collect the VAT payable." },
  { name: "Refund Request", rationale: "Claim for repayment of a VAT credit balance." },
  { name: "Account statement", rationale: "Reconciliation of the tax-authority account balance." },
];

/* Spain's regional withholding returns share one shape. */
const es = (name: string, rationale: string): ReturnTypeDef => ({ name, rationale });
const ES_WHT: ReturnTypeDef[] = [
  es("WHT Return Mainland (modelo 111)", "Quarterly withholding on employment and professional income."),
  es("WHT Return Mainland (modelo 190)", "Annual summary of modelo 111 withholdings."),
  es("WHT Return Mainland (modelo 216)", "Withholding on income of non-residents without a permanent establishment."),
  es("WHT Return Mainland (modelo 296)", "Annual summary of modelo 216 withholdings."),
  es("WHT Return Navarra (modelo 190)", "Navarra foral regime — annual withholding summary."),
  es("WHT Return Navarra (modelo 216)", "Navarra foral regime — non-resident withholding."),
  es("WHT Return Navarra (modelo 745)", "Navarra foral regime — withholding return."),
  es("WHT Return Gipuzcoa (modelo 190)", "Gipuzkoa foral regime — annual withholding summary."),
  es("WHT Return Gipuzcoa (modelo 111)", "Gipuzkoa foral regime — quarterly withholding."),
  es("WHT Return Alava (modelo 111)", "Álava foral regime — quarterly withholding."),
  es("WHT Return Alava (modelo 190)", "Álava foral regime — annual withholding summary."),
  es("WHT Return Vizkaya (modelo 111)", "Bizkaia foral regime — quarterly withholding."),
  es("WHT Return Vizkaya (modelo 190)", "Bizkaia foral regime — annual withholding summary."),
  es("WHT Payment Request Mainland (modelo 111)", "Payment request for modelo 111 withholdings."),
  es("WHT Payment Request Mainland (modelo 216)", "Payment request for modelo 216 withholdings."),
  es("WHT Payment Request  Navarra (modelo 216)", "Navarra — payment request for modelo 216."),
  es("WHT Payment Request  Navarra (modelo 745)", "Navarra — payment request for modelo 745."),
  es("WHT Payment Request Alava (modelo 111)", "Álava — payment request for modelo 111."),
  es("WHT Payment Request Vizkaya (modelo 111)", "Bizkaia — payment request for modelo 111."),
  es("WHT Payment Request Gipuzkoa (modelo 111)", "Gipuzkoa — payment request for modelo 111."),
];

/* Per-country additions on top of EU_CORE + COMMON_OPS (non-EU countries define
 * their own full list and skip the EU base — see buildCountry below). */
const COUNTRY_EXTRAS: Record<string, ReturnTypeDef[]> = {
  ES: [
    { name: "SII", rationale: "Immediate Supply of Information — near-real-time VAT ledger reporting." },
    { name: "Annual  Return Mainland (modelo 347)", rationale: "Annual return of third-party operations." },
    { name: "Annual  Return Mainland (modelo 345)", rationale: "Annual return of pension-plan contributions." },
    { name: "VAT (Navarra) Payment Request", rationale: "Navarra foral regime — VAT payment request." },
    { name: "Withholding Tax", rationale: "General withholding-tax return." },
    ...ES_WHT,
  ],
  PT: [{ name: "SAF-T", rationale: "SAF-T (PT) — monthly Standard Audit File for Tax submission." }],
  PL: [{ name: "SAF-T", rationale: "JPK_V7 — Standard Audit File for Tax (Poland)." }],
  RO: [{ name: "SAF-T", rationale: "D406 — Standard Audit File for Tax (Romania)." }],
  IT: [
    { name: "Real time reporting", rationale: "SdI e-invoicing real-time transmission." },
    { name: "Reconciliation of received e-invoices", rationale: "Reconciliation of inbound e-invoices from the SdI." },
    { name: "Reconciliation of received E-VAT", rationale: "Reconciliation against the pre-filled e-VAT ledgers." },
  ],
  HU: [{ name: "Real time reporting", rationale: "Real-Time Invoice Reporting (RTIR) to NAV." }],
  FR: [
    { name: "E-Facture Download", rationale: "Retrieval of e-invoices from the public invoicing portal." },
    { name: "Downloading of e-TVA Prepopulated VAT Return", rationale: "Download of the pre-filled TVA return." },
  ],
  BE: [
    { name: "Annual Client Listing", rationale: "Annual listing of Belgian VAT-registered clients." },
    { name: "Control List", rationale: "Intra-Community control listing." },
  ],
  CZ: [{ name: "Control List", rationale: "Kontrolní hlášení — VAT control statement." }],
  DE: [
    { name: "VAT Advanced Payment", rationale: "Umsatzsteuer-Vorauszahlung — advance VAT payment." },
    { name: "Aviation Tax Return", rationale: "Luftverkehrsteuer — air-transport tax return." },
    { name: "Noise Tax Return", rationale: "Aircraft-noise charge return." },
  ],
  AT: [
    { name: "Chamber contribution", rationale: "Kammerumlage — chamber-of-commerce levy." },
    { name: "Chamber contribution Parking", rationale: "Holding template for the chamber levy." },
  ],
};

/* Non-EU jurisdictions carry their own list (no EU base). */
const NON_EU: Record<string, ReturnTypeDef[]> = {
  AU: [
    { name: "VAT Return", rationale: "Business Activity Statement — GST return." },
    { name: "Installment", rationale: "PAYG instalment." },
    { name: "Refund Request", rationale: "Claim for repayment of a GST credit." },
    { name: "Account statement", rationale: "Reconciliation of the ATO account balance." },
  ],
};

/* Return types whose country wasn't obvious from the name — NOT shown anywhere
 * until placed. Review and move these into COUNTRY_EXTRAS / EU_CORE. */
export const UNMAPPED: string[] = [
  "E-services VAT Return", "VAT MOSS", "VAT EPF",
  "VAT Deposit Payment", "WHT Payment Request", "Reconciliation",
  "Statistical report", "Data extraction", "SOX correction",
  "FOIP", "FOGA", "CLPI report", "M-Sheet", "Toblerone report", "Noise Tax Return",
  // "Park Template" family — look like internal holding templates, not country returns:
  "DVR Park Template", "Park Template", "US VAT Park Template", "Car Lease Park Template",
  "Import VAT Park Template", "Space Lease Park Template", "Assets Sales Park Template",
  "Account statement Park Template", "Chamber contribution Parking",
];

const EU_CODES = ["DE", "FR", "IT", "ES", "HU", "CZ", "SE", "PL", "NL", "IE", "RO", "DK", "AT", "BE", "PT"];

function dedupe(defs: ReturnTypeDef[]): ReturnTypeDef[] {
  const seen = new Set<string>();
  return defs.filter((d) => (seen.has(d.name) ? false : (seen.add(d.name), true)));
}

/* A plain-language description for a return type, pulled from the catalogue above
   where one exists (empty otherwise — no description is invented). */
const RATIONALE_BY_NAME: Record<string, string> = Object.fromEntries(
  [
    ...EU_CORE,
    ...COMMON_OPS,
    ...ES_WHT,
    ...Object.values(COUNTRY_EXTRAS).flat(),
    ...Object.values(NON_EU).flat(),
  ].map((d) => [d.name, d.rationale]),
);
export function rationaleForReturnType(name: string): string {
  return RATIONALE_BY_NAME[name] ?? "";
}

/* The return types the agent surfaces for a jurisdiction, by its ISO code. */
export function returnTypesForCountry(code: string): ReturnTypeDef[] {
  const cc = code.toUpperCase();
  if (NON_EU[cc]) return NON_EU[cc];
  if (EU_CODES.includes(cc)) {
    return dedupe([...EU_CORE, ...(COUNTRY_EXTRAS[cc] ?? []), ...COMMON_OPS]);
  }
  // Unknown code — fall back to the EU core so the flow still works.
  return dedupe([...EU_CORE, ...COMMON_OPS]);
}
