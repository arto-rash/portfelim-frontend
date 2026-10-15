import { writeFileSync } from "node:fs";
import { cr, sample, offset, every, poly, lerp, pol, deg, rayHit, tube, svgDoc, f } from "./lib.mjs";

const W = 460, H = 500;
// Kidney outline, clockwise from top; hilum notch on the right
const outline = [
  [205, 22], [272, 34], [322, 72], [350, 128], [354, 178], [338, 205], [318, 222], [312, 250], [316, 280], [334, 300],
  [350, 330], [350, 385], [326, 438], [276, 474], [205, 484], [138, 470], [86, 430], [54, 368], [44, 290], [48, 200], [70, 118], [112, 60], [160, 30],
];
const out = sample(outline, true, 14);
const cortexPoly = offset(out, 6); // inside the capsule
const C = [286, 252]; // centre of the sinus

// pyramids: apex angle list (pointing from C outward)
const angs = [180, -146, 146, -111, 111, -76, 76].map(deg);
const cortexT = 46;
const pyramids = [];
for (const a of angs) {
  const r1 = Math.abs(Math.abs(a) - Math.PI) < 0.01 ? 92 : 86; // apex (papilla) distance from C
  const half = deg(Math.abs(a) > deg(100) ? 12 : 11);
  const base = [];
  const N = 10;
  for (let k = 0; k <= N; k++) {
    const t = a - half + 2 * half * k / N;
    const rb = rayHit(C, t, cortexPoly) - cortexT - 4 * Math.sin(Math.PI * k / N) * 0;
    base.push(pol(C, rb + 5 * Math.sin(Math.PI * k / N), t));
  }
  const apex = pol(C, r1, a);
  const pl = pol(C, r1 + 9, a - deg(6.5)), pr = pol(C, r1 + 9, a + deg(6.5));
  const ml = lerp(pl, base[0], 0.45), mr = lerp(pr, base[N], 0.45);
  const shape = [apex, pr, mr, base[N], ...base.slice(1, N).reverse(), base[0], ml, pl];
  pyramids.push({ a, r1, half, apex, base, shape });
}

const defs = `
<radialGradient id="cortex" cx="${C[0]}" cy="${C[1]}" r="270" gradientUnits="userSpaceOnUse"><stop offset="0.35" stop-color="#f2b08e"/><stop offset="1" stop-color="#dd7c62"/></radialGradient>
<radialGradient id="pyr" cx="0.5" cy="0.5" r="0.65"><stop offset="0" stop-color="#c9545a"/><stop offset="1" stop-color="#9a3042"/></radialGradient>
<radialGradient id="caps" cx="${C[0]}" cy="${C[1]}" r="280" gradientUnits="userSpaceOnUse"><stop offset="0.6" stop-color="#fbeee6"/><stop offset="1" stop-color="#ecd2c4"/></radialGradient>
<radialGradient id="uro" cx="${C[0] + 15}" cy="${C[1]}" r="110" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fffbe2"/><stop offset="1" stop-color="#f5df8c"/></radialGradient>
<radialGradient id="fat" cx="${C[0]}" cy="${C[1]}" r="110" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fcefd9"/><stop offset="1" stop-color="#f4d9b0"/></radialGradient>
`;

let b = "";
// capsule + cortex
b += `<path d="${cr(every(out, 2))}" fill="url(#caps)" stroke="#7d3a2c" stroke-width="1.6"/>`;
b += `<path d="${cr(every(cortexPoly, 2))}" fill="url(#cortex)" stroke="#c0675a" stroke-width="0.8"/>`;

// renal sinus fat
const sin = [[334, 196], [300, 176], [252, 172], [214, 196], [198, 252], [214, 308], [252, 332], [300, 328], [336, 308], [346, 252]];
b += `<path d="${cr(sin)}" fill="url(#fat)" stroke="#dcbb8f" stroke-width="0.8"/>`;

