import { RulesView } from "./rules-view";

/* Step 4 — Form Annotations & Box Mapping. A thin Server Component: resolve the
   (async, Next 16) route param, map it to a country, and hand a static layout off
   to the interactive client leaf. Fixture + real Germany data — no persistence. */

// Reads the (async) route param on the server, so it blocks rather than
// prerendering into a static shell — the documented opt-out for this route.
export const instant = false;

const COUNTRIES: Record<string, { code: string; name: string }> = {
  fi: { code: "fi", name: "Finland" },
  finland: { code: "fi", name: "Finland" },
  be: { code: "be", name: "Belgium" },
  belgium: { code: "be", name: "Belgium" },
  de: { code: "de", name: "Germany" },
  germany: { code: "de", name: "Germany" },
};

function titleCase(code: string) {
  return code.charAt(0).toUpperCase() + code.slice(1);
}

export default async function Page({ params }: PageProps<"/countries/[code]/rules">) {
  const { code } = await params;
  const country = COUNTRIES[code.toLowerCase()] ?? { code, name: titleCase(code) };
  return <RulesView country={country} />;
}
