// A grid over an SVG (every 25 units, numbered every 50) to read coordinates: node grid.mjs in.svg out.png
import { Resvg } from "/Users/artorash/dev/fullstack-projects/portfelim/frontend/node_modules/@resvg/resvg-js/index.js";
import { readFileSync, writeFileSync } from "node:fs";
const [src, out] = process.argv.slice(2);
let s = readFileSync(src, "utf8");
const [, w, h] = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
let g = "";
for (let x = 0; x <= w; x += 25) g += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${x % 50 ? "#0003" : "#0007"}" stroke-width="0.6"/>` + (x % 50 ? "" : `<text x="${x + 1}" y="9" font-size="8" fill="#000">${x}</text>`);
for (let y = 0; y <= h; y += 25) g += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${y % 50 ? "#0003" : "#0007"}" stroke-width="0.6"/>` + (y % 50 ? "" : `<text x="1" y="${y - 1}" font-size="8" fill="#000">${y}</text>`);
s = s.replace(/<\/svg>\s*$/, g + "</svg>");
writeFileSync(out, new Resvg(s, { fitTo: { mode: "width", value: w * 2 }, background: "#fff", font: { loadSystemFonts: true } }).render().asPng());
