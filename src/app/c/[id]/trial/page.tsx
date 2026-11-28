import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { ownedCase } from "@/lib/session";
import { currentRender, getVerdict, ensureVerdict } from "@/lib/cases";
import { fulfilledFilmOrder } from "@/lib/orders";
import { formatUsd, PRODUCTS } from "@/lib/payments";
import { retryTrialRender } from "@/app/actions";
import { TrialStage } from "./TrialStage";

export const metadata = { title: "The trial film", robots: { index: false } };

export default async function TrialPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cancelled?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  const v = await getVerdict(c.current_verdict_id);
  if (!v) redirect(`/c/${id}/q/1`);
  let r = await currentRender(c);
  if (!r) r = (await ensureVerdict(id).catch(() => undefined))?.render;
  const paid = await fulfilledFilmOrder(c.id, r?.id);
  const initial = {
    status: r?.status ?? "queued",
    progress: r?.progress ?? 0,
    preview: r?.status === "ready" ? `/api/own/${id}/r/${r.id}/preview` : null,
    poster: r?.status === "ready" ? `/api/own/${id}/r/${r.id}/poster` : null,
    error: null,
  };
  return (
    <div style={{ background: "var(--film-bg)", color: "var(--cream)", minHeight: "100dvh" }} className="dark">
      <SiteHeader dark action={{ label: "Verdict", href: `/c/${id}/verdict`, icon: "arrow-left" }} />
      <main className="screen">
        <p className="kicker lime">Santa v. {v.result.dogName} · Free preview</p>
        <h1 className="display" style={{ marginBottom: 18 }}>
          The trial <span className="it">film.</span>
        </h1>
        {sp.cancelled && (
          <div className="notice" role="status" style={{ color: "var(--green)" }}>
            Checkout cancelled — nothing was charged. Your free preview is right here.
          </div>
        )}
        <div className="player-wrap">
          <TrialStage caseId={id} initial={initial} title={`Trial film: Santa v. ${v.result.dogName}`} captions={r ? `/api/own/${id}/r/${r.id}/captions` : undefined} retry={retryTrialRender.bind(null, id)} />
        </div>
        <p className="lead" style={{ marginTop: 0 }}>
          Watch all 10 seconds for free. Take the vertical video with you for {formatUsd(PRODUCTS.film.amountCents)}.
        </p>
        <div className="dock">
          {paid ? (
            <Link className="btn lime" href={`/c/${id}/delivered`}>
              Download my film <Icon name="download" size={24} />
            </Link>
          ) : (
            <Link className="btn lime" href={`/c/${id}/checkout`}>
              Get the video · {formatUsd(PRODUCTS.film.amountCents)} <Icon name="download" size={24} />
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
