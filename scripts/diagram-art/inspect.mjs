// Lists every drawn leaf of an SVG with its box in the root's units: node inspect.mjs file.svg out.json
import { chromium } from "/Users/artorash/dev/fullstack-projects/portfelim/promo-2026-10/node_modules/playwright-core/index.mjs";
import { readFileSync, writeFileSync } from "node:fs";
const [src, out] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage();
await p.setContent(`<!doctype html><body style="margin:0">${readFileSync(src, "utf8").replace(/<\?xml[^>]*>/, "").replace(/<!DOCTYPE[^>]*>/i, "")}</body>`);
const res = await p.evaluate(() => {
  const svg = document.querySelector("svg");
  const root = svg.getScreenCTM().inverse();
  const out = [];
  let i = 0;
  for (const el of svg.querySelectorAll("path,rect,ellipse,circle,polygon,polyline,line,text,use,image")) {
    el.setAttribute("data-k", String(i));
    if (el.closest("defs,marker,clipPath,mask,pattern,symbol,linearGradient,radialGradient")) { i++; continue; }
    let box = null;
    try {
      const r = el.getBoundingClientRect();
      const a = new DOMPoint(r.left, r.top).matrixTransform(root), c = new DOMPoint(r.right, r.bottom).matrixTransform(root);
      box = [a.x, a.y, c.x, c.y].map((v) => Math.round(v * 10) / 10);
    } catch {}
    const cs = getComputedStyle(el);
    const anc = [];
    for (let e = el.parentElement; e && e !== svg; e = e.parentElement) anc.push(e.id || e.tagName);
    out.push({ k: i, tag: el.tagName, id: el.id, fill: cs.fill, stroke: cs.stroke, vis: cs.display !== "none" && cs.visibility !== "hidden" && el.getBoundingClientRect().width > 0, box, anc: anc.join("<") });
    i++;
  }
  return out;
});
writeFileSync(out, JSON.stringify(res));
console.log(res.length, "elements");
await b.close();
