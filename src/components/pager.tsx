"use client";

import * as React from "react";
import { cn } from "cn";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

/* ── Pager ───────────────────────────────────────────────────────────────────
   One pager for the whole app so every list — the Countries dashboard and each
   onboarding step — reads the same: Previous · 1 · … · current±1 · … · last ·
   Next. The first and last page always show; the current page sits between
   ellipses once the list is long enough to need them. `page` and onPageChange
   are 1-based. Renders nothing when there is only one page. */

function range(start: number, end: number): number[] {
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
}

/* The sequence of page numbers (and "…" gaps) to show. `siblings` is how many
   pages flank the current one. Short lists show every page; longer ones collapse
   the far side(s) into an ellipsis, always keeping page 1 and the last page. */
export function paginationItems(
  current: number,
  total: number,
  siblings = 1,
): (number | "ellipsis")[] {
  // first + last + current + two sibling groups + up to two ellipses
  const slots = siblings * 2 + 5;
  if (total <= slots) return range(1, total);

  const left = Math.max(current - siblings, 1);
  const right = Math.min(current + siblings, total);
  const showLeft = left > 2;
  const showRight = right < total - 1;

  if (!showLeft && showRight) {
    return [...range(1, 3 + 2 * siblings), "ellipsis", total];
  }
  if (showLeft && !showRight) {
    return [1, "ellipsis", ...range(total - (2 + 2 * siblings), total)];
  }
  return [1, "ellipsis", ...range(left, right), "ellipsis", total];
}

export function Pager({
  page,
  pageCount,
  onPageChange,
  className,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  if (pageCount <= 1) return null;
  const go = (p: number) => onPageChange(Math.min(Math.max(1, p), pageCount));
  const items = paginationItems(page, pageCount);

  return (
    <Pagination className={cn("mx-0 w-auto justify-end", className)}>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            href="#"
            aria-disabled={page <= 1}
            className={page <= 1 ? "pointer-events-none opacity-50" : ""}
            onClick={(e) => {
              e.preventDefault();
              go(page - 1);
            }}
          />
        </PaginationItem>
        {items.map((it, i) =>
          it === "ellipsis" ? (
            <PaginationItem key={`ellipsis-${i}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={it}>
              <PaginationLink
                href="#"
                isActive={page === it}
                onClick={(e) => {
                  e.preventDefault();
                  go(it);
                }}
              >
                {it}
              </PaginationLink>
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <PaginationNext
            href="#"
            aria-disabled={page >= pageCount}
            className={page >= pageCount ? "pointer-events-none opacity-50" : ""}
            onClick={(e) => {
              e.preventDefault();
              go(page + 1);
            }}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
