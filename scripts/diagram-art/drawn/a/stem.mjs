import { writeFileSync } from "node:fs";
import { rng, f, smooth, blob, svgDoc, radial, linear } from "./lib.mjs";

const W = 460, H = 460, C = 230;
const R = rng(5);
// radii, outside in
const rSkin = 216, rCork = 212, rCortex = 197, rBast = 179, rCamb = 151, rCambIn = 147, rings = [147, 111, 74], rPith = 36;
let defs = "", body = "";
const pt = (r, a) => [C + r * Math.cos(a), C + r * Math.sin(a)];
const ring = (ro, ri) => {
  // annulus path (even-odd)
  return `M${C + ro} ${C}A${ro} ${ro} 0 1 0 ${C - ro} ${C}A${ro} ${ro} 0 1 0 ${C + ro} ${C}ZM${C + ri} ${C}A${ri} ${ri} 0 1 1 ${C - ri} ${C}A${ri} ${ri} 0 1 1 ${C + ri} ${C}Z`;
};
const wobbly = (r, amp, n, seed) => {
  const q = rng(seed), pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; pts.push(pt(r + (q() - 0.5) * 2 * amp, a)); }
  return smooth(pts);
};

// Wood: each ring light early wood → dark late wood (userSpace radial gradient)
const wstops = [];
const rr = [rPith, ...rings.slice().reverse()]; // 36, 74, 111, 147
for (let i = 0; i < 3; i++) {
  const a = rr[i] / rCambIn, b = rr[i + 1] / rCambIn;
  wstops.push([a, "#f8e9bd"], [a + (b - a) * 0.55, "#f1d99d"], [b - (b - a) * 0.12, "#dcb36a"], [b - 0.002, "#c99a50"]);
}
defs += radial("wood", wstops, `gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${rCambIn}"`);
defs += radial("cork", [[0, "#8f5a32"], [0.5, "#a86c3e"], [1, "#7c4a28"]], `gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${rCork}" fx="${C}" fy="${C}"`.replace(`r="${rCork}"`, `r="${rCork}"`));
defs += radial("corkRing", [[rCortex / rCork, "#9a6034"], [0.97, "#b47a48"], [1, "#8a5430"]], `gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${rCork}"`);
defs += radial("cortex", [[rBast / rCortex, "#86c25a"], [1, "#a4d679"]], `gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${rCortex}"`);
defs += radial("bast", [[rCamb / rBast, "#d9c07a"], [1, "#e6d396"]], `gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${rBast}"`);
defs += radial("pith", [[0, "#fffaf0"], [1, "#f3e8cc"]], `gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${rPith}"`);
defs += radial("shade", [[0, "#000", 0], [0.8, "#000", 0], [1, "#000", 0.08]], `gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${rSkin}"`);
defs += `<clipPath id="cPith"><circle cx="${C}" cy="${C}" r="${rPith}"/></clipPath>`;
defs += `<clipPath id="cCortex"><path d="${ring(rCortex, rBast)}" clip-rule="evenodd"/></clipPath>`;
defs += `<clipPath id="cCork"><path d="${ring(rCork, rCortex)}" clip-rule="evenodd"/></clipPath>`;
defs += `<clipPath id="cWood"><path d="${ring(rCambIn, rPith)}" clip-rule="evenodd"/></clipPath>`;

