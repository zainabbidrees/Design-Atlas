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

/* True when `code` is a jurisdiction ATLAS recognises. Route segments use this to
   guard the dynamic `[code]`, so an unknown code shows a "not found" state rather
   than rendering a full wizard over fallback data. */
export function isKnownCountry(code: string): boolean {
  return code.toLowerCase() in COUNTRY_NAMES;
}
