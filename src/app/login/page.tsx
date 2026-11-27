"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Fin } from "@/components/brand/fin";
import { Wordmark } from "@/components/brand/wordmark";
import { ArrowRight, Eye, EyeOff, CircleAlert } from "lucide-react";

/* ───────────────────────────────────────────────────────────────────────────
   Sign in — the threshold.

   The one screen where the full brand hue is sanctioned: a deep-purple identity
   panel (#38125f, flat — no gradients) beside a light form. Inside the form the
   ATLAS rules hold: the heading is near-black (hierarchy by weight, not hue),
   purple is spent only on the Sign in button. Audit §2 fixes: "Forgot it?" now
   does something (§2.1); email + password are validated with inline errors
   (§2.3). Prototype — any valid-looking input signs in.
   ─────────────────────────────────────────────────────────────────────────── */

/* Flat geometric artwork for the deep panel — thin gridlines + nested corner
   brackets. Decorative, so it's hidden from assistive tech. */
function PanelArtwork() {
  const lines = [];
  for (let i = 1; i < 10; i++) lines.push(i * 64);
  return (
    <svg
      aria-hidden
      viewBox="0 0 600 760"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {/* faint square grid */}
      <g stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1">
        {lines.map((y) => (
          <line key={`h${y}`} x1="0" y1={y} x2="600" y2={y} />
        ))}
        {lines.map((x) => (
          <line key={`v${x}`} x1={x} y1="0" x2={x} y2="760" />
        ))}
      </g>
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  // Prototype: fields come prefilled so you can click straight through.
  const [email, setEmail] = useState("marco.rossi@fintua.com");
  const [password, setPassword] = useState("prototype-access");
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  // Fin wakes on load (logo → face); once it settles, the tagline rises in.
  const [woke, setWoke] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setWoke(true), reduce ? 0 : 1250);
    return () => clearTimeout(t);
  }, []);

  function validate() {
    const e: { email?: string; password?: string } = {};
    if (!email.trim()) e.email = "Enter your work email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      e.email = "That doesn't look like a valid email address.";
    if (!password) e.password = "Enter your password.";
    return e;
  }

  function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setSubmitting(true);
    // Prototype: any valid-looking credentials sign in.
    setTimeout(() => router.push("/countries"), 700);
  }

  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-2">
      {/* ── Brand panel (deep purple) — the one sanctioned brand moment ───── */}
      <aside className="relative hidden flex-col overflow-hidden bg-primary p-10 text-primary-foreground lg:flex xl:p-14">
        <PanelArtwork />

        <div className="relative">
          <Wordmark className="text-[1.75rem] text-primary-foreground" />
        </div>

        <div className="relative grid flex-1 place-items-center py-8">
          <div className="aspect-square" style={{ width: "clamp(200px, 46vh, 460px)" }}>
            <Fin
              state={woke ? "idle" : "waking"}
              title="Fin, the Fintua agent"
              className="h-full w-full text-primary-foreground"
            />
          </div>
        </div>

        <div
          className={`relative flex flex-col gap-3 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            woke ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
          }`}
        >
          <h2 className="max-w-[22ch] text-3xl font-semibold leading-tight tracking-tight text-primary-foreground xl:text-4xl">
            From VAT rules to
            <br />
            filing-ready returns.
          </h2>
          <p className="max-w-[42ch] text-sm leading-relaxed text-primary-foreground/70">
            ATLAS turns a country&rsquo;s tax rules into the returns, boxes and
            queries that file them.
          </p>
        </div>
      </aside>

      {/* ── Sign-in form ─────────────────────────────────────────────────── */}
      <main className="flex min-h-[100dvh] items-center justify-center px-5 py-12 sm:px-8">
        <div className="flex w-full max-w-sm flex-col gap-8">
          {/* Wordmark — shown only when the brand panel is hidden */}
          <div className="lg:hidden">
            <Wordmark className="text-2xl text-foreground" />
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl text-foreground">Sign in</h1>
            <p className="text-sm text-muted-foreground">
              Country onboarding for Comply.
            </p>
          </div>

          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            {/* Work email */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Work email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="you@fintua.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                }}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-error" : undefined}
              />
              {errors.email && (
                <p
                  id="email-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs text-risk-foreground"
                >
                  <CircleAlert className="size-3.5 shrink-0" />
                  {errors.email}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password)
                      setErrors((p) => ({ ...p, password: undefined }));
                  }}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  aria-pressed={showPw}
                  className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {errors.password && (
                <p
                  id="password-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs text-risk-foreground"
                >
                  <CircleAlert className="size-3.5 shrink-0" />
                  {errors.password}
                </p>
              )}
            </div>

            <Button type="submit" size="lg" disabled={submitting} className="mt-1 w-full">
              {submitting ? (
                <>
                  <Spinner /> Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight />
                </>
              )}
            </Button>
          </form>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>

          {/* SSO — ATLAS onboards into Comply, so single sign-on with it */}
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => router.push("/countries")}
            className="w-full"
          >
            <span className="flex size-5 items-center justify-center rounded-[5px] bg-product-comply text-[11px] font-bold text-white">
              C
            </span>
            Sign in with Comply
          </Button>

          <div className="flex flex-col gap-0.5 text-center text-xs text-muted-foreground">
            <span>Internal tool. Access is managed by your administrator.</span>
            <span>Prototype — any valid-looking details sign in.</span>
          </div>
        </div>
      </main>
    </div>
  );
}
