import { CountryRedirect } from "./country-redirect";

/* The country root no longer shows a separate overview screen. Opening a country
   goes straight to where "Continue onboarding" led — its current onboarding step
   (countryHref), the same destination the Countries list row now links to. This
   segment just forwards there (via the client CountryRedirect), so a direct hit
   on /countries/[code] (a bookmark or a stale link) still lands on the step
   instead of a dead page.

   cacheComponents is on (next.config.ts); like the other `[code]` routes this
   reads the dynamic param and is fully dynamic, so the segment blocks rather
   than prerenders. */
export const instant = false;

export default async function CountryPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <CountryRedirect code={code} />;
}
