/* eslint-disable @typescript-eslint/no-require-imports */
// Design QA: side-by-side PDF page (left) vs implementation screenshot (right).
// Usage: node scripts/compare-screens.cjs <pdfPagesDir with hpNN.png> <outDir>
const sharp = require("sharp");
const [pdfDir, out] = process.argv.slice(2);
const shots = require("node:path").join(process.env.PW_OUT || require("node:path").join(require("node:os").tmpdir(), "jbc-test-results"), "screens");
(async () => {
  for (let i = 1; i <= 18; i++) {
    const n = String(i).padStart(2, "0");
    const a = await sharp(`${pdfDir}/hp${n}.png`).resize(725, 1567, { fit: "cover", position: "top" }).toBuffer();
    const b = await sharp(`${shots}/p${n}.png`).resize(725, 1567, { fit: "contain", position: "top", background: "#888" }).toBuffer();
    const both = await sharp({ create: { width: 1470, height: 1567, channels: 3, background: "#888" } })
      .composite([{ input: a, left: 0, top: 0 }, { input: b, left: 745, top: 0 }]).png().toBuffer();
    await sharp(both).resize(980).png().toFile(`${out}/c${n}.png`);
  }
})();
