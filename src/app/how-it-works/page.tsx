import Link from "next/link";
import type { Metadata } from "next";
import { Headline, SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { startCase, startDemo } from "../actions";
import { formatUsd, PRODUCTS } from "@/lib/payments/provider";

// Rendered per request: depends on runtime env (payment mode, admin token).
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "How it works" };

const STEPS = [
  ["Name the suspect", "Your dog's name, one word or phrase that sums them up, one portrait and one quirky clip. No account needed — your case stays private."],
  ["Five questions", "Motive, method, accomplice, reaction and the bargain. Santa picks the charge from hundreds on his naughty list."],
  ["Santa's ruling — free", "A specific charge, Santa's finding, your dog's defense in their own words, and a harmless Christmas sentence."],
  ["The 10-second trial — free to watch", `A personalised vertical film made from your own photo and clip. Keep the MP4 for ${formatUsd(PRODUCTS.film.amountCents)}.`],
  ["Invite a jury — optional", "Only if you choose: publish to your country's fictional pet court. Visitors vote free. You can unpublish any time."],
  ["Defense petitions — optional", `If you allow them, a visitor can pay ${formatUsd(PRODUCTS.petition.amountCents)} to file one signed defense and keep a PDF. Petitions never add votes.`],
];

export default function HowItWorks() {
  return (
    <>
      <SiteHeader court action={{ label: "Home", href: "/", icon: "arrow-left" }} />
      <main className="screen">
        <p className="kicker">Court procedure</p>
        <Headline upper="How it" italic="works." />
        <ol className="stack" style={{ listStyle: "none", padding: 0, margin: "26px 0 0" }}>
          {STEPS.map(([t, d], i) => (
            <li key={t} className="row" style={{ alignItems: "flex-start", gap: 16 }}>
              <span className="mono" style={{ color: "var(--red)", fontSize: 13, paddingTop: 4 }}>{String(i + 1).padStart(2, "0")}</span>
              <span>
                <b style={{ display: "block", fontSize: 18 }}>{t}</b>
                <span className="muted">{d}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="hint" style={{ marginTop: 22 }}>
          Every story is fictional and based only on the owner&apos;s answers. Nothing is inferred from your photos or video.
        </p>
        <div className="dock">
          <form action={startCase}>
            <button className="btn" type="submit">Put my dog on trial <Icon name="arrow-right" size={24} /></button>
          </form>
          <form action={startDemo}>
            <button className="btn outline" type="submit">Walk through Pickle&apos;s demo case <Icon name="arrow-right" size={22} /></button>
          </form>
          <Link href="/court" className="textlink center">Browse public cases <Icon name="arrow-up-right" size={20} /></Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
