import type { Metadata } from "next";
import localFont from "next/font/local";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FitToWidth } from "@/components/fit-to-width";
import "./globals.css";

/* Runs synchronously while the HTML parses, before first paint, so the page is
   already scaled to fit on the first frame (no flash of an oversized, scrolling
   layout). Keep the 1512 reference in sync with REFERENCE_WIDTH in
   components/fit-to-width.tsx, which takes over on resize. */
const FIT_BOOTSTRAP = `(function(){try{var w=1512;var z=Math.min(1,window.innerWidth/w);document.documentElement.style.zoom=z;}catch(e){}})();`;

// Mona Sans — self-hosted variable font, SIL Open Font License.
// The same files the ATLAS prototype shipped; weights 400/500/600 are used.
const monaSans = localFont({
  src: "../fonts/MonaSans.woff2",
  variable: "--font-mona-sans",
  display: "swap",
  weight: "400 700",
});

const monaSansMono = localFont({
  src: "../fonts/MonaSansMono.woff2",
  variable: "--font-mona-sans-mono",
  display: "swap",
  weight: "400 700",
});

export const metadata: Metadata = {
  title: "Fintua ATLAS",
  description: "Country onboarding portal for Fintua's Comply VAT platform.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // The bootstrap script sets an inline `zoom` on <html> before hydration,
      // so the client html differs from the server's by design — suppress the
      // expected attribute mismatch here (as theme-setting scripts do).
      suppressHydrationWarning
      className={`${monaSans.variable} ${monaSansMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script dangerouslySetInnerHTML={{ __html: FIT_BOOTSTRAP }} />
        <FitToWidth />
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
