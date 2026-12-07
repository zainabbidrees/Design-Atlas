"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/brand/wordmark";
import { ArrowLeft, UserRound, ShieldX, MailWarning } from "lucide-react";

/* Screen 3 — the sign-in "no access" screen. A person authenticates with Comply
   but Atlas has no live invite for them. Three cases, each a dead end with the
   same two ways out. No deep-purple identity panel here: this is a quiet,
   centered message, not the brand threshold.

   Prototype: which case shows is picked from `?case=` (no-invite | removed |
   unverified), defaulting to no-invite, with a small switcher so the three can be
   previewed. The signed-in email is a sample. */

type Case = "no-invite" | "removed" | "unverified";

const SIGNED_IN_EMAIL = "sofia.marino@fintua.io";

const CASES: Record<
  Case,
  { label: string; icon: React.ReactNode; title: string; body: React.ReactNode }
> = {
  "no-invite": {
    label: "No invite",
    icon: <UserRound className="size-5" />,
    title: "You don't have access to Atlas",
    body: (
      <>
        You&apos;re signed in with Comply as{" "}
        <span className="font-medium text-foreground" data-numeric>
          {SIGNED_IN_EMAIL}
        </span>
        , but this account hasn&apos;t been invited to Atlas. Ask your Atlas administrator to
        invite this email.
      </>
    ),
  },
  removed: {
    label: "Access removed",
    icon: <ShieldX className="size-5" />,
    title: "You don't have access to Atlas",
    body: (
      <>
        Your access to Atlas was removed. Contact your Atlas administrator if you think this is
        a mistake.
      </>
    ),
  },
  unverified: {
    label: "Email not verified",
    icon: <MailWarning className="size-5" />,
    title: "Verify your email",
    body: (
      <>
        Your Comply email isn&apos;t verified yet. Verify it in Comply, then sign in again.
      </>
    ),
  },
};

export default function NoAccessPage() {
  const router = useRouter();
  const [active, setActive] = useState<Case>("no-invite");
  const c = CASES[active];

  return (
    <main className="relative flex min-h-[100dvh] flex-col items-center justify-center px-5 py-12">
      <div className="absolute top-6 left-6">
        <Wordmark className="text-xl text-foreground" />
      </div>

      <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          {c.icon}
        </span>

        <div className="flex flex-col gap-2">
          <h1 className="text-2xl text-foreground">{c.title}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{c.body}</p>
        </div>

        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button variant="outline" onClick={() => router.push("/login")}>
            Sign in with a different account
          </Button>
          <Button variant="ghost" onClick={() => router.push("/login")}>
            <ArrowLeft /> Back to sign in
          </Button>
        </div>
      </div>

      {/* Prototype case switcher — not part of the real screen. */}
      <div className="mt-14 flex flex-col items-center gap-2">
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Preview case</span>
        <div className="inline-flex rounded-lg border border-border bg-card p-1">
          {(Object.keys(CASES) as Case[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActive(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                active === key
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {CASES[key].label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
