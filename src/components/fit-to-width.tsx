"use client";

/* Auto-scale-to-fit ──────────────────────────────────────────────────────────
   The app is designed around a fixed reference width (the width at which every
   standard screen fits without a horizontal scrollbar). On a narrower laptop or
   a scaled display the content would otherwise overflow and force a horizontal
   scroll, so people zoom the browser out to ~90% by hand.

   This does that automatically: it scales the whole document down with CSS
   `zoom` so the reference width always fits the window. At or above the
   reference width the zoom is 1 (pixel-identical to the design); below it the
   page shrinks proportionally — the same result as zooming the browser out,
   but applied for you so every screen looks the same, just smaller.

   `zoom` (not transform) is used on purpose: it affects layout, so scrollbars
   behave and portalled UI (menus, tooltips, dialogs) scales with everything.

   Keep REFERENCE_WIDTH in sync with the inline bootstrap script in layout.tsx,
   which applies the first scale before paint to avoid a flash. */

import { useEffect } from "react";

/* The width the design is pixel-perfect at. Standard screens (e.g. the
   Countries table at 1120px + sidebar + frame padding) just fit here, so most
   laptops at or above this see no scaling, and narrower ones scale down. */
export const REFERENCE_WIDTH = 1512;

function fit() {
  // innerWidth is the device viewport in CSS px and is unaffected by the zoom
  // we set, so this stays stable across resizes.
  const z = Math.min(1, window.innerWidth / REFERENCE_WIDTH);
  document.documentElement.style.zoom = String(z);
}

export function FitToWidth() {
  useEffect(() => {
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return null;
}
