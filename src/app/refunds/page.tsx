import Link from "next/link";
import { Headline, SiteFooter, SiteHeader } from "@/components/chrome";
import { config } from "@/lib/config";
import { formatUsd, PRODUCTS } from "@/lib/payments/provider";

// Rendered per request: shows the runtime support address.
export const dynamic = "force-dynamic";

export const metadata = { title: "Refund policy" };

export default function Refunds() {
  const email = config.supportEmail;
  const mail = email ? <a href={`mailto:${email}`}>{email}</a> : "our support address";
  return (
    <>
      <SiteHeader court action={{ label: "Home", href: "/", icon: "arrow-left" }} />
      <main className="screen stack">
        <Headline upper="Refund" italic="policy." size="sm" />
        <p>
          Everything we sell is a digital download, and you can watch your whole 10-second trial film for free before buying. So
          refunds are for when something went wrong, not for change of mind.
        </p>

        <h2 className="label">Trial film ({formatUsd(PRODUCTS.film.amountCents)})</h2>
        <p>We&apos;ll refund you in full if:</p>
        <ul>
          <li>your film won&apos;t download or play, and we can&apos;t fix it within 3 days of you telling us;</li>
          <li>you were charged more than once for the same film (we refund duplicates automatically);</li>
          <li>the film you received doesn&apos;t match the free preview you watched.</li>
        </ul>

        <h2 className="label">Defense petition ({formatUsd(PRODUCTS.petition.amountCents)})</h2>
        <ul>
          <li>If the case stops accepting petitions before your payment completes, your petition isn&apos;t filed and we refund you automatically.</li>
          <li>If your petition is removed after a report you didn&apos;t cause, or its PDF won&apos;t download and we can&apos;t fix it, we&apos;ll refund you in full.</li>
          <li>Petitions never change the jury vote, so a case&apos;s result isn&apos;t a reason for a refund.</li>
        </ul>

        <h2 className="label">How to ask</h2>
        <p>
          Email {mail} within 14 days of your purchase. Include the email you paid with and your case number (for example NP–024).
          We reply within 2 business days. Approved refunds go back to your original payment method, usually within 5–10 business
          days depending on your bank.
        </p>
        <p>
          Payments are processed by our reseller and merchant of record, <b>Dodo Payments</b>, who also handles order-related
          inquiries and returns. Lost your download? Use <Link href="/recover">Find my film</Link>.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
