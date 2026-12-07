"use client";

/* The agent working in the background — a deliberate, slightly-slow sequence so
   it reads like real work: Fin cycles thinking → working → done, a progress bar
   fills, and each sub-task carries its own Fin state (queued · working · done).
   Drop it between onboarding steps; call onDone when it finishes. */

import { useEffect, useRef, useState } from "react";
import { Fin, type FinState } from "@/components/brand/fin";
import { Check } from "lucide-react";

/* One phase of the run: a Fin state + a line of copy, held until progress passes
   `to`. Steps pass their own so Fin reads thinking → working → done in step. */
export type WorkPhase = { state: FinState; label: string; to: number };

/* Default = step 1 (Select Country): it only gathers the sources and identifies
   the return types — the two things the review screen then shows. Each later
   step passes its own phases/subtasks for exactly what that step does. */
const DEFAULT_PHASES: WorkPhase[] = [
  { state: "thinking", label: "Reading the jurisdiction's tax sources…", to: 40 },
  { state: "working", label: "Drafting return types and deadlines…", to: 85 },
  { state: "done", label: "Done — ready for your review.", to: 100 },
];

const DEFAULT_SUBTASKS = ["Sources", "Return types & deadlines"];

export function AgentWorking({
  title = "The agent is onboarding this country",
  onDone,
  duration = 5400,
  phases = DEFAULT_PHASES,
  subtasks = DEFAULT_SUBTASKS,
}: {
  title?: string;
  onDone?: () => void;
  duration?: number;
  phases?: WorkPhase[];
  subtasks?: string[];
}) {
  const [progress, setProgress] = useState(0);
  // The bar's fill is a single CSS transition over the whole duration, so it
  // sweeps 0 → 100 smoothly (on the compositor) instead of stepping per frame.
  const [fill, setFill] = useState(0);
  const done = useRef(false);

  useEffect(() => {
    // Kick the fill on the next frame so the transition animates from 0.
    const start = requestAnimationFrame(() => setFill(100));
    return () => cancelAnimationFrame(start);
  }, []);

  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = (now: number) => {
      const p = Math.min(100, ((now - t0) / duration) * 100);
      setProgress(p);
      if (p < 100) {
        raf = requestAnimationFrame(tick);
      } else if (!done.current) {
        done.current = true;
        timer = setTimeout(() => onDone?.(), 1200); // hold "done" a beat
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const phase = phases.find((p) => progress <= p.to) ?? phases[phases.length - 1];
  const seg = 100 / subtasks.length;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 py-2 text-center">
      <Fin state={phase.state} size={128} title="Agent working" className="text-primary" />

      <div className="flex flex-col gap-1">
        <p className="text-base font-medium text-foreground">{title}</p>
        <p className="min-h-5 text-sm text-muted-foreground" aria-live="polite">
          {phase.label}
        </p>
      </div>

      <div className="w-full">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${fill}%`, transition: `width ${duration}ms linear` }}
          />
        </div>
        <div className="mt-1.5 text-right text-xs tabular-nums text-muted-foreground">
          {Math.round(progress)}%
        </div>
      </div>

      <div className="flex w-full flex-col gap-2">
        {subtasks.map((task, i) => {
          const start = i * seg;
          const end = (i + 1) * seg;
          const st: FinState =
            progress >= end ? "done" : progress >= start ? "working" : "idle";
          const tone =
            st === "done"
              ? "text-settled-foreground"
              : st === "working"
                ? "text-primary"
                : "text-muted-foreground/50";
          return (
            <div
              key={task}
              className="flex items-center gap-2.5 rounded-lg bg-muted/50 px-3 py-2 text-left"
            >
              <Fin state={st} size={20} decorative className={`shrink-0 ${tone}`} />
              <span
                className={`text-sm ${st === "idle" ? "text-muted-foreground" : "text-foreground"}`}
              >
                {task}
              </span>
              <span className="ml-auto text-xs">
                {st === "done" ? (
                  <Check className="size-4 text-settled-foreground" />
                ) : st === "working" ? (
                  <span className="text-primary">working…</span>
                ) : (
                  <span className="text-muted-foreground">queued</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
