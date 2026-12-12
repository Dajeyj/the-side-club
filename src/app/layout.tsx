import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Instrument_Serif } from "next/font/google";
import "./globals.css";

const sans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "The Side Club",
  description: "Le club privé des places de dernière minute.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${sans.variable} ${serif.variable}`}>
      <body>
        {/* Toutes les pages dépendent de la session : une frontière Suspense racine suffit en mode cacheComponents. */}
        <Suspense>{children}</Suspense>
      </body>
    </html>
  );
}
