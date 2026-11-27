import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";

/* The onboarding wizard's step rail — one source of truth so every step of the
   flow shows the same pill stepper. Pass the current step's index (0-based).
   Steps before it read as done (and link back); the current one is the brand
   pill; the rest are locked. */

export const ONBOARD_STEPS: { label: string; href?: string }[] = [
  { label: "Select Country", href: "/countries/new" },
  { label: "Return Types" },
  { label: "Tax Form Retrieval" },
  { label: "Form Annotations & Box Mapping" },
  { label: "Tax Rules Generation" },
  { label: "Query Builder" },
];

export function OnboardStepper({ current }: { current: number }) {
  return (
    <nav aria-label="Onboarding progress">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
      {ONBOARD_STEPS.map((s, i) => {
        const state = i < current ? "done" : i === current ? "current" : "locked";
        const pill = (
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm transition-colors ${
              state === "current"
                ? "bg-brand-quiet font-medium text-primary"
                : "text-muted-foreground"
            }`}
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
            {state === "done" && s.href ? (
              <Link
                href={s.href}
                className="rounded-full outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {pill}
              </Link>
            ) : (
              pill
            )}
            {i < ONBOARD_STEPS.length - 1 && (
              <ChevronRight className="size-4 text-muted-foreground/50" aria-hidden />
            )}
          </li>
        );
      })}
      </ol>
    </nav>
  );
}
