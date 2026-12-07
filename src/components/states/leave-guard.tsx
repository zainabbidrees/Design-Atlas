"use client";

import * as React from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { globalState } from "@/lib/ui-strings";

/* Guard against leaving a screen with unsaved edits. Browser close / refresh is
   covered by useBeforeUnload; in-app navigation (Back, sidebar) shows the dialog
   from the screen's own leave controls. */

/** Prompts the browser's leave warning on close / refresh while `active`. */
export function useBeforeUnload(active: boolean) {
  React.useEffect(() => {
    if (!active) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [active]);
}

/** Confirm-leave modal. Controlled: `onLeave` proceeds, cancel just closes. */
export function UnsavedChangesDialog({
  open,
  onOpenChange,
  onLeave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLeave: () => void;
}) {
  const s = globalState.unsavedLeave;
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{s.title}</AlertDialogTitle>
          <AlertDialogDescription>{s.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{s.stay}</AlertDialogCancel>
          <AlertDialogAction onClick={onLeave}>{s.leave}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
