"use client";

import * as React from "react";
import { toast } from "sonner";
import { OctagonX, X } from "lucide-react";

/* ── errorToast ────────────────────────────────────────────────────────────────
   One red pop-up for every error in the app, so a block or a failed action always
   reads the same and unmistakably as an error — the risk palette (a red wash, a
   red edge, a red octagon, red text), not the neutral note sonner draws by
   default and not an inline strip in the page. An optional action button carries a
   way forward (e.g. "Show all rows"); the dismiss (×) is always there. */
export function errorToast(
  title: string,
  description?: string,
  opts?: { action?: { label: string; onClick: () => void }; duration?: number },
) {
  toast.custom(
    (id) => (
      <div className="flex w-[400px] max-w-[calc(100vw-2rem)] items-start gap-3 rounded-[var(--radius)] border border-risk-edge bg-risk-quiet p-4 shadow-[0_1px_2px_0_rgb(0_0_0/0.05)]">
        <OctagonX className="mt-0.5 size-5 shrink-0 text-risk" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-[0.925rem] font-medium text-risk-foreground">{title}</p>
          {description && (
            <p className="mt-1 text-[13px] leading-snug text-risk-foreground/85">{description}</p>
          )}
          {opts?.action && (
            <button
              type="button"
              onClick={() => {
                opts.action!.onClick();
                toast.dismiss(id);
              }}
              className="mt-2.5 rounded-md border border-risk-edge bg-card px-2.5 py-1 text-[13px] font-medium text-risk-foreground transition-colors hover:bg-risk-quiet"
            >
              {opts.action.label}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => toast.dismiss(id)}
          aria-label="Dismiss"
          className="-m-1 rounded p-1 text-risk-foreground/70 transition-colors hover:bg-risk-edge/40 hover:text-risk-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    ),
    { duration: opts?.duration ?? 6000 },
  );
}
