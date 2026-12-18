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
   onboarding step — reads the same: Previous · 1 · … · a short window · … ·
   last · Next. The first and last page numbers are always shown in the same
   spot (the consistent anchors), with the current page's window sliding between
   them behind ellipses. `page` and onPageChange are 1-based. Renders nothing
   when there is only one page. */

function range(start: number, end: number): number[] {
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
}

/* The sequence of page numbers (and "…" gaps) to show: always page 1 and the
   last page as fixed anchors, with a tight window around the current page
   between them — e.g. 1 2 … 9, and after paging forward 1 … 3 4 … 9. Short
   lists (≤5 pages) just show every page. */
export function paginationItems(
  current: number,
  total: number,
): (number | "ellipsis")[] {
  if (total <= 5) return range(1, total);

  // Window around the current page, kept inside the first/last anchors.
  const lo = Math.max(current - 1, 2);
  const hi = Math.min(current + 1, total - 1);
  const items: (number | "ellipsis")[] = [1];
  if (lo > 2) items.push("ellipsis");
  items.push(...range(lo, hi));
  if (hi < total - 1) items.push("ellipsis");
  items.push(total);
  return items;
}

export function Pager({
  page,
  pageCount,
  onPageChange,
  className,
  always = false,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  className?: string;
  /* By default the pager hides when there's only one page. Pass `always` to keep
     it on screen anyway — Previous · 1 · Next, with Previous/Next disabled — so a
     table's controls never look as though they vanished on a short sheet. */
  always?: boolean;
}) {
  if (pageCount <= 1 && !always) return null;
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
