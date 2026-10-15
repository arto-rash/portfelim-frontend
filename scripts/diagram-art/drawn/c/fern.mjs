import { writeFileSync } from "node:fs";
import { cr, sample, offset, every, lerp, pol, deg, tube, svgDoc, f } from "./lib.mjs";

const W = 440, H = 580;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// cubic bezier helpers
const bz = (p, t) => { const u = 1 - t; return [0, 1].map((k) => u*u*u*p[0][k] + 3*u*u*t*p[1][k] + 3*u*t*t*p[2][k] + t*t*t*p[3][k]); };
const bzd = (p, t) => { const u = 1 - t; return [0, 1].map((k) => 3*u*u*(p[1][k]-p[0][k]) + 6*u*t*(p[2][k]-p[1][k]) + 3*t*t*(p[3][k]-p[2][k])); };
const ang = (v) => Math.atan2(v[1], v[0]);

// One pinna: outline with rounded pinnule lobes. A = attachment, a = direction angle, L = length, wmax = half width, bend = curvature (rad), side = +1/-1
function pinna(A, a, L, wmax, bend, nLobes) {
  const n = 60, axis = [];
  let p = [...A], th = a;
  for (let i = 0; i <= n; i++) { axis.push([...p]); th += bend / n; p = [p[0] + Math.cos(th) * L / n, p[1] + Math.sin(th) * L / n]; }
  const wf = (u) => wmax * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.0 + 0.08) * 0.5 + 0.0), 0.3) * Math.pow(1 - u, 0.75) + 0.6;
  const lobes = [];
  const side = (sgn) => {
    const pts = [];
    const steps = nLobes * 4;
    for (let k = 0; k <= steps; k++) {
      const u = 0.02 + 0.96 * k / steps;
      const i = Math.round(u * n);
      const q = axis[i], nx = axis[Math.min(n, i + 1)], pv = axis[Math.max(0, i - 1)];
      const t = ang([nx[0] - pv[0], nx[1] - pv[1]]);
      const ph = (k % 4) / 4; // 0 notch, 0.5 lobe peak
      const lobe = ph === 0 ? 0.45 : ph === 0.25 ? 0.92 : ph === 0.5 ? 1.0 : 0.8;
      const w = wf(u) * lobe;
      // lobes lean toward the tip
      const lean = ph === 0 ? 0 : wf(u) * 0.35;
      pts.push([q[0] + Math.cos(t + sgn * Math.PI / 2) * w + Math.cos(t) * lean, q[1] + Math.sin(t + sgn * Math.PI / 2) * w + Math.sin(t) * lean]);
      if (ph === 0.5) lobes.push({ c: [q[0] + Math.cos(t + sgn * Math.PI / 2) * w * 0.55 + Math.cos(t) * lean * 0.6, q[1] + Math.sin(t + sgn * Math.PI / 2) * w * 0.55 + Math.sin(t) * lean * 0.6], r: wf(u), t, sgn });
    }
    return pts;
  };
  const L1 = side(-1), R1 = side(1);
  const tip = axis[n];
  const outline = [A, ...L1, tip, ...R1.reverse()];
  return { outline, axis, lobes };
}

// A frond: rachis bezier, pinna pairs
function frond(rach, opt) {
  const { pairs, Lmax, start = 0.22, angle = deg(58), bend = deg(18), wRatio = 0.2, flipAt = -1, lobesPer = 7 } = opt;
  const pinnae = [];
  for (let i = 0; i < pairs; i++) {
    const u = start + (1 - start) * (i / pairs) * 0.97;
    const v = (u - start) / (1 - start);
    const prof = Math.pow(Math.sin(Math.PI * Math.min(1, (v + 0.12) / 1.12)), 0.8) * (1 - 0.55 * v);
    for (const s of [-1, 1]) {
      const uu = u + (s > 0 ? 0.012 : 0);
      const P = bz(rach, uu), d = ang(bzd(rach, uu));
      const L = Math.max(6, Lmax * prof * (opt.scale ? opt.scale(i, s) : 1));
      const lobes = Math.max(2, Math.round(lobesPer * L / Lmax));
      const big = opt.scale && opt.scale(i, s) > 1;
      pinnae.push({ ...pinna(P, d + s * (big ? angle + deg(8) : angle), L, L * wRatio * (big ? 1.3 : 1), -s * bend * (big ? 0.6 : 1), big ? Math.round(lobes * 0.8) : lobes), i, s, L });
    }
  }
  return pinnae;
}

