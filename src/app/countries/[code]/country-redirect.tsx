"use client";

import { redirect } from "next/navigation";
import { COUNTRIES, countryHref } from "../page";
import { UnknownCountry } from "@/components/states/unknown-country";

/* The country root forwards straight to where "Continue onboarding" led — the
   country's current onboarding step (countryHref). This runs as a client
   component so it reads the real COUNTRIES fixture (a "use client" module's
   exports are client-reference proxies inside a server component, so .find there
   fails); importing it from another client module gives the actual array. The
   redirect resolves during SSR, so there's no visible flash of this route. */
export function CountryRedirect({ code }: { code: string }) {
  const country = COUNTRIES.find((c) => c.code.toLowerCase() === code.toLowerCase());
  // A code we don't carry at all keeps its own "unknown" state rather than
  // forwarding somewhere meaningless.
  if (!country) return <UnknownCountry code={code} />;
  redirect(countryHref(country));
}
