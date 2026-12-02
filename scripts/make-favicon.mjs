// Builds src/app/favicon.ico from the court stamp (assets/render/seal.png), so the browser tab
// matches the logo. Multi-size ICO with PNG-compressed frames (supported since Vista/modern browsers).
//   npx tsx scripts/make-favicon.mjs
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const src = path.join(process.cwd(), "assets", "render", "seal.png");
const out = path.join(process.cwd(), "src", "app", "favicon.ico");
const sizes = [16, 32, 48];

const pngs = await Promise.all(sizes.map((s) => sharp(src).resize(s, s).png().toBuffer()));

const n = sizes.length;
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type = icon
header.writeUInt16LE(n, 4); // count

let offset = 6 + 16 * n;
const dirEntries = [];
for (let i = 0; i < n; i++) {
  const s = sizes[i];
  const png = pngs[i];
  const e = Buffer.alloc(16);
  e.writeUInt8(s === 256 ? 0 : s, 0); // width
  e.writeUInt8(s === 256 ? 0 : s, 1); // height
  e.writeUInt8(0, 2); // color count
  e.writeUInt8(0, 3); // reserved
  e.writeUInt16LE(1, 4); // planes
  e.writeUInt16LE(32, 6); // bit depth
  e.writeUInt32LE(png.length, 8); // bytes in resource
  e.writeUInt32LE(offset, 12); // offset
  offset += png.length;
  dirEntries.push(e);
}
fs.writeFileSync(out, Buffer.concat([header, ...dirEntries, ...pngs]));
console.log("wrote", out, sizes);
