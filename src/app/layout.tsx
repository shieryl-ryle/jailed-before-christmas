import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";

const barlow = localFont({ src: "../../assets/fonts/BarlowCondensed-ExtraBold.ttf", weight: "800", variable: "--f-barlow", display: "swap" });
const instrument = localFont({
  src: [
    { path: "../../assets/fonts/InstrumentSerif-Regular.ttf", weight: "400", style: "normal" },
    { path: "../../assets/fonts/InstrumentSerif-Italic.ttf", weight: "400", style: "italic" },
  ],
  variable: "--f-instrument",
  display: "swap",
});
const dmsans = localFont({ src: "../../assets/fonts/DMSans-Variable.ttf", weight: "300 800", variable: "--f-dmsans", display: "swap" });
const spacemono = localFont({ src: "../../assets/fonts/SpaceMono-Regular.ttf", weight: "400", variable: "--f-spacemono", display: "swap" });
const fondamento = localFont({ src: "../../assets/fonts/Fondamento-Italic.ttf", weight: "400", style: "italic", variable: "--f-fondamento", display: "swap" });

const appUrl = process.env.APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: "Jailed before Christmas — North Pole Pet Court", template: "%s · Jailed before Christmas" },
  description: "Santa puts dogs on trial for the oddly specific crimes only their humans could report.",
  openGraph: { type: "website", siteName: "Jailed before Christmas", images: ["/art/pickle-portrait.jpg"] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/favicon.ico" },
};

export const viewport: Viewport = { themeColor: "#fff9e8", width: "device-width", initialScale: 1 };

/**
 * Ship or Die traffic tracker. The organisers supply the snippet from the contest dashboard;
 * set NEXT_PUBLIC_TRACKER_SRC (+ optional NEXT_PUBLIC_TRACKER_SITE_ID / NEXT_PUBLIC_TRACKER_ATTR)
 * before sending any traffic or taking the first payment.
 */
function Tracker() {
  const src = process.env.NEXT_PUBLIC_TRACKER_SRC;
  if (!src) return null;
  const site = process.env.NEXT_PUBLIC_TRACKER_SITE_ID;
  const attr = process.env.NEXT_PUBLIC_TRACKER_ATTR || "data-site-id";
  const extra = site ? { [attr]: site } : {};
  return <Script src={src} strategy="afterInteractive" {...extra} />;
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${instrument.variable} ${dmsans.variable} ${spacemono.variable} ${fondamento.variable}`}>
      <body>
        {children}
        <Tracker />
      </body>
    </html>
  );
}
