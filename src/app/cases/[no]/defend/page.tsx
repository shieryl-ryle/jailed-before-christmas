import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { getPublicCase } from "@/lib/cases";
import { displayCaseNo } from "@/lib/ids";
import { getPetition, petitionTokenOk } from "@/lib/petitions";
import { petitionToken } from "@/lib/session";
import { DefenseForm } from "./DefenseForm";
import { juryClosed, petitionsOpen } from "@/lib/final";

export const metadata = { title: "Take the stand", robots: { index: false } };

export default async function DefendPage({ params, searchParams }: { params: Promise<{ no: string }>; searchParams: Promise<{ edit?: string }> }) {
  const { no } = await params;
  const sp = await searchParams;
  const pc = await getPublicCase(no);
  if (!pc) notFound();
  let edit = sp.edit ? await getPetition(sp.edit) : undefined;
  if (edit && (edit.case_id !== pc.id || !petitionTokenOk(edit, await petitionToken(edit.id)) || !["draft", "pending_payment"].includes(edit.status))) edit = undefined;

  return (
    <>
      <SiteHeader action={{ label: "Back to jury", href: `/cases/${pc.public_no}/jury`, icon: "arrow-left" }} />
      <main className="screen">
        <p className="kicker">Defense petition · {displayCaseNo(pc.public_no)}</p>
        <h1 className="display">Take the <span className="it">stand.</span></h1>
        <div className="mini-case">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/public/${pc.public_no}/thumb`} alt="" />
          <span>
            <b>For {pc.dog_name}</b>
            <span className="muted">{pc.verdict.charge}</span>
          </span>
        </div>
        {petitionsOpen(pc) ? (
          <DefenseForm
            no={pc.public_no}
            editId={edit?.id ?? null}
            args={pc.verdict.petitionArgs.map(({ id, title, sub }) => ({ id, title, sub }))}
            defaultArg={edit?.argument_id ?? pc.verdict.petitionArgs[0].id}
            defaultName={edit?.display_name ?? ""}
          />
        ) : (
          <>
            <p className="lead">{juryClosed() ? <>Santa has made his final ruling on {pc.dog_name}&apos;s case. Petitions are closed.</> : <>{pc.dog_name}&apos;s owner isn&apos;t accepting petitions right now. Your free vote still counts.</>}</p>
            <div className="dock">
              <Link className="btn dark" href={`/cases/${pc.public_no}`}>Back to the case <Icon name="arrow-left" size={22} /></Link>
            </div>
          </>
        )}
      </main>
    </>
  );
}
