"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { cn } from "cn";

/* The onboarding progress spine, horizontal. Completed steps are real links
   (audit 1.6 — the stepper was display-only); the current step carries
   aria-current; the row scrolls on narrow viewports with a visible edge
   fade rather than clipping silently (audit 1.9). */

export type WizardStep = {
  label: string;
  href?: string;
  state: "done" | "current" | "locked";
  /* optional glyph rendered after the label (e.g. the Query Builder step) */
  trailing?: React.ComponentType<{ className?: string }>;
  /* optional muted suffix after the label, e.g. "(AI)" */
  suffix?: string;
};

export function WizardStepper({ steps }: { steps: WizardStep[] }) {
  // Edge fades that appear only when the row actually overflows, so clipped
  // steps are signalled rather than cut off silently (audit 1.9).
  const scrollerRef = React.useRef<HTMLOListElement>(null);
  const [edges, setEdges] = React.useState({ start: false, end: false });

  React.useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      setEdges({
        start: scrollLeft > 1,
        end: scrollLeft < scrollWidth - clientWidth - 1,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    // A web-font swap widens the chips (changing scrollWidth without resizing the
    // row's border box, which ResizeObserver watches), so re-measure once ready.
    document.fonts?.ready.then(update).catch(() => {});
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      ro.disconnect();
    };
  }, [steps.length]);

  return (
    <nav aria-label="Onboarding progress" className="relative">
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-background to-transparent transition-opacity",
          edges.start ? "opacity-100" : "opacity-0",
        )}
      />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-background to-transparent transition-opacity",
          edges.end ? "opacity-100" : "opacity-0",
        )}
      />
      <ol
        ref={scrollerRef}
        className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {steps.map((s, i) => {
          const done = s.state === "done";
          const current = s.state === "current";
          const locked = s.state === "locked";

          const body = (
            <span
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                current && "border-brand-edge bg-brand-quiet font-medium text-primary",
                done && "border-border bg-card text-foreground hover:bg-muted",
                locked && "border-border bg-card text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
                  current && "bg-primary text-primary-foreground",
                  done && "bg-settled-quiet text-settled-foreground",
                  locked && "bg-muted text-muted-foreground",
                )}
                data-numeric
              >
                {done ? (
                  <Check className="size-3.5" />
                ) : locked ? (
                  <Lock className="size-3" aria-hidden />
                ) : (
                  i + 1
                )}
              </span>
              <span className="whitespace-nowrap">{s.label}</span>
              {s.suffix ? (
                <span
                  className={cn(
                    "text-[11px] font-normal",
                    current ? "text-primary/70" : "text-muted-foreground",
                  )}
                >
                  {s.suffix}
                </span>
              ) : null}
              {s.trailing ? (
                <s.trailing
                  className={cn(
                    "size-3.5 shrink-0",
                    current ? "text-primary" : "text-muted-foreground",
                  )}
                />
              ) : null}
            </span>
          );

          return (
            <li key={s.label} className="flex shrink-0 items-center gap-1">
              {done && s.href ? (
                <Link
                  href={s.href}
                  className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {body}
                </Link>
              ) : (
                <span
                  aria-current={current ? "step" : undefined}
                  aria-disabled={locked || undefined}
                  className="rounded-full"
                >
                  {body}
                </span>
              )}
              {i < steps.length - 1 && (
                <span aria-hidden className="h-px w-4 shrink-0 bg-border sm:w-6" />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
