"use client";

/* ── Fin — the Fintua agent mascot ─────────────────────────────────────────
   The Fintua logo opens into a face: the big arrow stays top-right, the small
   arrow swings to the bottom-left, and the eyes appear between them. One flat
   mark that paints itself in `currentColor` (white on dark). Give it a state
   and it carries the expression for every "the agent is doing X" moment.

   The seven middle states (idle…error) are pure CSS loops (see globals.css,
   `.fin`). Waking / sleeping are the logo↔face morph, run here on rAF and held
   at the end frame; both honour prefers-reduced-motion. */

import * as React from "react";

export type FinState =
  | "waking"
  | "idle"
  | "listening"
  | "thinking"
  | "working"
  | "needs-input"
  | "done"
  | "error"
  | "filing"
  | "sleeping";

/* Steady face points (also the markup defaults). */
const FACE_TR = "30,14 86,14 86,66 73,66 73,27 43,27";
const FACE_BL = "70,86 14,86 14,34 27,34 27,73 57,73";

/* Control points for the waking / sleeping morph (logo ↔ face). */
const LOGO_OUT = [[10, 10], [86, 10], [86, 90], [72, 90], [72, 24], [22, 24]];
const LOGO_IN = [[20, 38], [64, 38], [64, 90], [50, 90], [50, 52], [32, 52]];
const FACE = [[30, 14], [86, 14], [86, 66], [73, 66], [73, 27], [43, 27]];

type Pt = number[];
const rot = (p: Pt[], a: number) => {
  const c = Math.cos(a), s = Math.sin(a);
  return p.map(([x, y]) => [
    50 + (x - 50) * c - (y - 50) * s,
    50 + (x - 50) * s + (y - 50) * c,
  ]);
};
const lerp = (A: Pt[], B: Pt[], t: number) =>
  A.map((p, i) => [p[0] + (B[i][0] - p[0]) * t, p[1] + (B[i][1] - p[1]) * t]);
const toPts = (P: Pt[]) => P.map((p) => p.map((v) => v.toFixed(2)).join(",")).join(" ");
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* Closed-logo frame, as strings — so `waking` paints the logo on its first
   frame and the morph opens from there (no flash of the face). */
const LOGO_TR_STR = toPts(LOGO_OUT);
const LOGO_BL_STR = toPts(LOGO_IN);

export function Fin({
  state = "idle",
  size = 48,
  className,
  title,
  decorative = false,
}: {
  state?: FinState;
  size?: number;
  className?: string;
  title?: string;
  /** Hide from assistive tech when the mascot only decorates adjacent text. */
  decorative?: boolean;
}) {
  const ref = React.useRef<SVGSVGElement>(null);

  React.useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const tr = svg.querySelector<SVGPolygonElement>(".tr");
    const bl = svg.querySelector<SVGPolygonElement>(".bl");
    const eyes = svg.querySelector<SVGGElement>(".eyes");
    if (!tr || !bl || !eyes) return;

    const setFrame = (t: number) => {
      const e = ease(t);
      tr.setAttribute("points", toPts(lerp(LOGO_OUT, FACE, e)));
      bl.setAttribute("points", toPts(rot(lerp(LOGO_IN, FACE, e), Math.PI * e)));
      const k = Math.max(0, Math.min(1, (t - 0.7) / 0.3));
      eyes.style.transform = `scale(${k})`;
      eyes.style.opacity = String(k);
    };
    const resetToFace = () => {
      tr.setAttribute("points", FACE_TR);
      bl.setAttribute("points", FACE_BL);
      eyes.style.transform = "";
      eyes.style.opacity = "";
    };

    if (state === "waking" || state === "sleeping") {
      const from = state === "waking" ? 0 : 1;
      const to = state === "waking" ? 1 : 0;
      const reduce =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) {
        setFrame(to);
        return;
      }
      let raf = 0;
      const t0 = performance.now();
      const D = 1100;
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / D);
        setFrame(from + (to - from) * p);
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      return () => cancelAnimationFrame(raf);
    }

    // Loop states drive themselves in CSS — make sure we start from the face.
    resetToFace();
  }, [state]);

  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="-6 -8 112 112"
      className={["fin", state, className].filter(Boolean).join(" ")}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : (title ?? `Fin, the Fintua agent — ${state}`)}
    >
      <circle className="ring" cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="2" />
      <g className="dots">
        <circle cx="70" cy="2" r="2.4" />
        <circle cx="79" cy="2" r="2.4" />
        <circle cx="88" cy="2" r="2.4" />
      </g>
      <g className="mark">
        <rect x="88" y="-4" width="5" height="14" rx="2.5" />
        <circle cx="90.5" cy="15" r="2.8" />
      </g>
      <g className="frame">
        <polygon className="tr" points={state === "waking" ? LOGO_TR_STR : FACE_TR} />
        <polygon className="bl" points={state === "waking" ? LOGO_BL_STR : FACE_BL} />
      </g>
      <g className="eyes" style={state === "waking" ? { opacity: 0, transform: "scale(0)" } : undefined}>
        <rect className="eye" x="38" y="42" width="8" height="16" rx="4" />
        <rect className="eye" x="54" y="42" width="8" height="16" rx="4" />
      </g>
      <g className="happy" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
        <path d="M38 53 q4 -7 8 0" />
        <path d="M54 53 q4 -7 8 0" />
      </g>
      <g className="flat">
        <rect x="37" y="49" width="10" height="4" rx="2" />
        <rect x="53" y="49" width="10" height="4" rx="2" />
      </g>
      {/* the `filing` state: the VAT % sits at Fin's bottom-right (the drink),
         rotated so its slash runs up to the mouth as a straw Fin sucks on —
         a bubble travels up it. Only the thin straw reaches the face. */}
      <g className="pct" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="91" cy="83" r="3" />
        <circle cx="75" cy="97" r="3" />
        <line x1="52" y1="61" x2="97" y2="101" />
        <circle className="sip" cx="97" cy="101" r="1.9" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}
