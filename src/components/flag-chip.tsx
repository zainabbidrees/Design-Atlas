"use client";

import * as React from "react";
import { cn } from "cn";

/* ── FlagChip ─────────────────────────────────────────────────────────────────
   A jurisdiction's flag as a round chip. Renders the vendored circle-flag SVG
   (public/flags/<cc>.svg) for its ISO-3166 alpha-2 code; if a code has no flag on
   hand (or fails to load) it falls back to the 2-letter code, so a row never
   shows a broken image. Size is set inline so callers can scale it without the
   flag class and a size utility colliding. */
export function FlagChip({
  code,
  size = 28,
  className,
}: {
  code: string;
  size?: number;
  className?: string;
}) {
  const [broken, setBroken] = React.useState(false);
  const cc = code.trim().toLowerCase();
  const box = { width: size, height: size } as React.CSSProperties;

  if (broken || cc.length !== 2) {
    return (
      <span
        aria-hidden
        style={box}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-muted font-mono font-medium tracking-tight text-muted-foreground",
          className,
        )}
      >
        <span style={{ fontSize: Math.round(size * 0.4) }}>{code.toUpperCase()}</span>
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element — a static SVG from /public; Image gives no benefit at this size
    <img
      src={`/flags/${cc}.svg`}
      alt=""
      aria-hidden
      loading="lazy"
      style={box}
      onError={() => setBroken(true)}
      className={cn("shrink-0 rounded-full border border-border bg-muted object-cover", className)}
    />
  );
}
