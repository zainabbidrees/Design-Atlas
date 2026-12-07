import { BuildView } from "./build-view";
import { countryName, isKnownCountry } from "@/lib/countries";
import { UnknownCountry } from "@/components/states/unknown-country";

/* Step 5 — Tax Rules Generation. A thin Server Component: resolve the (async,
   Next 16) route param, map it to a country, and hand the interactive client
   leaf a static layout. The generated rules are the source workbook's own,
   fixture data in tax-rules-data.ts — the same sheet for every country, as it
   is shared across the onboarding until a country's own is retrieved. */

// Reads the (async) route param on the server, so it blocks rather than
// prerendering into a static shell — the documented opt-out for this route.
export const instant = false;

export default async function Page({ params }: PageProps<"/countries/[code]/build">) {
  const { code } = await params;
  if (!isKnownCountry(code)) return <UnknownCountry code={code} />;
  const country = { code, name: countryName(code) };
  return <BuildView country={country} />;
}
