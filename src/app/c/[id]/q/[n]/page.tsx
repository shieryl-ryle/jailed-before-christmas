import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { GavelGlyph, Icon } from "@/components/marks";
import { ownedCase } from "@/lib/session";
import { QUESTIONS, questionText } from "@/lib/questions";
import { saveAnswer } from "@/app/actions";

export const metadata = { title: "Case intake", robots: { index: false } };

export default async function QuestionPage({ params, searchParams }: { params: Promise<{ id: string; n: string }>; searchParams: Promise<{ missing?: string }> }) {
  const { id, n: nStr } = await params;
  const sp = await searchParams;
  const n = Number(nStr);
  if (!(n >= 1 && n <= 5)) notFound();
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  if (!c.dog_name.trim()) redirect(`/c/${id}/statement?incomplete=1`);
  const q = QUESTIONS[n - 1];
  const t = questionText(q, c.dog_name, c.is_demo);
  const selected = c.answers[q.key];
  const last = n === 5;

  return (
    <>
      <SiteHeader action={{ label: "Case intake", href: `/c/${id}/statement`, icon: "arrow-left" }} />
      <main className="screen">
        <div className="row between">
          <b style={{ fontSize: 15.5 }}>{c.dog_name}&apos;s personality</b>
          <span className="mono small">{n} OF 5</span>
        </div>
        <div className="progress" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <i key={i} className={i < n ? "done" : i === n ? "now" : ""} />
          ))}
        </div>
        <div className="illus" style={{ background: q.artBg }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={q.art} alt="" />
        </div>
        <form action={saveAnswer.bind(null, id, n)} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <p className="kicker" id="q-kicker">{q.kicker}</p>
          <h1 className="display sm" id="q-title" style={{ marginBottom: 22 }}>
            {t.head}
            <span className="it block">{t.tail}</span>
          </h1>
          {sp.missing && <p className="form-error" role="alert" style={{ marginTop: -10, marginBottom: 12 }}>Pick one answer to continue.</p>}
          <fieldset className="choices" aria-labelledby="q-kicker q-title">
            {t.choices.map((ch) => (
              <label key={ch.id} className="choice">
                <input type="radio" name="choice" value={ch.id} defaultChecked={selected === ch.id} />
                <span className="letter" aria-hidden="true">{ch.id}</span>
                <span className="txt">{ch.text}</span>
                <span className="dot" aria-hidden="true">
                  <Icon name="check" size={12} />
                </span>
              </label>
            ))}
          </fieldset>
          <div className="dock">
            <div className="nav-pair">
              <button className="back-link" type="submit" name="dir" value="back">
                <Icon name="arrow-left" size={22} /> Back
              </button>
              <button className="btn" type="submit" name="dir" value="next">
                {last ? "Reveal Santa’s verdict" : "Next question"}
                {last ? <GavelGlyph width={26} height={26} /> : <Icon name="arrow-right" size={24} />}
              </button>
            </div>
          </div>
        </form>
      </main>
    </>
  );
}
