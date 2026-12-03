import { redirect } from "next/navigation";

/* Configuration opens on the Users tab. */
export default function ConfigurationIndex() {
  redirect("/configuration/users");
}