const defs = `
<linearGradient id="leaf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cc152"/><stop offset="1" stop-color="#4f8f2c"/></linearGradient>
<linearGradient id="leafB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6ea444"/><stop offset="1" stop-color="#3d7424"/></linearGradient>
<linearGradient id="under" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe3a4"/><stop offset="1" stop-color="#a9c97c"/></linearGradient>
<radialGradient id="sorus" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#d08b4c"/><stop offset="0.6" stop-color="#a0582a"/><stop offset="1" stop-color="#6d3816"/></radialGradient>
<linearGradient id="rhiz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a5714a"/><stop offset="0.5" stop-color="#8a5634"/><stop offset="1" stop-color="#5e3820"/></linearGradient>
<linearGradient id="stipe" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6b4426"/><stop offset="0.25" stop-color="#7c7a34"/><stop offset="0.5" stop-color="#5f8f2f"/></linearGradient>
<linearGradient id="crozier" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9d46a"/><stop offset="1" stop-color="#7fa63a"/></linearGradient>
`;

let b = "";
const drawFrond = (rach, opt, fill, stroke, w0, flip) => {
  const ps = frond(rach, opt);
  let s = "";
  ps.sort((x, y) => (flip && flip(x) ? 1 : 0) - (flip && flip(y) ? 1 : 0));
  for (const p of ps) {
    const isFlip = flip && flip(p);
    s += `<path d="${cr(every(p.outline, 1), true)}" fill="${isFlip ? "url(#under)" : fill}" stroke="${isFlip ? "#5d7e33" : stroke}" stroke-width="0.7" stroke-linejoin="round"/>`;
    const ax = every(p.axis, 6);
    s += `<path d="${cr(ax.slice(0, Math.max(2, ax.length - 1)), false)}" fill="none" stroke="${isFlip ? "#86a85a" : "#a9d66f"}" stroke-width="0.8" opacity="0.9"/>`;
    if (isFlip) for (const l of p.lobes) {
      const r = Math.max(1.5, Math.min(2.8, l.r * 0.3));
      s += `<circle cx="${f(l.c[0])}" cy="${f(l.c[1])}" r="${f(r)}" fill="url(#sorus)" stroke="#5a2e12" stroke-width="0.5"/>`;
    }
  }
  // rachis/stipe on top
  const cl = []; for (let i = 0; i <= 30; i++) cl.push(bz(rach, i / 30));
  s += `<path d="${cr(tube(cl, [w0, w0 * 0.75, w0 * 0.5, w0 * 0.25], 4))}" fill="url(#stipe)" stroke="#3e3018" stroke-width="0.6"/>`;
  return s;
};

// rhizome + roots (drawn first so stipes sit on it)
const rz = [[34, 446], [52, 462], [110, 468], [190, 465], [270, 469], [350, 464], [410, 468]];
let roots = "";
for (let i = 0; i < 15; i++) {
  const x = 56 + i * 23 + rnd() * 10;
  let p = [x, 470], th = deg(90 + (rnd() - 0.5) * 44);
  const pts = [p];
  const L = 36 + rnd() * 50;
  for (let k = 0; k < 6; k++) { th += (rnd() - 0.5) * 0.45; p = [p[0] + Math.cos(th) * L / 6, p[1] + Math.sin(th) * L / 6]; pts.push(p); }
  roots += `<path d="${cr(pts, false)}" fill="none" stroke="#4a2f1b" stroke-width="1.5" stroke-linecap="round"/>`;
  for (let k = 2; k < 6; k += 2) {
    const q = pts[k], t2 = th + (rnd() > 0.5 ? 0.8 : -0.8);
    const e = [q[0] + Math.cos(t2) * 11, q[1] + Math.sin(t2) * 11];
    roots += `<path d="M${f(q[0])} ${f(q[1])}Q${f((q[0] + e[0]) / 2)} ${f((q[1] + e[1]) / 2 + 2)} ${f(e[0])} ${f(e[1])}" fill="none" stroke="#4a2f1b" stroke-width="0.8" stroke-linecap="round"/>`;
  }
}
b += `<g>${roots}</g>`;
b += `<path d="${cr(tube(rz, [12, 18, 21, 22, 22, 21, 18], 10))}" fill="url(#rhiz)" stroke="#3d2412" stroke-width="1"/>`;
let sc = "";
const rzs = sample(rz, false, 10);
for (let i = 8; i < rzs.length - 4; i += 2) {
  const p = rzs[i];
  for (const dy of [-6, 0, 6]) {
    const x = p[0] + (rnd() - 0.5) * 6, y = p[1] + dy + (rnd() - 0.5) * 3;
    sc += `<path d="M${f(x - 2)} ${f(y + 1.5)}Q${f(x)} ${f(y - 2.5)} ${f(x + 3)} ${f(y - 1.5)}" fill="none" stroke="#5b3519" stroke-width="0.7" opacity="0.7"/>`;
  }
}
b += sc;
// old leaf-base stubs
for (const [x, y, a] of [[300, 458, -80], [344, 455, -100], [392, 458, -85]]) {
  const e = pol([x, y], 12, deg(a));
  b += `<path d="${cr(tube([[x, y + 4], lerp([x, y], e, 0.5), e], [7, 6, 5], 4))}" fill="#7a4a2a" stroke="#3d2412" stroke-width="0.8"/>`;
}

