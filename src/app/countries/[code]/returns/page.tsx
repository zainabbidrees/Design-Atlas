import { ReturnTypesView } from "./returns-view";
import { isKnownCountry } from "@/lib/countries";
import { UnknownCountry } from "@/components/states/unknown-country";

/* cacheComponents is on (next.config.ts). This is an authenticated, fully
   interactive route that reads the dynamic `[code]` param, so there is no static
   shell to gain — the segment is marked blocking rather than prerendered. The
   interactive surface lives in the client view; this server page only resolves
   the route param. */
export const instant = false;

export default async function ReturnTypesPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  if (!isKnownCountry(code)) return <UnknownCountry code={code} />;
  return <ReturnTypesView code={code} />;
}
