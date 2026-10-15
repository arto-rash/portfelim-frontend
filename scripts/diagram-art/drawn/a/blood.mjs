import { writeFileSync } from "node:fs";
import { rng, f, smooth, blob, svgDoc, radial, linear } from "./lib.mjs";

const R = rng(7);
const W = 460, H = 420;
let defs = "", body = "";

defs += radial("plasma", [[0, "#fff6d6"], [0.65, "#fbe7a6"], [1, "#f3d27c"]], 'cx="0.5" cy="0.45" r="0.75"');
defs += radial("rbc", [[0, "#f19a90"], [0.3, "#ee9086"], [0.5, "#e2625a"], [0.72, "#d6443d"], [0.9, "#cc3831"], [1, "#b42a23"]], 'cx="0.5" cy="0.5" r="0.5"');
defs += radial("dimple", [[0, "#f6b3aa", 0], [0.6, "#f6b3aa", 0], [1, "#a8231d", 0.35]], 'cx="0.62" cy="0.64" r="0.62"');
defs += radial("rbcHi", [[0, "#ffffff", 0.55], [1, "#ffffff", 0]], 'cx="0.5" cy="0.5" r="0.5"');
defs += linear("rbcSide", [[0, "#b8302a"], [0.3, "#e0544c"], [0.5, "#f08a80"], [0.7, "#e0544c"], [1, "#a8261f"]], 'x1="0" y1="0" x2="0" y2="1"');
defs += radial("neuCyto", [[0, "#fdf1f7"], [0.7, "#f7dcea"], [1, "#ebc3da"]], 'cx="0.45" cy="0.4" r="0.6"');
defs += radial("eosCyto", [[0, "#fdeeea"], [0.75, "#f9dcd3"], [1, "#efc2b6"]], 'cx="0.45" cy="0.4" r="0.6"');
defs += radial("basCyto", [[0, "#f3ecfa"], [0.75, "#e3d6f2"], [1, "#cdbbe6"]], 'cx="0.45" cy="0.4" r="0.6"');
defs += radial("lymCyto", [[0, "#e6f1fc"], [0.7, "#c9def5"], [1, "#a7c4ea"]], 'cx="0.45" cy="0.4" r="0.6"');
defs += radial("monCyto", [[0, "#eef0f8"], [0.7, "#d9dff0"], [1, "#bcc6e2"]], 'cx="0.45" cy="0.4" r="0.6"');
defs += radial("nucDeep", [[0, "#8d64c9"], [0.6, "#6a3fae"], [1, "#4b2687"]], 'cx="0.4" cy="0.35" r="0.7"');
defs += radial("nucDark", [[0, "#7a52bb"], [0.6, "#56309a"], [1, "#3b1d72"]], 'cx="0.4" cy="0.35" r="0.7"');
defs += radial("nucSoft", [[0, "#b49ade"], [0.6, "#9373c6"], [1, "#7254aa"]], 'cx="0.4" cy="0.35" r="0.7"');
defs += radial("eosGran", [[0, "#ffc39a"], [0.6, "#f2804b"], [1, "#d85c2c"]], 'cx="0.38" cy="0.35" r="0.65"');
defs += radial("basGran", [[0, "#6b5bc4"], [0.7, "#3a2a8c"], [1, "#2a1d6c"]], 'cx="0.38" cy="0.35" r="0.65"');
defs += radial("plt", [[0, "#efe3f6"], [0.7, "#d7bfe8"], [1, "#bf9fd9"]], 'cx="0.45" cy="0.4" r="0.6"');

// Plasma field
body += `<rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="26" fill="url(#plasma)" stroke="#d7b062" stroke-width="1.2"/>`;

