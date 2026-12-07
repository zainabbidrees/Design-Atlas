import { toast } from "sonner";
import { globalState } from "@/lib/ui-strings";

/* Toast helpers wired to the shared copy. Use these instead of calling sonner
   directly, so every toast reads the same across the app. */

/** An action failed; the user's input is kept. Pass onRetry to offer Retry. */
export function toastActionError(action: string, onRetry?: () => void) {
  toast.error(
    globalState.actionError.message(action),
    onRetry
      ? { action: { label: globalState.actionError.retry, onClick: onRetry } }
      : undefined,
  );
}

/** A meaningful action succeeded — pass the specific message (not a bare "Saved"). */
export function toastSuccess(message: string) {
  toast.success(message);
}

/** The item was already decided or changed elsewhere. */
export function toastConflict(pastAction: string, who: string) {
  toast(globalState.conflict.message(pastAction, who));
}
