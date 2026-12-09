import { RulesView } from "./rules-view";
import { countryName, isKnownCountry } from "@/lib/countries";
import { UnknownCountry } from "@/components/states/unknown-country";

/* Step 4 — Form Annotations & Return Boxes. A thin Server Component: resolve the
   (async, Next 16) route param, map it to a country, and hand a static layout off
   to the interactive client leaf. Fixture + real Germany data — no persistence. */

// Reads the (async) route param on the server, so it blocks rather than
// prerendering into a static shell — the documented opt-out for this route.
export const instant = false;

export default async function Page({ params }: PageProps<"/countries/[code]/rules">) {
  const { code } = await params;
  if (!isKnownCountry(code)) return <UnknownCountry code={code} />;
  const country = { code, name: countryName(code) };
  return <RulesView country={country} />;
}
