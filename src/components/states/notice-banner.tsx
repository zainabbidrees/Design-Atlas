import * as React from "react";
import { X, TriangleAlert, Eye } from "lucide-react";
import { cn } from "cn";
import { globalState } from "@/lib/ui-strings";

/* A page-top notice banner: quiet and bordered, no heavy shadow. Tone carries
   meaning — "warning" for caution, "brand" for an informational state note. */
export function NoticeBanner({
  tone,
  icon,
  children,
  onDismiss,
  dismissLabel,
  className,
}: {
  tone: "warning" | "brand";
  icon: React.ReactNode;
  children: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3",
        tone === "warning" && "border-amber-300/60 bg-amber-50 dark:bg-amber-950/30",
        tone === "brand" && "border-brand-edge bg-brand-quiet",
        className,
      )}
    >
      <p
        className={cn(
          "inline-flex items-center gap-2 text-sm",
          tone === "warning" && "text-amber-900 dark:text-amber-200",
          tone === "brand" && "text-primary",
        )}
      >
        <span className="shrink-0 [&_svg]:size-4">{icon}</span>
        <span>{children}</span>
      </p>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground"
          aria-label={dismissLabel ?? "Dismiss"}
        >
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/* Shown when the browser can't persist (private mode / full storage). The screen
   decides when storage has failed and controls dismissal. */
export function StorageUnavailableBanner({
  onDismiss,
  className,
}: {
  onDismiss?: () => void;
  className?: string;
}) {
  return (
    <NoticeBanner
      tone="warning"
      icon={<TriangleAlert aria-hidden />}
      onDismiss={onDismiss}
      dismissLabel={globalState.storageUnavailable.dismiss}
      className={className}
    >
      {globalState.storageUnavailable.message}
    </NoticeBanner>
  );
}

/* Shown on a screen the viewer can see but not edit. */
export function ReadOnlyBanner({
  role,
  className,
}: {
  role: string;
  className?: string;
}) {
  return (
    <NoticeBanner tone="brand" icon={<Eye aria-hidden />} className={className}>
      {globalState.readOnly.banner(role)}
    </NoticeBanner>
  );
}