// young coiled frond (crozier) near the rhizome tip
{
  const c = [96, 400], R0 = 32;
  const sp = [];
  for (let i = 0; i <= 90; i++) { const t = Math.PI + i / 90 * deg(600); const r = R0 * Math.exp(-0.16 * (t - Math.PI)); sp.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); }
  const stalk = [[70, 456], [66, 430], [64, 404]];
  const path = [...stalk, ...sp.filter((_, i) => i % 3 === 0 && i > 0)];
  const widths = path.map((_, i) => 10 - 7 * Math.pow(i / (path.length - 1), 0.9));
  const wAt = (k) => 10 - 7 * Math.pow((stalk.length - 1 + k / 3) / (path.length - 1), 0.9);
  let buds = "";
  for (let k = 3; k < 66; k += 4) {
    const q = sp[k], q2 = sp[k + 1], t = ang([q2[0] - q[0], q2[1] - q[1]]);
    const out = ang([q[0] - c[0], q[1] - c[1]]);
    const r = 4.6 - k * 0.04;
    const o = pol(q, wAt(k) / 2 + r * 0.25, out);
    buds += `<ellipse cx="${f(o[0])}" cy="${f(o[1])}" rx="${f(r * 1.25)}" ry="${f(r * 0.8)}" transform="rotate(${f(t * 180 / Math.PI)} ${f(o[0])} ${f(o[1])})" fill="#a3c455" stroke="#4d6a1f" stroke-width="0.6"/>`;
  }
  b += buds;
  b += `<path d="${cr(tube(path, widths, 6))}" fill="url(#crozier)" stroke="#4d6a1f" stroke-width="0.9"/>`;
  const end = path[path.length - 1];
  b += `<circle cx="${f(end[0])}" cy="${f(end[1])}" r="1.8" fill="#9fbd4f" stroke="#4d6a1f" stroke-width="0.6"/>`;
  // brown scales on the stalk
  const ss = sample(stalk, false, 8);
  for (let i = 1; i < ss.length - 1; i += 2) {
    const q = ss[i], w = 5;
    for (const sg of [-1, 1]) {
      const x = q[0] + sg * w, y = q[1] + (sg > 0 ? 2.5 : 0);
      b += `<path d="M${f(x)} ${f(y + 1.6)}L${f(x + sg * 1.6)} ${f(y - 1.8)}L${f(x - sg * 0.4)} ${f(y - 0.2)}Z" fill="#8a5a2a" stroke="#6e4620" stroke-width="0.3"/>`;
    }
  }
}

// fronds: back upright, left arching, right arching (with one pinna turned to show sori)
b += drawFrond([[226, 462], [222, 330], [240, 170], [290, 26]], { pairs: 16, Lmax: 64, start: 0.2, angle: deg(68), bend: deg(18), wRatio: 0.17, lobesPer: 8 }, "url(#leafB)", "#2c5a1a", 6);
b += drawFrond([[204, 464], [186, 340], [120, 180], [26, 96]], { pairs: 16, Lmax: 84, start: 0.2, angle: deg(70), bend: deg(20), wRatio: 0.17, lobesPer: 10 }, "url(#leaf)", "#2f5d1e", 7);
b += drawFrond([[246, 464], [262, 360], [320, 250], [432, 196]], { pairs: 13, Lmax: 78, start: 0.24, angle: deg(70), bend: deg(18), wRatio: 0.18, lobesPer: 9, scale: (i, s) => (i === 2 && s > 0 ? 1.55 : 1) }, "url(#leaf)", "#2f5d1e", 6.5, (p) => p.s > 0 && p.i === 2);

writeFileSync(process.argv[2], svgDoc(W, H, b, defs));
