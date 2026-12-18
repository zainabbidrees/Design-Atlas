"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      // Notifications sit top-right and read at a comfortable size (overridable
      // per-instance via props).
      position="top-right"
      // Every toast carries a close (X) so it can be dismissed on sight rather
      // than waiting out its timer.
      closeButton
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-5" />
        ),
        info: (
          <InfoIcon className="size-5" />
        ),
        warning: (
          <TriangleAlertIcon className="size-5" />
        ),
        error: (
          <OctagonXIcon className="size-5" />
        ),
        loading: (
          <Loader2Icon className="size-5 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
          "--width": "400px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          // Errors wear the design's red alert everywhere — the risk palette
          // (red wash, red edge, red icon + text). Applied here as Tailwind
          // utilities (not only in globals.css) so the styling rides hot reload
          // and can't be left behind by a stale CSS bundle. The `!` beats
          // sonner's and globals' own title/description colours.
          error:
            "!border-risk-edge !bg-risk-quiet " +
            "[&_[data-title]]:!text-risk-foreground " +
            "[&_[data-description]]:!text-risk-foreground [&_[data-description]]:!opacity-90 " +
            "[&_[data-icon]]:!text-risk-foreground " +
            "[&_[data-close-button]]:!border-risk-edge [&_[data-close-button]]:!bg-risk-quiet [&_[data-close-button]]:!text-risk-foreground",
        },
        style: {
          padding: "1rem 1.15rem",
          fontSize: "0.925rem",
          gap: "0.7rem",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
