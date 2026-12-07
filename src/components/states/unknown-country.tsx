import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageState } from "@/components/states/page-state";
import { globalState } from "@/lib/ui-strings";

/* Shown when a /countries/[code] route carries a code ATLAS doesn't recognise,
   instead of rendering a full onboarding wizard over fallback data. */
export function UnknownCountry({ code, className }: { code: string; className?: string }) {
  const s = globalState.unknownCountry;
  return (
    <PageState
      className={className}
      fin="needs-input"
      title={s.title(code)}
      body={s.body}
      actions={
        <>
          <Button asChild>
            <Link href="/countries">{s.primary}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/countries/new">{s.secondary}</Link>
          </Button>
        </>
      }
    />
  );
}
