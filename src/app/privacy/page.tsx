import { Headline, SiteFooter, SiteHeader } from "@/components/chrome";
import { config } from "@/lib/config";

// Rendered per request: depends on runtime env (payment mode, admin token).
export const dynamic = "force-dynamic";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <>
      <SiteHeader court action={{ label: "Home", href: "/", icon: "arrow-left" }} />
      <main className="screen stack">
        <Headline upper="Privacy" italic="notice." size="sm" />
        <p>Jailed before Christmas is a fictional, just-for-fun pet court. Here is what we keep and why.</p>
        <h2 className="label">What you give us</h2>
        <p>Your dog&apos;s name, one signature word or phrase, five quiz answers, one portrait and one short clip. Uploads stay private by default. Originals are never shown publicly.</p>
        <h2 className="label">What becomes public</h2>
        <p>Only if you press &ldquo;Publish&rdquo;: your dog&apos;s name, portrait, trial film and verdict, under a case number. You can unpublish any time from your private manage page. Petition authors choose a display name that is shown on their filing.</p>
        <h2 className="label">Payments</h2>
        <p>Payments are handled by our payment provider&apos;s hosted checkout. We never see or store card details. We keep your checkout email to deliver and recover your downloads, and never show it publicly.</p>
        <h2 className="label">Votes</h2>
        <p>Votes are anonymous. A random browser identifier in a cookie stops duplicate votes on the same case.</p>
        <h2 className="label">Analytics</h2>
        <p>We use the Ship or Die hackathon&apos;s website traffic tracker to measure visits, as required by the contest. It records page views and referrers. Where consent is required, it respects your choices.</p>
        <h2 className="label">Deletion</h2>
        <p>Unpublish from your manage page, or email{" "}
          {config.supportEmail ? <a href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a> : "us"} to delete a case and its uploads entirely.</p>
      </main>
      <SiteFooter />
    </>
  );
}
