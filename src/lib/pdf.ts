import fs from "node:fs/promises";
import path from "node:path";
import { PDFDocument, rgb, degrees, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { config } from "./config";
import type { PetitionDoc } from "./petitions";

const C = {
  paper: rgb(0xf5 / 255, 0xed / 255, 0xd6 / 255),
  cream: rgb(0xff / 255, 0xf9 / 255, 0xe8 / 255),
  green: rgb(0x13 / 255, 0x3d / 255, 0x32 / 255),
  red: rgb(0xb9 / 255, 0x33 / 255, 0x24 / 255),
  rule: rgb(0xa7 / 255, 0xac / 255, 0x98 / 255),
  muted: rgb(0x5b / 255, 0x66 / 255, 0x5d / 255),
};

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const tryLine = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(tryLine, size) > width && line) {
      lines.push(line);
      line = w;
    } else line = tryLine;
  }
  if (line) lines.push(line);
  return lines;
}

function courthouse(page: PDFPage, x: number, y: number, s: number) {
  const g = C.green;
  page.drawLine({ start: { x, y: y + 8 * s }, end: { x: x + 7 * s, y: y + 11.5 * s }, thickness: 1.1, color: g });
  page.drawLine({ start: { x: x + 7 * s, y: y + 11.5 * s }, end: { x: x + 14 * s, y: y + 8 * s }, thickness: 1.1, color: g });
  page.drawLine({ start: { x, y: y + 7.6 * s }, end: { x: x + 14 * s, y: y + 7.6 * s }, thickness: 1.1, color: g });
  for (const cx of [1.6, 5, 9, 12.4]) page.drawLine({ start: { x: x + cx * s, y: y + 7.4 * s }, end: { x: x + cx * s, y: y + 1.6 * s }, thickness: 1.1, color: g });
  page.drawLine({ start: { x, y: y + s }, end: { x: x + 14 * s, y: y + s }, thickness: 1.1, color: g });
  page.drawLine({ start: { x: x - s * 0.5, y }, end: { x: x + 14.5 * s, y }, thickness: 1.1, color: g });
}

/** Printable petition — same wording the buyer approved in the preview. */
export async function renderPetitionPdf(doc: PetitionDoc, opts: { status: "DRAFT" | "FILED"; filedAt?: Date }) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const f = (n: string) => fs.readFile(path.join(config.fontsDir, n));
  const serif = await pdf.embedFont(await f("InstrumentSerif-Regular.ttf"), { subset: true });
  const serifIt = await pdf.embedFont(await f("InstrumentSerif-Italic.ttf"), { subset: true });
  const mono = await pdf.embedFont(await f("SpaceMono-Regular.ttf"), { subset: true });
  const sig = await pdf.embedFont(await f("Fondamento-Italic.ttf"), { subset: true });
  const seal = await pdf.embedPng(await fs.readFile(path.join(process.cwd(), "assets", "render", "seal.png")));

  pdf.setTitle(`In defense of ${doc.dogName} — ${doc.caseNo}`);
  pdf.setAuthor(doc.signer);
  pdf.setSubject(`${doc.court} · ${doc.argumentTitle}`);
  pdf.setCreator("Jailed before Christmas");

  const W = 420;
  const H = 595;
  const page = pdf.addPage([W, H]);
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C.cream });
  const m = 28;
  page.drawRectangle({ x: m + 4, y: m - 4, width: W - 2 * m, height: H - 2 * m, color: rgb(0.86, 0.84, 0.76) });
  page.drawRectangle({ x: m, y: m, width: W - 2 * m, height: H - 2 * m, color: C.paper, borderColor: C.rule, borderWidth: 1 });

  const left = m + 26;
  const inner = W - 2 * (m + 26);
  let y = H - m - 40;
  courthouse(page, left, y - 2, 1.1);
  page.drawText("NORTH POLE PET COURT", { x: left + 22, y, size: 7.5, font: mono, color: C.green });

  // stamp
  const stampW = mono.widthOfTextAtSize(opts.status, 11) + 16;
  page.drawRectangle({
    x: W - m - 26 - stampW, y: y - 8, width: stampW, height: 22, borderColor: C.red, borderWidth: 1.4, rotate: degrees(5),
  });
  page.drawText(opts.status, { x: W - m - 26 - stampW + 8, y: y - 1, size: 11, font: mono, color: C.red, rotate: degrees(5) });

  y -= 44;
  page.drawText("In defense ", { x: left, y, size: 30, font: serif, color: C.green });
  const w1 = serif.widthOfTextAtSize("In defense ", 30);
  const ofName = `of ${doc.dogName}`;
  const ofSize = w1 + serifIt.widthOfTextAtSize(ofName, 30) > inner ? 22 : 30;
  page.drawText(ofName, { x: left + w1, y, size: ofSize, font: serifIt, color: C.green });

  y -= 18;
  const caseLine = `CASE ${doc.caseNo.replace("-", "–")} · ${doc.argumentTitle.toUpperCase()}`;
  page.drawText(caseLine, { x: left, y, size: 6.6, font: mono, color: C.muted });
  y -= 12;
  page.drawText(`${doc.court.toUpperCase()} · CHARGE: ${doc.charge.toUpperCase()}`.slice(0, 80), {
    x: left, y, size: 6.6, font: mono, color: C.muted,
  });

  y -= 34;
  page.drawText(doc.salutation, { x: left, y, size: 19, font: serif, color: C.green });
  y -= 30;
  for (const para of [doc.body, doc.request]) {
    for (const line of wrap(para, serif, 17.5, inner)) {
      page.drawText(line, { x: left, y, size: 17.5, font: serif, color: C.green });
      y -= 21;
    }
    y -= 9;
  }
  y -= 12;
  page.drawText(doc.signer, { x: left, y: y - 6, size: 30, font: sig, color: C.green });
  page.drawImage(seal, { x: W - m - 26 - 66, y: y - 44, width: 66, height: 66 });
  y -= 46;
  page.drawLine({ start: { x: left, y }, end: { x: left + 160, y }, thickness: 0.6, color: C.rule });
  page.drawText("SIGNED, FOR THE DEFENSE", { x: left, y: y - 12, size: 6.4, font: mono, color: C.muted });

  const foot = opts.status === "FILED"
    ? `Filed ${opts.filedAt?.toISOString().slice(0, 10) ?? ""} · Petitions add 0 votes. A fictional, just-for-fun court.`
    : "Draft · Petitions add 0 votes. A fictional, just-for-fun court.";
  page.drawText(foot, { x: left, y: m + 14, size: 6.2, font: mono, color: C.muted });
  return Buffer.from(await pdf.save());
}
