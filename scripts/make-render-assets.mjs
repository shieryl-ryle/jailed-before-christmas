// Regenerates assets/render/*.png (rasterised brand marks used by the FFmpeg renderer).
import { chromium } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";
const fontUrl = "data:font/ttf;base64," + fs.readFileSync(path.resolve("assets/fonts/SpaceMono-Regular.ttf")).toString("base64");
const paw = `<g fill="#B93324"><ellipse cx="5.2" cy="10.2" rx="2.1" ry="2.6" transform="rotate(-18 5.2 10.2)"/><ellipse cx="9.3" cy="6" rx="2.2" ry="2.8" transform="rotate(-6 9.3 6)"/><ellipse cx="14.7" cy="6" rx="2.2" ry="2.8" transform="rotate(6 14.7 6)"/><ellipse cx="18.8" cy="10.2" rx="2.1" ry="2.6" transform="rotate(18 18.8 10.2)"/><path d="M12 11.2c-2.6 0-5.6 3.4-5.6 6 0 1.8 1.4 2.8 3 2.8 1.1 0 1.7-.5 2.6-.5s1.5.5 2.6.5c1.6 0 3-1 3-2.8 0-2.6-3-6-5.6-6z"/></g>`;
const seal = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 120 120"><defs><path id="t" d="M 22 60 A 38 38 0 0 1 98 60"/><path id="b" d="M 98 60 A 38 38 0 0 1 22 60"/></defs>
<circle cx="60" cy="60" r="58" fill="#FFF9E8"/><circle cx="60" cy="60" r="53" fill="none" stroke="#B93324" stroke-width="3.2" stroke-dasharray="1.1 2.1"/><circle cx="60" cy="60" r="49" fill="none" stroke="#B93324" stroke-width="1"/><circle cx="60" cy="60" r="25" fill="none" stroke="#B93324" stroke-width="1"/>
<text fill="#B93324" font-family="SM" font-size="10.5" letter-spacing="2.2"><textPath href="#t" startOffset="50%" text-anchor="middle">NORTH POLE</textPath></text>
<text fill="#B93324" font-family="SM" font-size="10.5" letter-spacing="2.2"><textPath href="#b" startOffset="50%" text-anchor="middle">PET COURT</textPath></text>
<g transform="translate(48 48)">${paw}</g></svg>`;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 600, height: 600 } });
await p.setContent(`<html><head><style>@font-face{font-family:SM;src:url(${fontUrl})}html,body{margin:0;background:transparent}</style></head><body>${seal}</body></html>`);
await p.evaluate(() => document.fonts.ready);
await p.locator("svg").screenshot({ path: "assets/render/seal.png", omitBackground: true });
await b.close(); console.log("ok");
