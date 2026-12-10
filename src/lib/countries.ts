/* One place the app resolves a jurisdiction code to its display name, so a route
   like /countries/fi/returns reads "Finland", never the raw "FI". Codes are the
   lowercase ISO-3166 alpha-2 used throughout the onboarding routes. */

import { ALL_COUNTRIES } from "./countries-data";

export const COUNTRY_NAMES: Record<string, string> = {
  de: "Germany",
  be: "Belgium",
  fr: "France",
  nl: "Netherlands",
  it: "Italy",
  fi: "Finland",
  no: "Norway",
  ch: "Switzerland",
  gr: "Greece",
  lu: "Luxembourg",
  sk: "Slovakia",
  si: "Slovenia",
  hr: "Croatia",
  bg: "Bulgaria",
  ee: "Estonia",
  lt: "Lithuania",
  lv: "Latvia",
};

/* Resolve a code to its country name. Falls back to the upper-cased code for an
   unknown jurisdiction, so the UI degrades to "XX" rather than breaking. */
export function countryName(code: string): string {
  return COUNTRY_NAMES[code.toLowerCase()] ?? code.toUpperCase();
}

/* Standing reference data for a jurisdiction — the fields the countries table
   carries beside the name: the VAT registration prefix (vat_number_prefix), EU
   membership (is_eu), and the settlement currency. Values below are lifted
   straight from the countries table export, so vatPrefix and euMember are the
   real stored values (e.g. Greece's prefix is EL, Switzerland's is CHE; Norway
   and Switzerland are is_eu=false). The ISO 3166 alpha-2 code is the map key.

   Currency in the countries table is a currency_id foreign key, not a code, so
   we carry the id and resolve it through CURRENCY_BY_ID. Only id 2 (EUR, every
   euro-area row) is wired so far; the other ids await the currencies lookup, so
   those jurisdictions report currency as null (shown as pending) rather than a
   guessed code. */
export type CountryMeta = {
  /* ISO 4217 code resolved from currencyId, or null until the currencies lookup
     is wired for that id. */
  currency: string | null;
  /* The countries table's currency_id (foreign key into the currencies table);
     null where the export has no currency set. */
  currencyId: number | null;
  /* vat_number_prefix from the countries table. */
  vatPrefix: string;
  /* is_eu from the countries table. */
  euMember: boolean;
};

/* currency_id → ISO 4217 code. Seeded from the countries table export: id 2 is
   EUR across every euro-area jurisdiction. Fill the rest (28, 32, 47, 92, …)
   once the currencies table is available. */
const CURRENCY_BY_ID: Record<number, string> = {
  2: "EUR",
};

/* Built from the full countries-table export (ALL_COUNTRIES), keyed by
   lower-case ISO code, with currency resolved through CURRENCY_BY_ID. */
export const COUNTRY_META: Record<string, CountryMeta> = Object.fromEntries(
  ALL_COUNTRIES.map((c) => [
    c.code,
    {
      vatPrefix: c.vatPrefix,
      euMember: c.euMember,
      currencyId: c.currencyId,
      currency: c.currencyId != null ? CURRENCY_BY_ID[c.currencyId] ?? null : null,
    },
  ])
);

/* The reference row for a code, or null if it isn't a jurisdiction we track. */
export function countryMeta(code: string): CountryMeta | null {
  return COUNTRY_META[code.toLowerCase()] ?? null;
}

/* True when `code` is a jurisdiction ATLAS recognises. Route segments use this to
   guard the dynamic `[code]`, so an unknown code shows a "not found" state rather
   than rendering a full wizard over fallback data. */
export function isKnownCountry(code: string): boolean {
  return code.toLowerCase() in COUNTRY_NAMES;
}
