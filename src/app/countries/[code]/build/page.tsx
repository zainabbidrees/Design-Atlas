import { BuildView } from "./build-view";

/* Step 5 — Tax Rules Generation. A thin Server Component: resolve the (async,
   Next 16) route param, map it to a country, and hand the interactive client
   leaf a static layout. The generated rules are the source workbook's own,
   fixture data in tax-rules-data.ts — the same sheet for every country, as it
   is shared across the onboarding until a country's own is retrieved. */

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

export default async function Page({ params }: PageProps<"/countries/[code]/build">) {
  const { code } = await params;
  const country = COUNTRIES[code.toLowerCase()] ?? { code, name: titleCase(code) };
  return <BuildView country={country} />;
}
