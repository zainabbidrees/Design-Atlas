import * as React from "react";
import { cn } from "cn";
import { PAGE_FRAME } from "@/lib/page-frame";
import { Fin, type FinState } from "@/components/brand/fin";

/* A centered, full-page state — route error, 404, unknown country, and other
   terminal screens. Fin leads it (as if the agent is telling you what happened),
   with the title and optional body, and an optional row of actions. Pass `fin`
   for a Fin expression, or `icon` for a plain glyph fallback. */
export function PageState({
  fin,
  icon,
  title,
  body,
  actions,
  className,
}: {
  fin?: FinState;
  icon?: React.ReactNode;
  title: React.ReactNode;
  body?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <main
      className={cn(
        "flex min-h-[80vh] flex-1 items-center justify-center",
        PAGE_FRAME,
        className,
      )}
    >
      <div
        role="status"
        aria-live="polite"
        className="flex max-w-md flex-col items-center gap-5 text-center"
      >
        {fin ? (
          <Fin state={fin} size={56} decorative className="text-primary" />
        ) : icon ? (
          <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-foreground [&_svg]:size-6">
            {icon}
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {body ? <p className="text-sm text-muted-foreground">{body}</p> : null}
        </div>
        {actions ? (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            {actions}
          </div>
        ) : null}
      </div>
    </main>
  );
}