const line = "#5b4526";
// outer skin + cork
const outer = wobbly(rSkin, 0.45, 40, 1);
body += `<path d="${outer}" fill="#cbd98f" stroke="#4a3a20" stroke-width="1.1"/>`;
body += `<path d="${wobbly(rCork, 0.35, 40, 2)}" fill="url(#corkRing)" stroke="${line}" stroke-width="0.7"/>`;
// cork cells: concentric rows + radial walls
{
  let g = `<g clip-path="url(#cCork)" fill="none" stroke="#5e3518" stroke-opacity="0.45" stroke-width="0.5">`;
  for (const r of [200.5, 204, 207.5]) g += `<circle cx="${C}" cy="${C}" r="${r}"/>`;
  const q = rng(3);
  let d = "";
  for (const [r0, r1] of [[197, 200.5], [200.5, 204], [204, 207.5], [207.5, 212]]) {
    const n = Math.round(2 * Math.PI * r0 / 7);
    const off = q();
    for (let i = 0; i < n; i++) { const a = ((i + off) / n) * 6.2832; const [x0, y0] = pt(r0, a), [x1, y1] = pt(r1, a); d += `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`; }
  }
  g += `<path d="${d}"/></g>`;
  body += g;
}
// cortex (green) with soft parenchyma cells
body += `<circle cx="${C}" cy="${C}" r="${rCortex}" fill="url(#cortex)" stroke="${line}" stroke-width="0.7"/>`;
{
  let g = `<g clip-path="url(#cCortex)">`;
  const q = rng(4);
  for (const [r, s] of [[183, 6.6], [189.5, 6.2], [195, 5.4]]) {
    const n = Math.round(2 * Math.PI * r / s), off = q();
    for (let i = 0; i < n; i++) {
      const a = ((i + off + (q() - 0.5) * 0.2) / n) * 6.2832; const [x, y] = pt(r + (q() - 0.5) * 0.8, a);
      g += `<path d="${blob(q, x, y, s * 0.42, s * 0.42, 6, 0.12, a)}" fill="#b9e08f" fill-opacity="0.8" stroke="#5f9a3a" stroke-opacity="0.5" stroke-width="0.4"/>`;
      if (q() < 0.5) g += `<circle cx="${f(x + (q() - 0.5) * 2)}" cy="${f(y + (q() - 0.5) * 2)}" r="0.7" fill="#3f8a2a" fill-opacity="0.7"/>`;
    }
  }
  body += g + `</g>`;
}
// bast (phloem) with hard-bast bands and dilated ray wedges
body += `<circle cx="${C}" cy="${C}" r="${rBast}" fill="url(#bast)" stroke="${line}" stroke-width="0.7"/>`;
const NR = 14; // primary rays
const rayA = Array.from({ length: NR }, (_, i) => (i / NR) * 6.2832 + 0.11);
{
  let d = "";
  for (const r of [157, 164, 171]) d += `M${C + r} ${C}A${r} ${r} 0 1 0 ${C - r} ${C}A${r} ${r} 0 1 0 ${C + r} ${C}`;
  body += `<path d="${d}" fill="none" stroke="#b9934a" stroke-width="3.2" stroke-opacity="0.75"/>`;
  body += `<path d="${d}" fill="none" stroke="#a37d38" stroke-width="0.5" stroke-dasharray="1.2 1.6" stroke-opacity="0.8"/>`;
  // wedges: narrow at cambium, wide at the cortex
  let w = "";
  for (const a of rayA) {
    const h0 = 0.012, h1 = 0.14;
    const p = [pt(rCamb, a - h0), pt(rCamb + 6, a - h0 * 1.6), pt(rBast - 0.5, a - h1), pt(rBast - 0.5, a + h1), pt(rCamb + 6, a + h0 * 1.6), pt(rCamb, a + h0)];
    w += `M${f(p[0][0])} ${f(p[0][1])}Q${f(p[1][0])} ${f(p[1][1])} ${f(p[2][0])} ${f(p[2][1])}A${rBast} ${rBast} 0 0 1 ${f(p[3][0])} ${f(p[3][1])}Q${f(p[4][0])} ${f(p[4][1])} ${f(p[5][0])} ${f(p[5][1])}Z`;
  }
  body += `<path d="${w}" fill="#f6edd0" stroke="#a8884c" stroke-width="0.5"/>`;
}
// cambium
body += `<circle cx="${C}" cy="${C}" r="${rCamb}" fill="#5cb83a" stroke="#2f6e1c" stroke-width="0.6"/>`;
// wood
body += `<circle cx="${C}" cy="${C}" r="${rCambIn}" fill="url(#wood)" stroke="#2f6e1c" stroke-width="0.6"/>`;
for (const r of rings.slice(1)) body += `<circle cx="${C}" cy="${C}" r="${r}" fill="none" stroke="#9c7135" stroke-width="0.6" stroke-opacity="0.8"/>`;
// vessels in the early wood of each ring
{
  const q = rng(8);
  let g = `<g clip-path="url(#cWood)">`;
  for (let i = 0; i < 3; i++) {
    const a0 = rr[i], a1 = rr[i + 1];
    const n = Math.round((a1 * a1 - a0 * a0) * 0.012);
    for (let k = 0; k < n; k++) {
      const r = a0 + 2.5 + q() * (a1 - a0) * 0.6, a = q() * 6.2832;
      if (rayA.some((ra) => Math.abs(Math.atan2(Math.sin(a - ra), Math.cos(a - ra))) * r < 3)) continue;
      const [x, y] = pt(r, a), s = 0.9 + q() * 0.8;
      g += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s * 1.1)}" ry="${f(s)}" transform="rotate(${f(a * 57.3)} ${f(x)} ${f(y)})" fill="#fffaf0" stroke="#b08a4a" stroke-width="0.4"/>`;
    }
  }
  body += g + `</g>`;
}
// medullary rays: primary from the pith, secondary from the 2nd/3rd ring
{
  let d = "";
  for (const a of rayA) { const [x0, y0] = pt(rPith - 1, a), [x1, y1] = pt(rCamb + 1, a); d += `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`; }
  let d2 = "";
  for (let i = 0; i < NR; i++) {
    const a = rayA[i] + Math.PI / NR, start = i % 2 ? rings[2] : rings[1];
    const [x0, y0] = pt(start, a), [x1, y1] = pt(rCamb + 1, a); d2 += `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`;
  }
  body += `<path d="${d}" stroke="#a37b3e" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="${d}" stroke="#fbf3dc" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
  body += `<path d="${d2}" stroke="#a37b3e" stroke-width="1.8" stroke-linecap="round" fill="none" stroke-opacity="0.8"/><path d="${d2}" stroke="#fbf3dc" stroke-width="1" stroke-linecap="round" fill="none"/>`;
}
// pith: large rounded parenchyma cells
body += `<circle cx="${C}" cy="${C}" r="${rPith}" fill="#efe2c2"/>`;
{
  const q = rng(9);
  let g = `<g clip-path="url(#cPith)">`;
  const s = 8.4;
  for (let row = -6; row <= 6; row++) for (let col = -6; col <= 6; col++) {
    const x = C + col * s + (row % 2 ? s / 2 : 0) + (q() - 0.5) * 1.6, y = C + row * s * 0.87 + (q() - 0.5) * 1.6;
    if (Math.hypot(x - C, y - C) > rPith + 5) continue;
    g += `<path d="${blob(q, x, y, s * 0.46, s * 0.44, 6, 0.1, q() * 3)}" fill="url(#pith)" stroke="#cdb886" stroke-width="0.5"/>`;
  }
  body += g + `</g><circle cx="${C}" cy="${C}" r="${rPith}" fill="none" stroke="#a37b3e" stroke-width="0.8"/>`;
}
// gentle edge shading to round it
body += `<circle cx="${C}" cy="${C}" r="${rSkin}" fill="url(#shade)"/>`;

writeFileSync(process.argv[2], svgDoc(W, H, defs, body));
