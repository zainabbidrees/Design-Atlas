import { redirect } from "next/navigation";

/* The shared entry point lands on the sign-in screen. Once signed in, the login
   page carries on to the Countries dashboard. (The old component style-guide
   that lived here now sits at /styleguide.) */
export default function Home() {
  redirect("/login");
}
