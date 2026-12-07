"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { PageState } from "@/components/states/page-state";
import { globalState } from "@/lib/ui-strings";

/* Route-level error boundary. Wraps every page under the root layout: if a view
   throws while rendering, this fallback shows instead of the raw error overlay.
   `retry` re-renders the segment (Next 16 error-boundary API). Must be a Client
   Component. */
export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    // Surface the real error to the console / any reporting hook.
    console.error(error);
  }, [error]);

  const s = globalState.routeError;
  return (
    <PageState
      fin="error"
      title={s.title}
      body={s.body}
      actions={<Button onClick={() => retry()}>{s.retry}</Button>}
    />
  );
}
