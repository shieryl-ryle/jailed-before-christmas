import Link from "next/link";
import type { Metadata } from "next";
import { Headline, SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { startCase, startDemo } from "../actions";
import { formatUsd, PRODUCTS } from "@/lib/payments/provider";

// Rendered per request: depends on runtime env (payment mode, admin token).
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "How it works" };

const STEPS: Array<{ title: string; body: string; art: string; tag?: string }> = [
  {
    title: "Hand over the evidence.",
    body: "Your dog's name, the word you'd use to describe them to a stranger, one photo and one short clip. No account. Nobody sees any of it but you.",
    art: "/art/paw.png",
  },
  {
    title: "Answer five questions.",
    body: "Motive, method, accomplice, how they react when caught, and what it would take to buy their silence. Be honest. Santa can tell.",
    art: "/art/cat.png",
  },
  {
    title: "Hear the verdict.",
    body: "A charge that's oddly specific to your dog, Santa's finding, your dog's defense in their own words, and a sentence nobody could object to.",
    art: "/art/gavel.png",
    tag: "FREE",
  },
  {
    title: "Watch the 10-second trial.",
    body: `Cut from your own photo and clip, with captions and Santa's signature. Want to keep it? The MP4 is ${formatUsd(PRODUCTS.film.amountCents)}.`,
    art: "/art/fridge.png",
    tag: "FREE TO WATCH",
  },
  {
    title: "Call a jury, if you dare.",
    body: "Publish to your country's pet court and let strangers vote. You get a share video and photos for TikTok and Instagram. Unpublish whenever you like.",
    art: "/art/gift.png",
    tag: "OPTIONAL",
  },
  {
    title: "Let the public argue.",
    body: `If you allow it, a visitor can file a signed defense for ${formatUsd(PRODUCTS.petition.amountCents)}. It goes on the record. It does not change the vote.`,
    art: "/art/cheese.png",
    tag: "OPTIONAL",
  },
];

export default function HowItWorks() {
  return (
    <>
      <SiteHeader court action={{ label: "Home", href: "/", icon: "arrow-left" }} />
      <main className="screen wide how">
        <div className="how-head">
          <p className="kicker">Court procedure</p>
          <Headline upper="How it" italic="works." />
          <p className="lead">Six steps from &ldquo;who ate the cheese&rdquo; to a signed ruling from the North Pole.</p>
        </div>
        <ol className="case-file">
          {STEPS.map((s, i) => (
            <li key={s.title} className="case-step" style={{ animationDelay: `${0.08 * i + 0.15}s` }}>
              <span className="step-stamp" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              <div className="step-body">
                <h2>
                  {s.title}
                  {s.tag && <span className="step-tag">{s.tag}</span>}
                </h2>
                <p>{s.body}</p>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="step-art" src={s.art} alt="" />
            </li>
          ))}
        </ol>
        <p className="hint how-note">
          Every story is fiction, built only from your answers. Nothing is read from your photos or video.
        </p>
        <div className="dock how-dock">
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
