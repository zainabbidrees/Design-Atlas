import type { Metadata } from "next";
import localFont from "next/font/local";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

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
      className={`${monaSans.variable} ${monaSansMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
