import { ProgressView } from "./progress-view";

/* The expert's approval tracker. A step the expert sends for sign-off doesn't
   leave the wizard behind — this page is where they watch it: which steps are
   out for review, which came back, and the reviewer's notes. A thin Server
   Component that resolves the (async, Next 16) route param and hands the country
   to the interactive client leaf. */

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

export default async function Page({ params }: PageProps<"/countries/[code]/progress">) {
  const { code } = await params;
  const country = COUNTRIES[code.toLowerCase()] ?? { code, name: titleCase(code) };
  return <ProgressView country={country} />;
}
