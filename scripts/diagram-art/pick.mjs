// The shapes under points of an SVG, top first: node pick.mjs in.svg '{"aorta":[160,130],...}'
import { chromium } from "/Users/artorash/dev/fullstack-projects/portfelim/promo-2026-10/node_modules/playwright-core/index.mjs";
import { readFileSync } from "node:fs";
const [src, ptsJson] = process.argv.slice(2);
const pts = JSON.parse(ptsJson);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1400, height: 1400 } });
const svg = readFileSync(src, "utf8").replace(/<svg([^>]*) width="[\d.]+" height="[\d.]+"/, '<svg$1 width="WPX" height="HPX"');
const [, w, h] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
await p.setContent(`<body style="margin:0">${svg.replace("WPX", w).replace("HPX", h)}</body>`);
const res = await p.evaluate((pts) => {
  const svg = document.querySelector("svg");
  let i = 0;
  for (const el of svg.querySelectorAll("path,rect,ellipse,circle,polygon,polyline,line,text,use,image")) el.setAttribute("data-k", String(i++));
  const out = {};
  for (const [name, [x, y]] of Object.entries(pts)) {
    out[name] = document.elementsFromPoint(x, y).filter((e) => e.dataset.k).map((e) => `${e.dataset.k}:${getComputedStyle(e).fill.replace(/rgb\((\d+), (\d+), (\d+)\)/, "rgb($1,$2,$3)").replace(/url\("#([^"]+)"\)/, "url:$1")}`);
  }
  return out;
}, pts);
for (const [n, v] of Object.entries(res)) console.log(n.padEnd(20), v.join("  "));
await b.close();