// --- erythrocytes ---
function rbc(cx, cy, r = 25, rot = 0) {
  const d = blob(R, cx, cy, r, r * 0.98, 16, 0.01, rot);
  let s = `<path d="${d}" fill="url(#rbc)" stroke="#7e1b17" stroke-width="0.9"/>`;
  // the dimple: shaded on its upper-left inner edge, lit on the lower right
  s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.5)}" fill="url(#dimple)"/>`;
  s += `<path d="M${f(cx + r * 0.42)} ${f(cy + r * 0.12)}A${f(r * 0.44)} ${f(r * 0.44)} 0 0 1 ${f(cx - r * 0.1)} ${f(cy + r * 0.44)}" fill="none" stroke="#ffd9d3" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round"/>`;
  // rim highlight (the thick torus catches light top-left)
  s += `<path d="M${f(cx - r * 0.78)} ${f(cy + r * 0.05)}A${f(r * 0.76)} ${f(r * 0.76)} 0 0 1 ${f(cx + r * 0.05)} ${f(cy - r * 0.78)}" fill="none" stroke="#ffffff" stroke-opacity="0.42" stroke-width="2.4" stroke-linecap="round"/>`;
  return s;
}
function rbcSide(cx, cy, rot) {
  const d = "M-25 0C-25 -8.6 -18.5 -9.6 -12.5 -8C-6.8 -6.5 -3.5 -4.2 0 -4.2C3.5 -4.2 6.8 -6.5 12.5 -8C18.5 -9.6 25 -8.6 25 0C25 8.6 18.5 9.6 12.5 8C6.8 6.5 3.5 4.2 0 4.2C-3.5 4.2 -6.8 6.5 -12.5 8C-18.5 9.6 -25 8.6 -25 0Z";
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})"><path d="${d}" fill="url(#rbcSide)" stroke="#7e1b17" stroke-width="0.9"/><path d="M-20 -5.4C-15 -7.4 -10 -6.4 -6 -4.4" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="1.4" stroke-linecap="round"/></g>`;
}

// --- leukocyte parts ---
function cyto(cx, cy, r, grad, stroke, seed) {
  return `<path d="${blob(rng(seed), cx, cy, r, r * 0.96, 16, 0.022)}" fill="url(#${grad})" stroke="${stroke}" stroke-width="1"/>`;
}
/** Lobed nucleus: lobes (cx,cy,rx,ry,rot) joined by thin strands, one merged outline. */
function lobed(lobes, grad, fill, stroke, seed) {
  const r = rng(seed);
  const ds = lobes.map(([x, y, rx, ry, rot]) => blob(r, x, y, rx, ry, rx > 15 ? 14 : 9, rx > 15 ? 0.03 : 0.07, rot));
  let strands = "";
  for (let i = 0; i < lobes.length - 1; i++) {
    const [a, b] = [lobes[i], lobes[i + 1]];
    const mx = (a[0] + b[0]) / 2 + (r() - 0.5) * 4, my = (a[1] + b[1]) / 2 + (r() - 0.5) * 4;
    strands += `M${f(a[0])} ${f(a[1])}Q${f(mx)} ${f(my)} ${f(b[0])} ${f(b[1])}`;
  }
  let s = `<g>`;
  if (strands) s += `<path d="${strands}" fill="none" stroke="${stroke}" stroke-width="5.4" stroke-linecap="round"/>`;
  for (const d of ds) s += `<path d="${d}" fill="${stroke}" stroke="${stroke}" stroke-width="2"/>`;
  if (strands) s += `<path d="${strands}" fill="none" stroke="${fill}" stroke-width="3.4" stroke-linecap="round"/>`;
  for (const d of ds) s += `<path d="${d}" fill="url(#${grad})"/>`;
  // chromatin
  for (const [x, y, rx, ry] of lobes) for (let k = 0; k < 3; k++) {
    const a = r() * 6.28, q = r() * 0.5;
    s += `<path d="${blob(r, x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, rx * 0.28, ry * 0.22, 7, 0.2, r() * 3)}" fill="#2c1258" fill-opacity="0.2"/>`;
  }
  return s + `</g>`;
}
/** Dots scattered in an annulus-like region of a circle, avoiding a test fn. */
function dots(cx, cy, rad, n, rmin, rmax, avoid, draw, seed) {
  const r = rng(seed);
  let s = "", got = 0, tries = 0;
  const placed = [];
  while (got < n && tries++ < n * 60) {
    const a = r() * 6.283, d = Math.sqrt(r()) * rad;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, rr = rmin + r() * (rmax - rmin);
    if (avoid(x, y, rr)) continue;
    if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < (pr + rr) * 0.9)) continue;
    placed.push([x, y, rr]);
    s += draw(x, y, rr, r);
    got++;
  }
  return s;
}
const inEll = (x, y, [cx, cy, rx, ry], pad = 0) => ((x - cx) / (rx + pad)) ** 2 + ((y - cy) / (ry + pad)) ** 2 < 1;

