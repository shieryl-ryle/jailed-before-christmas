import Link from "next/link";
import { Icon, LogoBadge } from "./marks";
import { isSandbox } from "@/lib/payments";
import { config } from "@/lib/config";
import { SoundToggle } from "./SoundToggle";
import { ChristmasCountdown } from "./ChristmasCountdown";

type Action = { label: string; href: string; icon: Parameters<typeof Icon>[0]["name"] };

export function SiteHeader({ action, court = false, dark = false }: { action?: Action; court?: boolean; dark?: boolean }) {
  return (
    <>
      {isSandbox() && (
        <div className="sandbox-banner" role="note">
          SANDBOX PAYMENTS · NO REAL MONEY IS CHARGED
        </div>
      )}
      <ChristmasCountdown />
      <header className={`site-header${dark ? " dark" : ""}`}>
        <div className="site-header-inner">
          <Link href="/" className="brand" aria-label={court ? "North Pole Pet Court — home" : "Jailed before Christmas — home"}>
            <LogoBadge size={36} tone={dark ? "lime" : "dark"} />
            {court ? (
              <span className="brand-court">
                North Pole
                <br />
                Pet Court
              </span>
            ) : (
              <span className="brand-title">
                <b>JAILED</b>
                <i>before Christmas</i>
              </span>
            )}
          </Link>
          <div className="header-right">
            <SoundToggle />
            {action && (
              <Link href={action.href} className="header-action">
                {action.label} <Icon name={action.icon} size={18} />
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <span>A fictional, just-for-fun court. No dogs were harmed.</span>
      <Link href="/how-it-works">How it works</Link>
      <Link href="/court">Public cases</Link>
      <Link href="/recover">Find my film</Link>
      <Link href="/privacy">Privacy</Link>
      <Link href="/terms">Terms</Link>
      <Link href="/refunds">Refunds</Link>
      {config.supportEmail && <a href={`mailto:${config.supportEmail}`}>Contact: {config.supportEmail}</a>}
      <a href="https://www.ship-or-die.com/100k-hackathon" rel="noopener">Part of the $100K Hackathon</a>
    </footer>
  );
}

/** Upper-case condensed line followed by an italic serif accent, as used across the PDF. */
export function Headline({ upper, italic, as = "h1", size, breakItalic, className }: {
  upper: string;
  italic?: string;
  as?: "h1" | "h2";
  size?: "sm" | "xs";
  breakItalic?: boolean;
  className?: string;
}) {
  const Tag = as;
  return (
    <Tag className={`display${size ? ` ${size}` : ""}${className ? ` ${className}` : ""}`}>
      {upper}
      {italic && (
        <>
          {breakItalic ? null : " "}
          <span className={`it${breakItalic ? " block" : ""}`}>{italic}</span>
        </>
      )}
    </Tag>
  );
}
