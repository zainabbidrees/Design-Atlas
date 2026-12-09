import { CountryOverview } from "./overview-view";
import { isKnownCountry } from "@/lib/countries";
import { UnknownCountry } from "@/components/states/unknown-country";

/* The country root — a per-country overview: who owns it, where it is in the
   flow, and the full change history for the jurisdiction (R: "open the country
   and see the changes made"). Opening a row on the Countries list lands here;
   the workspace/stepper is one button away.

   cacheComponents is on (next.config.ts). Like the other `[code]` routes this
   reads the dynamic param and is fully interactive, so there is no static shell
   to gain — the segment blocks rather than prerenders, and the interactive
   surface lives in the client view. */
export const instant = false;

export default async function CountryPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  // The overview reads the Countries fixture, which carries more jurisdictions
  // than the deep onboarding data does, so a known-country guard would turn away
  // rows that are perfectly browsable. Let the view resolve the row and show its
  // own "unknown" state; keep this guard only for codes we don't recognise at all.
  if (!isKnownCountry(code) && !code.match(/^[a-z]{2}$/i)) {
    return <UnknownCountry code={code} />;
  }
  return <CountryOverview code={code} />;
}
