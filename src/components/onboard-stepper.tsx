import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";

/* The onboarding wizard's step rail — one source of truth so every step of the
   flow shows the same pill stepper. Pass the current step's index (0-based).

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
  { label: "Select Country" },
  { label: "Return Types" },
  { label: "Tax Form Retrieval" },
  { label: "Form Annotations & Return Boxes" },
  { label: "Tax Rules Generation" },
];

/* Where a step's pill points. In review mode the data steps (1–4) open
   read-only via `?view`; the Query Builder is the live step, so it has no
   `?view`; Select Country returns to the picker. Outside review mode each step
   links to its own live (editable) route, so the expert can jump to any step —
   back or forward — straight from the bar. */
function stepHref(index: number, code?: string, review?: boolean): string | undefined {
  // Select Country carries the country in `review` so that page knows which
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
  return (
    <nav aria-label="Onboarding progress">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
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
              <ChevronRight className="size-4 text-muted-foreground/50" aria-hidden />
            )}
          </li>
        );
      })}
      </ol>
    </nav>
  );
}
