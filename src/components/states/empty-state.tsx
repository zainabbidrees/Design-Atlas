import * as React from "react";
import { cn } from "cn";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";
import { Fin, type FinState } from "@/components/brand/fin";

/* A reusable empty state, led by Fin. First-run (no records yet) and no-results
   (a search or filter matched nothing) share the same shape — Fin, a line, an
   optional action. Pass `fin` for a Fin expression, or `icon` for a plain glyph. */
export function EmptyState({
  fin,
  icon,
  title,
  description,
  action,
  className,
}: {
  fin?: FinState;
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <Empty className={cn("border", className)}>
      <EmptyHeader>
        {fin ? (
          <Fin state={fin} size={56} decorative className="mb-2 text-primary" />
        ) : icon ? (
          <EmptyMedia variant="icon">{icon}</EmptyMedia>
        ) : null}
        <EmptyTitle>{title}</EmptyTitle>
        {description ? <EmptyDescription>{description}</EmptyDescription> : null}
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );
}
