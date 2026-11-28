import Link from "next/link";
import Image from "next/image";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { CourtSeal, Icon } from "@/components/marks";
import { startCase } from "./actions";

// Rendered per request: depends on runtime env (payment mode, admin token).
export const dynamic = "force-dynamic";

export default function Landing() {
  return (
    <>
      <SiteHeader court action={{ label: "How it works", href: "/how-it-works", icon: "arrow-up-right" }} />
      <main className="screen wide landing">
        <h1 className="hero-title" style={{ gridArea: "title" }}>
          <span className="row1">
            Jailed <span className="it">before</span>
          </span>
          Christmas
        </h1>
        <figure className="exhibit" style={{ gridArea: "exhibit" }} aria-label="Exhibit A: Pickle, the defendant">
          <Image src="/art/pickle-portrait.jpg" alt="Pickle, a scruffy ginger terrier in a tartan collar, on a green backdrop" width={900} height={1200} priority />
          <span className="tag-lime">EXHIBIT A</span>
          <figcaption className="nameplate">
            <b>Pickle</b>
            <span>THE DEFENDANT</span>
          </figcaption>
          <CourtSeal size={92} className="seal" />
        </figure>
        <p className="hero-copy" style={{ gridArea: "copy" }}>
          Santa puts dogs on trial for the oddly specific crimes only their humans could report.
        </p>
        <div className="dock landing-dock" style={{ gridArea: "dock" }}>
          <form action={startCase}>
            <button className="btn" type="submit">
              Put my dog on trial <Icon name="arrow-right" size={24} />
            </button>
          </form>
          <Link href="/court" className="textlink center">
            Browse public cases <Icon name="arrow-up-right" size={20} />
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
