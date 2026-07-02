import type { Metadata } from "next";
import { Instrument_Serif, Space_Grotesk, Space_Mono } from "next/font/google";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import "./globals.css";

/*
 * Type system for the "Signal Instrument" direction:
 *   display  = Instrument Serif (400 + italic for accents)
 *   body     = Space Grotesk
 *   data/mono = Space Mono — every number, drug name, and MedDRA term
 * Each is exposed as a CSS variable consumed in app/globals.css.
 */
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-instrument-serif",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-space-grotesk",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-space-mono",
});

export const metadata: Metadata = {
  title: "MedTangle — Polypharmacy Signal Atlas",
  description:
    "A data-driven second look at drug-combination co-reporting signals from the FDA's public FAERS database. These are screening signals, not measures of risk, causation, or incidence — an educational decision-support demo, not medical advice.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${spaceGrotesk.variable} ${spaceMono.variable}`}
    >
      <body>
        <DisclaimerBanner />
        {children}
      </body>
    </html>
  );
}
