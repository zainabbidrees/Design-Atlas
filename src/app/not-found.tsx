import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageState } from "@/components/states/page-state";
import { globalState } from "@/lib/ui-strings";

/* 404 — shown for unmatched URLs and for any notFound() call not caught by a
   closer not-found file. Server Component: keep it light, links only. */
export default function NotFound() {
  const s = globalState.notFound;
  return (
    <PageState
      fin="needs-input"
      title={s.title}
      body={s.body}
      actions={
        <Button asChild>
          <Link href="/countries">{s.action}</Link>
        </Button>
      }
    />
  );
}
