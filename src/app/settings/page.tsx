import { redirect } from "next/navigation";

/* Settings opens on its first list. */
export default function SettingsIndex() {
  redirect("/settings/frequencies");
}
