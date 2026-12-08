"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { CircleAlert, Check, Eye, EyeOff } from "lucide-react";
import {
  INVITABLE_ROLES,
  ROLE_LABEL,
  ROLE_DESCRIPTION,
  USERS,
  type RoleId,
} from "@/lib/configuration";
import { createInvite, pendingInviteFor, type Invite } from "@/lib/invites";

/* Dialog 1 — Invite a user. Work email + one role (radio cards). No email is
   sent in Release 1: on Send we create the pending invite and the admin tells the
   person to sign in with Comply. Validation follows the spec's alternative
   scenarios, including the three "already known" email cases. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Block =
  | { kind: "none" }
  | { kind: "pending"; invite: Invite }
  | { kind: "message"; text: string };

export function InviteDialog({
  open,
  onOpenChange,
  invites,
  invitedBy,
  onCreated,
  onViewInvite,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invites: Invite[];
  invitedBy: string;
  onCreated: (email: string) => void;
  onViewInvite: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [role, setRole] = useState<RoleId | "">("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  // Reset whenever the dialog is (re)opened.
  useEffect(() => {
    if (open) {
      setEmail("");
      setPassword("");
      setShowPw(false);
      setRole("");
      setSubmitted(false);
      setSending(false);
      setFailed(false);
    }
  }, [open]);

  const trimmed = email.trim();

  // Email-level validity and the "already known" conflicts (case-insensitive).
  const emailError = useMemo<string | null>(() => {
    if (trimmed === "") return submitted ? "Enter an email address." : null;
    if (!EMAIL_RE.test(trimmed)) return "Enter a valid email address.";
    return null;
  }, [trimmed, submitted]);

  const block = useMemo<Block>(() => {
    if (trimmed === "" || !EMAIL_RE.test(trimmed)) return { kind: "none" };
    const lower = trimmed.toLowerCase();
    const user = USERS.find((u) => u.email.toLowerCase() === lower);
    if (user) {
      return user.access === "removed"
        ? { kind: "message", text: "This person's access was removed. Ask the Super Admin to restore it." }
        : { kind: "message", text: "This person already has access to Atlas." };
    }
    const pending = pendingInviteFor(invites, trimmed);
    if (pending) return { kind: "pending", invite: pending };
    return { kind: "none" };
  }, [trimmed, invites]);

  const passwordError = submitted && password === "" ? "Enter a password." : null;
  const roleError = submitted && role === "" ? "Choose a role." : null;

  const canSend =
    EMAIL_RE.test(trimmed) && password !== "" && role !== "" && block.kind === "none" && !sending;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setFailed(false);
    if (!EMAIL_RE.test(trimmed) || password === "" || role === "" || block.kind !== "none") return;
    setSending(true);
    // Prototype: a short "Sending…" beat, then the invite is created.
    setTimeout(() => {
      createInvite(trimmed, role as RoleId, invitedBy);
      setSending(false);
      onCreated(trimmed);
      onOpenChange(false);
    }, 650);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-2xl">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>Invite a user</DialogTitle>
            <DialogDescription>
              They sign in with their Comply account, matched on this email. Let them
              know they&apos;ve been invited.
            </DialogDescription>
          </DialogHeader>

          {failed ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-risk-edge bg-risk-quiet px-3 py-2.5 text-sm text-risk-foreground"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" />
              <span>We couldn&apos;t create the invite. Try again.</span>
            </div>
          ) : null}

          {/* Work email */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-email">Work email</Label>
            <Input
              id="invite-email"
              type="email"
              autoComplete="off"
              autoFocus
              placeholder="name@fintua.io"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!emailError || block.kind !== "none"}
              aria-describedby={
                emailError
                  ? "invite-email-error"
                  : block.kind !== "none"
                    ? "invite-email-block"
                    : undefined
              }
            />
            {emailError ? (
              <p
                id="invite-email-error"
                role="alert"
                className="flex items-center gap-1.5 text-xs text-risk-foreground"
              >
                <CircleAlert className="size-3.5 shrink-0" />
                {emailError}
              </p>
            ) : block.kind === "pending" ? (
              <p
                id="invite-email-block"
                role="alert"
                className="flex flex-wrap items-center gap-1.5 text-xs text-attention-foreground"
              >
                <CircleAlert className="size-3.5 shrink-0" />
                This person already has a pending invite.
                <button
                  type="button"
                  onClick={onViewInvite}
                  className="font-medium text-primary underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  View invite
                </button>
              </p>
            ) : block.kind === "message" ? (
              <p
                id="invite-email-block"
                role="alert"
                className="flex items-center gap-1.5 text-xs text-risk-foreground"
              >
                <CircleAlert className="size-3.5 shrink-0" />
                {block.text}
              </p>
            ) : null}
          </div>

          {/* Password */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-password">Password</Label>
            <div className="relative">
              <Input
                id="invite-password"
                type={showPw ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Set a temporary password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={!!passwordError}
                aria-describedby={passwordError ? "invite-password-error" : undefined}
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
            {passwordError ? (
              <p
                id="invite-password-error"
                role="alert"
                className="flex items-center gap-1.5 text-xs text-risk-foreground"
              >
                <CircleAlert className="size-3.5 shrink-0" />
                {passwordError}
              </p>
            ) : null}
          </div>

          {/* Role — radio cards */}
          <div className="flex flex-col gap-2">
            <Label>Role</Label>
            <RadioGroup
              value={role}
              onValueChange={(v) => setRole(v as RoleId)}
              className="gap-2"
              aria-invalid={!!roleError}
              aria-describedby={roleError ? "invite-role-error" : "invite-role-help"}
            >
              {INVITABLE_ROLES.map((r) => {
                const checked = role === r;
                return (
                  <label
                    key={r}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 transition-colors ${
                      checked
                        ? "border-brand-edge bg-brand-quiet"
                        : "border-border hover:border-foreground/20 hover:bg-muted/50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="invite-role"
                      value={r}
                      checked={checked}
                      onChange={() => setRole(r)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden
                      className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border ${
                        checked ? "border-primary bg-primary text-primary-foreground" : "border-input"
                      }`}
                    >
                      {checked ? <Check className="size-3" strokeWidth={3} /> : null}
                    </span>
                    <span className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium text-foreground">{ROLE_LABEL[r]}</span>
                      <span className="text-xs leading-relaxed text-muted-foreground">
                        {ROLE_DESCRIPTION[r]}
                      </span>
                    </span>
                  </label>
                );
              })}
            </RadioGroup>
            {roleError ? (
              <p
                id="invite-role-error"
                role="alert"
                className="flex items-center gap-1.5 text-xs text-risk-foreground"
              >
                <CircleAlert className="size-3.5 shrink-0" />
                {roleError}
              </p>
            ) : (
              <p id="invite-role-help" className="text-xs text-muted-foreground">
                The role is fixed once invited. Grant extra access later in Permissions.
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={sending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!canSend}>
              {sending ? (
                <>
                  <Spinner /> Sending…
                </>
              ) : (
                "Send invite"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
