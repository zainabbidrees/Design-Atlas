import { TaxFormRetrieval } from "./tax-form-retrieval";
import { countryName } from "@/lib/countries";

/* Step 3 — Tax Form Retrieval. A thin Server Component: resolve the (async,
   Next 16) route param, map it to a country, and hand a static layout off to
   the interactive client leaf. Fixture data only — no persistence yet. */

// Reads the (async) route param on the server, so it blocks rather than
// prerendering into a static shell — the documented opt-out for this route.
export const instant = false;

export default async function Page({ params }: PageProps<"/countries/[code]/forms">) {
  const { code } = await params;
  const country = { code, name: countryName(code) };
  return <TaxFormRetrieval country={country} />;
}
