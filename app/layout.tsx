import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { LiveProvider } from "@/components/Live";
import { RosettePlate } from "@/components/Rosette";
import { Skip } from "@/components/Skip";
import { Top } from "@/components/Top";
import { MEMBER } from "@/lib/member";
import "./globals.css";

const anek = localFont({ src: "../fonts/anek-latin.woff2", variable: "--font-anek", weight: "100 800", display: "swap", declarations: [{ prop: "font-stretch", value: "75% 125%" }] });
const specimen = localFont({ src: "../fonts/anek-devanagari-specimen.woff2", variable: "--font-specimen", weight: "100 800", display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "Paper Firm", template: "%s | Paper Firm" },
  description: "A practice trading firm for SENSEX options, run by AI seats and fixed rules. No real money.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f0eff8" },
    { media: "(prefers-color-scheme: dark)", color: "#121021" },
  ],
};

// Someone who signed in on this browser before should not see the rehearsal flash up before the live view.
const before = `try{if(localStorage.getItem("${MEMBER}"))document.documentElement.dataset.member="1"}catch{}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${anek.variable} ${specimen.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: before }} />
      </head>
      <body>
        <Skip />
        <RosettePlate />
        <LiveProvider>
          <Top />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
        </LiveProvider>
        <footer className="foot">
          <p>
            Practice money only. This site cannot place an order, and nothing here is investment advice.
          </p>
        </footer>
      </body>
    </html>
  );
}
