import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { ownedCase } from "@/lib/session";
import { caseLabel, getVerdict } from "@/lib/cases";
import { displayCaseNo } from "@/lib/ids";
import { RulingBody } from "@/components/ruling";
import { VerdictReveal } from "@/components/VerdictReveal";

export const metadata = { title: "Santa's ruling", robots: { index: false } };

export default async function VerdictPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  const v = await getVerdict(c.current_verdict_id);
  if (!v) redirect(`/c/${id}/q/1`);
  return (
    <>
      <SiteHeader action={{ label: "Free verdict", href: `/c/${id}/verdict`, icon: "doc" }} />
      <main className="screen">
        <VerdictReveal verdictId={v.id}>
          <RulingBody
            caseNo={displayCaseNo(caseLabel(c))}
            verdict={v.result}
            photo={c.portrait_media_id ? `/api/own/${id}/m/${c.portrait_media_id}/thumb` : undefined}
          />
        </VerdictReveal>
        <div className="dock">
          <Link className="btn dark" href={`/c/${id}/trial`}>
            Play the 10-second trial <Icon name="play" size={24} />
          </Link>
          <Link className="textlink center small" href={`/c/${id}/q/1`}>Change my answers</Link>
        </div>
      </main>
    </>
  );
}

