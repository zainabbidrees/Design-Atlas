"use client";

import * as React from "react";

/* ── StableHeight ──────────────────────────────────────────────────────────────
   Reserves the tallest height its content has rendered at the current width, so
   swapping the content — paginating a list, for instance — never makes the page
   shorter. A shorter page would make the browser clamp the scroll position, which
   reads as a sudden jump/glitch; holding the height steady keeps every page change
   smooth, with the rows simply swapping in place.

   The baseline resets when the width changes (a resize re-wraps rows), so it never
   stays stuck too tall after the layout genuinely shrinks. */
export function StableHeight({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const inner = React.useRef<HTMLDivElement>(null);
  const [minHeight, setMinHeight] = React.useState<number>();

  React.useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    let lastWidth = el.offsetWidth;
    const measure = () => {
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      if (width !== lastWidth) {
        // Width changed (resize) — rows re-wrap, so start the max over.
        lastWidth = width;
        setMinHeight(height);
      } else {
        setMinHeight((prev) => (prev === undefined || height > prev ? height : prev));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className={className} style={minHeight ? { minHeight } : undefined}>
      {/* The measured element carries no min-height, so it always reports the
          natural content height — the outer div holds the reserved space. */}
      <div ref={inner}>{children}</div>
    </div>
  );
}
