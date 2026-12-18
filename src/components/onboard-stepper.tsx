"use client";

import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import * as React from "react";

/* The onboarding wizard's step rail — one source of truth so every step of the
   flow shows the same pill stepper. Pass the current step's index (0-based).

   The rail is always a single line: it renders at its natural (full) size and
   scales down uniformly to fit the available width, so a 13" laptop sees the
   same layout as a 14" one — just proportionally smaller — instead of steps
   wrapping to a second line at 100% zoom. It never scales past 1 (full size).

   Normally steps before the current one read as done and the rest are locked.
   In `review` mode (reached to look back over the work), pass the country
   `code`: every step becomes a link, the earlier ones opening read-only
   (carrying `?view`), so the work can be reviewed step by step from the bar.

   The Query Builder is no longer a step here — it lives on its own in the
   sidebar — so the onboarding is five steps, ending at Tax Rules Generation. */

export const STEP_ROUTES = [
  "new",
  "returns",
  "forms",
  "rules",
  "build",
] as const;

export const ONBOARD_STEPS: { label: string }[] = [
  { label: "Return Types" },
  { label: "Frequencies & Deadlines" },
  { label: "Tax Form Retrieval" },
  { label: "Form Annotations & Return Boxes" },
  { label: "Tax Rules Generation" },
];

/* Where a step's pill points. In review mode the data steps (1–4) open
   read-only via `?view`; the Query Builder is the live step, so it has no
   `?view`; Return Types returns to the picker. Outside review mode each step
   links to its own live (editable) route, so the expert can jump to any step —
   back or forward — straight from the bar. */
function stepHref(index: number, code?: string, review?: boolean): string | undefined {
  // Return Types carries the country in `review` so that page knows which
  // onboarding it is reviewing (its own URL has no country code). Outside review,
  // coming back to it from a later step carries `?resume=<code>` — the expert has
  // moved past Step 1, so that page opens it as a read-only (locked) snapshot.
  if (index === 0) {
    if (review && code) return `/countries/new?review=${code}&view=1`;
    return code ? `/countries/new?resume=${code}` : "/countries/new";
  }
  if (!code) return undefined;
  const route = STEP_ROUTES[index];
  if (review) {
    return `/countries/${code}/${route}?view=1`;
  }
  // Normal flow — the step's own editable page. `jump` marks a stepper
  // navigation so the step skips the agent's opening animation (it only "works"
  // on the genuine first arrival via Continue), while staying editable.
  return `/countries/${code}/${route}?jump=1`;
}

export function OnboardStepper({
  current,
  code,
  review = false,
}: {
  current: number;
  code?: string;
  review?: boolean;
}) {
  // Scale the one-line rail down to fit the available width, so every screen
  // shows the same layout rather than wrapping to a second line. The rail's own
  // layout metrics (scrollWidth/offsetHeight) ignore the transform, so measuring
  // while scaled is stable and can't feed back into a resize loop.
  const frameRef = React.useRef<HTMLDivElement>(null);
  const railRef = React.useRef<HTMLOListElement>(null);
  const [scale, setScale] = React.useState(1);
  const [height, setHeight] = React.useState<number | undefined>(undefined);

  React.useLayoutEffect(() => {
    const frame = frameRef.current;
    const rail = railRef.current;
    if (!frame || !rail) return;
    const measure = () => {
      // The rail must fit the SMALLER of two widths, or a long label clips:
      //  • the frame's own content box — the real space the rail has. In a
      //    centred max-width column this is narrower than the viewport, because
      //    of the column's right-hand margin, so the viewport measure alone
      //    over-reports the room and the rail overflows (step 5 gets cut off).
      //  • the viewport from the rail's left edge, less the content gutter — the
      //    cap for the opposite case, where a wide element (e.g. a big table)
      //    has stretched the page past the viewport and inflated the frame.
      // Take the min of both, and keep a 2px margin so the last label never sits
      // flush against the clip edge.
      const left = frame.getBoundingClientRect().left;
      const viewport = document.documentElement.clientWidth;
      const parent = frame.parentElement;
      const padRight = parent
        ? parseFloat(getComputedStyle(parent).paddingRight) || 0
        : 0;
      const byViewport = viewport - left - padRight;
      const avail = Math.max(0, Math.min(frame.clientWidth, byViewport) - 2);
      const natural = rail.scrollWidth;
      const next = natural > 0 && avail > 0 ? Math.min(1, avail / natural) : 1;
      setScale(next);
      setHeight(rail.offsetHeight * next);
    };
    measure();
    // Web fonts load after first paint and widen the labels; recompute once they
    // settle so the scale accounts for the final (wider) natural width.
    if (document.fonts?.ready) document.fonts.ready.then(measure).catch(() => {});
    // Recompute on viewport resize and when the rail or frame reflows (e.g. web
    // fonts load and change label widths, or the page's width changes).
    const ro = new ResizeObserver(measure);
    ro.observe(frame);
    ro.observe(rail);
    ro.observe(document.documentElement);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [current, code, review]);

  return (
    <nav aria-label="Onboarding progress">
      {/* Full-width frame that measures the space; the rail scales within it and
          is clipped (never wrapped) before hydration settles the scale. */}
      <div ref={frameRef} className="overflow-hidden" style={{ height }}>
        <ol
          ref={railRef}
          className="flex w-max flex-nowrap items-center gap-x-2 gap-y-1.5"
          style={{ transform: `scale(${scale})`, transformOrigin: "left top" }}
        >
          {ONBOARD_STEPS.map((s, i) => {
            // In review mode every step is complete, so all but the current one read
            // as done (a checkmark); otherwise it is the normal forward progression.
            const state = review
              ? i === current
                ? "current"
                : "done"
              : i < current
                ? "done"
                : i === current
                  ? "current"
                  : "locked";
            // Every step except the one you're on is reachable from the bar — click
            // any pill to jump back or forward.
            const href = stepHref(i, code, review);
            const linkable = i !== current && !!href;
            const pill = (
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm transition-colors ${
                  state === "current"
                    ? "bg-brand-quiet font-medium text-primary"
                    : "text-muted-foreground"
                } ${linkable ? "hover:text-foreground" : ""}`}
              >
                <span
                  className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${
                    state === "current"
                      ? "bg-primary text-primary-foreground"
                      : state === "done"
                        ? "bg-primary text-primary-foreground"
                        : "border border-border text-muted-foreground"
                  }`}
                  data-numeric
                >
                  {state === "done" ? <Check className="size-3.5" aria-hidden /> : i + 1}
                </span>
                {s.label}
              </span>
            );
            return (
              <li key={s.label} className="flex items-center gap-2">
                {linkable && href ? (
                  <Link
                    href={href}
                    aria-current={state === "current" ? "step" : undefined}
                    className="rounded-full outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    {pill}
                  </Link>
                ) : (
                  pill
                )}
                {i < ONBOARD_STEPS.length - 1 && (
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground/50" aria-hidden />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