// Neutrophil
function neutrophil(cx, cy, r) {
  const lobes = [[cx - 18, cy - 4, 10, 12, 0.3], [cx - 4, cy - 15, 10, 9, 0.2], [cx + 13, cy - 8, 9.5, 11, -0.4], [cx + 9, cy + 12, 11, 9, 0.2]];
  let s = cyto(cx, cy, r, "neuCyto", "#a77795", 11);
  s += dots(cx, cy, r - 4, 110, 0.7, 1.2, (x, y, rr) => lobes.some((l) => inEll(x, y, l, 3)), (x, y, rr) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="#c27aa8" fill-opacity="0.75"/>`, 12);
  s += lobed(lobes, "nucDeep", "#6a3fae", "#3d1d70", 13);
  return s;
}
// Eosinophil
function eosinophil(cx, cy, r) {
  const lobes = [[cx - 13, cy + 2, 13, 14, 0.2], [cx + 15, cy - 2, 12.5, 14, -0.2]];
  let s = cyto(cx, cy, r, "eosCyto", "#b9806e", 21);
  s += dots(cx, cy, r - 3.2, 150, 1.9, 2.6, (x, y, rr) => lobes.some((l) => inEll(x, y, l, rr + 0.8)), (x, y, rr) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="url(#eosGran)" stroke="#b9512a" stroke-width="0.35"/>`, 22);
  s += lobed(lobes, "nucDeep", "#6a3fae", "#3d1d70", 23);
  return s;
}
// Basophil
function basophil(cx, cy, r) {
  const lobes = [[cx - 12, cy - 6, 12, 10, 0.5], [cx + 6, cy + 2, 11, 12, -0.3], [cx + 14, cy - 14, 8, 8, 0]];
  let s = cyto(cx, cy, r, "basCyto", "#8f7ab0", 31);
  s += lobed(lobes, "nucSoft", "#9373c6", "#5a3f8c", 33);
  s += dots(cx, cy, r - 4.5, 34, 2.3, 3.6, () => false, (x, y, rr, q) => `<path d="${blob(q, x, y, rr, rr * 0.9, 7, 0.12)}" fill="url(#basGran)" stroke="#1f1450" stroke-width="0.4"/>`, 32);
  return s;
}
// Lymphocyte
function lymphocyte(cx, cy, r) {
  let s = cyto(cx, cy, r, "lymCyto", "#6f8fbf", 41);
  const d = blob(rng(44), cx + 2.5, cy + 1.5, r * 0.8, r * 0.77, 9, 0.025, 0.4);
  s += `<path d="${d}" fill="url(#nucDark)" stroke="#33175f" stroke-width="1.4"/>`;
  const q = rng(45);
  for (let k = 0; k < 6; k++) { const a = q() * 6.28, m = q() * 12; s += `<path d="${blob(q, cx + 2.5 + Math.cos(a) * m, cy + 1.5 + Math.sin(a) * m, 4 + q() * 2, 2.6 + q() * 1.5, 7, 0.2, q() * 3)}" fill="#2c1258" fill-opacity="0.18"/>`; }
  return s;
}
// Monocyte
function monocyte(cx, cy, r) {
  let s = cyto(cx, cy, r, "monCyto", "#7f8bb3", 51);
  s += dots(cx, cy, r - 6, 14, 1.4, 2.8, (x, y) => Math.hypot(x - cx - 4, y - cy) < 34, (x, y, rr) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="#ffffff" fill-opacity="0.7" stroke="#9aa6cc" stroke-width="0.4"/>`, 52);
  s += dots(cx, cy, r - 3, 70, 0.5, 0.8, (x, y) => Math.hypot(x - cx - 4, y - cy) < 34, (x, y, rr) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="#a08bc6" fill-opacity="0.6"/>`, 53);
  // kidney (bean) nucleus, notch to the left-top
  const k = [[-30, 4], [-26, -14], [-12, -26], [6, -28], [24, -20], [33, -2], [30, 18], [16, 30], [-4, 31], [-22, 24], [-24, 14], [-12, 8], [-6, -2], [-14, -8]].map(([x, y]) => [cx + 4 + x * 0.95, cy + 2 + y * 0.95]);
  const d = smooth(k);
  s += `<path d="${d}" fill="url(#nucSoft)" stroke="#53398a" stroke-width="1.6"/>`;
  const r2 = rng(54);
  for (let i = 0; i < 9; i++) {
    const x = cx + 4 + (r2() - 0.4) * 44, y = cy + (r2() - 0.5) * 40;
    if (Math.hypot(x - cx + 6, y - cy - 2) < 12) continue;
    s += `<path d="${blob(r2, x, y, 4 + r2() * 3, 2.5 + r2() * 2, 7, 0.2, r2() * 3)}" fill="#3e2470" fill-opacity="0.18"/>`;
  }
  return s;
}
// Platelets
function platelet(cx, cy, rx, ry, rot, seed) {
  const r = rng(seed);
  let s = `<path d="${blob(r, cx, cy, rx, ry, 8, 0.12, rot)}" fill="url(#plt)" stroke="#8a64a6" stroke-width="0.8"/>`;
  for (let i = 0; i < 4; i++) s += `<circle cx="${f(cx + (r() - 0.5) * rx * 0.8)}" cy="${f(cy + (r() - 0.5) * ry * 0.7)}" r="${f(0.7 + r() * 0.5)}" fill="#6d3f97" fill-opacity="0.8"/>`;
  return s;
}

