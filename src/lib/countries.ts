/* One place the app resolves a jurisdiction code to its display name, so a route
   like /countries/fi/returns reads "Finland", never the raw "FI". Codes are the
   lowercase ISO-3166 alpha-2 used throughout the onboarding routes. */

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
  /* The countries table's currency_id (foreign key into the currencies table). */
  currencyId: number;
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

/* The real countries-table rows, keyed by lower-case ISO code. */
const COUNTRY_META_RAW: Record<
  string,
  { vatPrefix: string; euMember: boolean; currencyId: number }
> = {
  de: { vatPrefix: "DE", euMember: true, currencyId: 2 },
  be: { vatPrefix: "BE", euMember: true, currencyId: 2 },
  fr: { vatPrefix: "FR", euMember: true, currencyId: 2 },
  nl: { vatPrefix: "NL", euMember: true, currencyId: 2 },
  it: { vatPrefix: "IT", euMember: true, currencyId: 2 },
  fi: { vatPrefix: "FI", euMember: true, currencyId: 2 },
  no: { vatPrefix: "NO", euMember: false, currencyId: 28 },
  ch: { vatPrefix: "CHE", euMember: false, currencyId: 92 },
  gr: { vatPrefix: "EL", euMember: true, currencyId: 2 },
  lu: { vatPrefix: "LU", euMember: true, currencyId: 2 },
  sk: { vatPrefix: "SK", euMember: true, currencyId: 2 },
  si: { vatPrefix: "SI", euMember: true, currencyId: 2 },
  hr: { vatPrefix: "HR", euMember: true, currencyId: 47 },
  bg: { vatPrefix: "BG", euMember: true, currencyId: 32 },
  ee: { vatPrefix: "EE", euMember: true, currencyId: 2 },
  lt: { vatPrefix: "LT", euMember: true, currencyId: 2 },
  lv: { vatPrefix: "LV", euMember: true, currencyId: 2 },
};

export const COUNTRY_META: Record<string, CountryMeta> = Object.fromEntries(
  Object.entries(COUNTRY_META_RAW).map(([code, r]) => [
    code,
    { ...r, currency: CURRENCY_BY_ID[r.currencyId] ?? null },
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
