import { countryName } from "@/lib/countries";
import { ApprovalView } from "./approval-view";

/* Step 6 — Query Builder. A thin Server Component: resolve the (async, Next 16)
   route param, map it to a country, and hand the interactive client leaf a
   static layout. The queries are derived on the client from the same box mapping
   the earlier steps read (field-map-data.ts) — the shared fixture for every
   country until a country's own mapping is retrieved. */

// Reads the (async) route param on the server, so it blocks rather than
// prerendering into a static shell — the documented opt-out for this route.
export const instant = false;

export default async function ApprovalPage({
  params,
}: PageProps<"/countries/[code]/approval">) {
  const { code } = await params;
  return <ApprovalView country={{ code, name: countryName(code) }} />;
}
