import { Headline, SiteFooter, SiteHeader } from "@/components/chrome";
import { formatUsd, PRODUCTS } from "@/lib/payments/provider";
import Link from "next/link";
import { config } from "@/lib/config";

// Rendered per request: depends on runtime env (payment mode, admin token).
export const dynamic = "force-dynamic";

export const metadata = { title: "Terms" };

export default function Terms() {
  return (
    <>
      <SiteHeader court action={{ label: "Home", href: "/", icon: "arrow-left" }} />
      <main className="screen stack">
        <Headline upper="Court" italic="rules." size="sm" />
        <p>Every charge, finding, defense and sentence is fictional comedy generated from the owner&apos;s own answers. Nothing here is a statement of fact about any animal or person.</p>
        <p>Only upload photos and videos of your own dog that you have the right to share. Don&apos;t upload images of people who haven&apos;t agreed to it.</p>
        <p><b>Trial film ({formatUsd(PRODUCTS.film.amountCents)}):</b> a one-time purchase of a 10-second vertical MP4 of your case, and the option to publish it. Publishing is always your choice.</p>
        <p><b>Defense petition ({formatUsd(PRODUCTS.petition.amountCents)}):</b> publishes one signed defense on a public case and unlocks a PDF copy. Petitions never change the jury tally. If a case stops accepting petitions before your payment completes, your petition is not filed and the payment is refunded.</p>
        <p>We may remove public content that is reported as offensive, unsafe, or not a dog. See the <Link href="/refunds">refund policy</Link>, or email{" "}
          {config.supportEmail ? <a href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a> : "us"} with any problem with a purchase.</p>
        <p>Payments are processed by our reseller and merchant of record, Dodo Payments, who also handles order-related inquiries and returns.</p>
      </main>
      <SiteFooter />
    </>
  );
}