// Layout
const rbcs = [[205, 60, 0], [285, 205, 1], [52, 190, 2], [148, 200, 0.5], [408, 222, 1.4], [225, 330, 2.2], [282, 268, 0.3], [30, 380 - 0, 0], [150, 392 - 20, 0], [395, 395 - 20, 1], [300, 395 - 18, 2], [62, 258 - 0, 0]];
for (const [x, y, rot] of rbcs.slice(0, 7)) body += rbc(x, y, 25, rot);
body += rbcSide(210, 140, -12);
body += neutrophil(92, 92, 41);
body += monocyte(352, 98, 53);
body += lymphocyte(218, 228 - 0, 30);
body += eosinophil(98, 322, 43);
body += basophil(350, 318, 39);
for (const [x, y, rot] of [[160, 370, 0], [290, 385, 1]]) body += rbc(x, y, 25, rot);
const plts = [[262, 52, 8, 5.5, 0.4], [276, 64, 6.5, 5, -0.6], [150, 263, 7.5, 5, 0.9], [164, 275, 6, 4.5, 0.1], [430, 300, 7, 5, 1.2], [220, 395, 7, 5, -0.3], [29, 120, 6.5, 4.6, 0.5], [405, 165, 6, 4.5, 0.2]];
plts.forEach(([x, y, rx, ry, rot], i) => (body += platelet(x, y, rx, ry, rot, 70 + i)));

writeFileSync(process.argv[2], svgDoc(W, H, defs, body));