const vessel = (pts, w, col, dark, hi) => {
  const d = cr(pts, false);
  return `<path d="${d}" fill="none" stroke="${dark}" stroke-width="${f(w + 1.4)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` + (hi && w > 3 ? `<path d="${d}" fill="none" stroke="${hi}" stroke-width="${f(w * 0.28)}" stroke-linecap="round" opacity="0.75" transform="translate(0 -${f(w * 0.22)})"/>` : "");
};
const ART = ["#e2342f", "#9c1a1a", "#ff9a8c"], VEN = ["#4c6ad8", "#1f3488", "#a7b8ff"];
// gaps between pyramids (renal columns)
const sortedA = [...angs].map((a) => (a + 2 * Math.PI) % (2 * Math.PI)).sort((x, y) => x - y);
const gaps = [];
for (let i = 0; i < sortedA.length - 1; i++) gaps.push((sortedA[i] + sortedA[i + 1]) / 2);
let branches = "", arcs = "";
gaps.forEach((g) => {
  for (const [dd, colr, hub] of [[3.2, ART, [330, 214]], [-3.2, VEN, [330, 240]]]) {
    const t = g + deg(dd);
    const rb = rayHit(C, t, cortexPoly) - cortexT;
    const mid = pol(C, 64, t);
    const p = [hub, lerp(hub, mid, 0.55), mid, pol(C, (64 + rb) / 2, t), pol(C, rb + 3, t)];
    branches += vessel(p, 2.6, ...colr);
    const arc = [];
    const sgnA = colr === ART ? 1 : -1;
    for (let k = -2; k <= 2; k++) { const tt = t + deg(k * 5.5); arc.push(pol(C, rayHit(C, tt, cortexPoly) - cortexT + 4 + (colr === ART ? 0 : 3), tt)); }
    arcs += vessel(arc, 1.7, ...colr);
    if (colr === ART) for (const k of [-2, 0, 2]) {
      const tt = t + deg(k * 5.5);
      const r0 = rayHit(C, tt, cortexPoly);
      const s0 = pol(C, r0 - cortexT + 4, tt);
      const e0 = pol(C, r0 - 20, tt + deg(0.6 * sgnA)); arcs += `<path d="M${f(s0[0])} ${f(s0[1])}L${f(e0[0])} ${f(e0[1])}" stroke="${colr[0]}" stroke-width="1" stroke-linecap="round" opacity="0.65"/>`;
    }
  }
});
b += branches;

// main trunks at the hilum (under the pelvis)
b += vessel([[462, 196], [420, 196], [372, 204], [330, 214]], 13, ...ART);
b += vessel([[462, 238], [420, 238], [372, 238], [330, 240]], 16, ...VEN);

// calyces + pelvis + ureter as one union (stroke pass then fill pass)
const hubU = pol(C, 40, deg(-128)), hubL = pol(C, 40, deg(128)), hubM = pol(C, 50, deg(180));
const minor = [], dots = [];
for (const { a, r1 } of pyramids) {
  const hub = Math.abs(a) > deg(170) ? hubM : a < 0 ? hubU : hubL;
  const P = (r, d) => pol(C, r, a + deg(d));
  minor.push([P(r1 + 17, -10.5), P(r1 + 3, -12), P(r1 - 12, -10), P(r1 - 24, -10), P(r1 - 24, 10), P(r1 - 12, 10), P(r1 + 3, 12), P(r1 + 17, 10.5), P(r1 + 12, 7), P(r1 + 2, 4), P(r1 - 1, 0), P(r1 + 2, -4), P(r1 + 12, -7)]);
  const neck = pol(C, r1 - 14, a);
  minor.push(tube([neck, lerp(neck, hub, 0.5), hub], [22, 20, 22], 8));
  dots.push([hub, 11]);
}
const major = [tube([hubU, lerp(hubU, [304, 238], 0.5), [304, 238]], [28, 32, 40], 8), tube([hubL, lerp(hubL, [304, 266], 0.5), [304, 266]], [28, 32, 40], 8), tube([hubM, [270, 252], [300, 252]], [24, 34, 44], 8)];
const pelvisPts = [[290, 226], [318, 214], [340, 226], [350, 256], [354, 286], [362, 306], [368, 330], [374, 380], [380, 440], [384, 510], [368, 510], [365, 440], [358, 382], [350, 338], [336, 308], [312, 294], [290, 280], [278, 254]];
dots.push([hubU, 14], [hubL, 14], [hubM, 12], [[268, 252], 22], [[284, 234], 20], [[284, 270], 20]);
const circ = ([[x, y], r]) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const uroShapes = [...minor.map((p) => cr(p)), ...major.map((p) => cr(p)), ...dots.map(circ), cr(pelvisPts)];
b += uroShapes.map((d) => `<path d="${d}" fill="#c9a640" stroke="#a5831f" stroke-width="3" stroke-linejoin="round"/>`).join("");
b += uroShapes.map((d) => `<path d="${d}" fill="url(#uro)"/>`).join("");

// pyramids with striations
for (const p of pyramids) {
  b += `<path d="${cr(p.shape)}" fill="url(#pyr)" stroke="#7c2433" stroke-width="1"/>`;
  const N = p.base.length - 1;
  for (let k = 1; k < 9; k++) {
    const u = k / 9;
    const bp = p.base[Math.round(u * N)];
    const s = pol(C, p.r1 + 14, p.a + (u - 0.5) * deg(8));
    const e = lerp(bp, s, 0.03);
    b += `<path d="M${f(s[0])} ${f(s[1])}L${f(e[0])} ${f(e[1])}" stroke="#7a2232" stroke-width="0.6" fill="none" opacity="0.5"/>`;
  }
  const h = pol(C, p.r1 + 4, p.a);
  b += `<ellipse cx="${f(h[0])}" cy="${f(h[1])}" rx="2.2" ry="2.2" fill="#e9989a" opacity="0.7"/>`;
}
b += arcs;

writeFileSync(process.argv[2], svgDoc(W, H, b, defs));
