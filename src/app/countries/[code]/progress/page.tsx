import { redirect } from "next/navigation";

/* The per-country progress page is gone — the consultant's approval table now
   lives on the Approvals screen. Anything still pointing here lands there. */
export default function Page() {
  redirect("/approvals");
}
