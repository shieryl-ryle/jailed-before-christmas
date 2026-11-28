import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Headline, SiteHeader } from "@/components/chrome";
import { ownedCase } from "@/lib/session";
import { getMedia } from "@/lib/cases";
import { StatementForm } from "./StatementForm";

export const metadata: Metadata = { title: "Owner's statement", robots: { index: false } };

export default async function StatementPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ incomplete?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  const [p, v] = await Promise.all([getMedia(c.portrait_media_id), getMedia(c.clip_media_id)]);
  return (
    <>
      <SiteHeader action={{ label: "Pet court", href: "/court", icon: "arrow-up-right" }} />
      <main className="screen">
        <p className="kicker">Owner&apos;s statement</p>
        <Headline upper="Name the" italic="suspect." />
        <p className="lead">Five questions help Santa pick the perfect charge from hundreds on his naughty list.</p>
        <StatementForm
          caseId={id}
          demo={c.is_demo}
          dogName={c.dog_name}
          clue={c.clue}
          incomplete={!!sp.incomplete}
          pronounLabel={c.is_demo ? "One word or phrase that sums him up" : "One word or phrase that sums them up"}
          portrait={p?.status === "ready" ? { id: p.id, thumb: `/api/own/${id}/m/${p.id}/thumb` } : {}}
          clip={v?.status === "ready" ? { id: v.id, thumb: `/api/own/${id}/m/${v.id}/poster`, durationMs: v.duration_ms, hasAudio: v.has_audio } : {}}
        />
      </main>
    </>
  );
}
