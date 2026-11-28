import Link from "next/link";
import Image from "next/image";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { CourtSeal, Icon } from "@/components/marks";
import { startCase } from "./actions";
import { CourtTicker } from "@/components/CourtTicker";
import { ExhibitTilt } from "@/components/ExhibitTilt";
import { courtStats, timeAgo } from "@/lib/cases";

// Rendered per request: depends on runtime env (payment mode, admin token).
export const dynamic = "force-dynamic";

export default async function Landing() {
  const stats = await courtStats();
  return (
    <>
      <SiteHeader court action={{ label: "How it works", href: "/how-it-works", icon: "arrow-up-right" }} />
      <CourtTicker />
      <main className="screen wide landing">
        <h1 className="hero-title" style={{ gridArea: "title" }}>
          <span className="row1">
            <span className="hw hw1">Jailed</span> <span className="it hw hw2">before</span>
          </span>
          <span className="hw hw3">Christmas</span>
        </h1>
        <ExhibitTilt>
        <figure className="exhibit" aria-label="Exhibit A: Pickle, the defendant">
          <Image src="/art/pickle-portrait.jpg" alt="Pickle, a scruffy ginger terrier in a tartan collar, on a green backdrop" width={900} height={1200} priority />
          <span className="tag-lime">EXHIBIT A</span>
          <figcaption className="nameplate">
            <b>Pickle</b>
            <span>THE DEFENDANT</span>
          </figcaption>
          <CourtSeal size={92} className="seal" />
        </figure>
        <p className="tap-hint" aria-hidden="true">
          <Icon name="volume" size={15} /> Sound on. Tap the seal, or Pickle.
        </p>
        </ExhibitTilt>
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
          <p className="proof">
            <span className="live-dot" aria-hidden="true" />
            {stats.sentenced >= 5 && stats.latest ? (
              <>
                <b>{stats.sentenced.toLocaleString("en-US")} dogs</b> sentenced so far · latest {timeAgo(stats.latest)}
              </>
            ) : (
              <>Court is in session. Be one of the first dogs on trial this Christmas.</>
            )}
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
