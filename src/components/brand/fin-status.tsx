"use client";

import * as React from "react";
import { cn } from "cn";
import { Fin, type FinState } from "@/components/brand/fin";

/* ── FinStatus ───────────────────────────────────────────────────────────────
   The one way to say "Fin is doing X" across the product. It always pairs a Fin
   state with a status line (the mascot alone must never carry the meaning — see
   the Fin guide), and announces politely so the agent's state reaches assistive
   tech. Three shapes:
     • inline — mascot + a line of status text, for sitting beside content.
     • chip   — the same, wrapped in a pill, for toolbars / toasts / headers.
     • panel  — a centered block (big mascot, title, optional sub-line), for the
                "Fin is researching…" and "Fin brought this back" full states.
     • result — big mascot leading a first-person line ("I identified 4 return
                types for you!"), for handing a finding back in Fin's own voice.
   Typical states: thinking / working while it searches, done when it brings the
   result back, needs-input when it's blocked on the user, error on failure.
   ──────────────────────────────────────────────────────────────────────────── */

type Variant = "inline" | "chip" | "panel" | "result";

export function FinStatus({
  state = "working",
  title,
  description,
  size,
  variant = "inline",
  tone = "brand",
  className,
}: {
  state?: FinState;
  /** The status line. Required — Fin is never shown without one. */
  title: React.ReactNode;
  /** Optional second line (panel variant). */
  description?: React.ReactNode;
  size?: number;
  variant?: Variant;
  /** "brand" = purple Fin on light; "on-dark" = white Fin on a dark surface. */
  tone?: "brand" | "on-dark";
  className?: string;
}) {
  const mascotColor = tone === "on-dark" ? "text-white" : "text-primary";

  if (variant === "panel") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn("flex flex-col items-center gap-3 text-center", className)}
      >
        <Fin state={state} size={size ?? 56} decorative className={cn("shrink-0", mascotColor)} />
        <div className="flex flex-col gap-1">
          <p className="text-base font-medium text-foreground">{title}</p>
          {description && (
            <p className="max-w-[46ch] text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
    );
  }

  if (variant === "result") {
    // Fin hands the finding back in its own voice — big mascot leading a
    // first-person line, so the agent reads as the one that did the work.
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn("flex items-center gap-3", className)}
      >
        <Fin
          state={state}
          size={size ?? 44}
          decorative
          className={cn("shrink-0", mascotColor)}
        />
        <p className="text-base font-semibold text-foreground sm:text-lg">{title}</p>
      </div>
    );
  }

  const inner = (
    <>
      <Fin
        state={state}
        size={size ?? (variant === "chip" ? 26 : 22)}
        decorative
        className={cn("shrink-0", mascotColor)}
      />
      <span className={cn("text-sm", tone === "on-dark" ? "text-white/90" : "text-muted-foreground")}>
        {title}
      </span>
    </>
  );

  if (variant === "chip") {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn(
          "inline-flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1.5 pr-3.5",
          className,
        )}
      >
        {inner}
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center gap-2", className)}
    >
      {inner}
    </span>
  );
}
