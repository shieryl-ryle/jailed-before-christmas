import Link from "next/link";
import { Headline, SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";

export const metadata = { title: "Private case", robots: { index: false } };

export default function PrivateCase() {
  return (
    <>
      <SiteHeader action={{ label: "Pet court", href: "/court", icon: "arrow-up-right" }} />
      <main className="screen">
        <p className="kicker">Sealed record</p>
        <Headline upper="This case is" italic="private." />
        <p className="lead">
          Drafts and purchases open only in the browser that started them, or from the private link shown after checkout.
        </p>
        <div className="dock">
          <Link href="/recover" className="btn dark">Find my trial film <Icon name="arrow-right" size={22} /></Link>
          <Link href="/" className="textlink center">Start a case for my dog <Icon name="plus" size={20} /></Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
