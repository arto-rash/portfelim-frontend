import { rng, svg, rad, lin, f, spline } from "./lib.mjs";
const Wd = 420, H = 580;
// Catmull-Rom evaluation on open polyline
function cr(pts, t) {
  const n = pts.length, i = Math.min(n - 2, Math.floor(t)), u = t - i;
  const P = (k) => pts[Math.max(0, Math.min(n - 1, k))];
  const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
  const c = (a, b, c_, d) => 0.5 * (2 * b + (-a + c_) * u + (2 * a - 5 * b + 4 * c_ - d) * u * u + (-a + 3 * b - 3 * c_ + d) * u * u * u);
  return [c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])];
}
function tube(pts, rf, o = {}) {
  // sample
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const N = Math.max(12, Math.round(len / (o.cnid ? 1.7 : 2.8))), S = [];
  for (let k = 0; k <= N; k++) { const t = k / N * (pts.length - 1); S.push(cr(pts, t)); }
  const samples = S.map((p, k) => {
    const a = S[Math.max(0, k - 1)], b = S[Math.min(N, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return { x: p[0], y: p[1], nx: -dy / l, ny: dx / l, tx: dx / l, ty: dy / l, r: rf(k / N, len), u: k / N };
  });
  return { samples, len, ke: o.ke ?? 0.24, kc: o.kc ?? 0.45, cells: o.cells ?? false, cnid: o.cnid ?? 0, name: o.name };
}
function outline(T, s, a) {
  const L = [], R = [], ss = T.samples;
  for (const q of ss) { const r = q.r * s + a; if (r <= 0.25) continue; L.push([q.x + q.nx * r, q.y + q.ny * r]); R.push([q.x - q.nx * r, q.y - q.ny * r, r]); }
  if (L.length < 2) return "";
  // caps: semicircles at ends
  const first = ss.find((q) => q.r * s + a > 0.25), last = [...ss].reverse().find((q) => q.r * s + a > 0.25);
  const cap = (q, sign) => { const r = q.r * s + a, out = []; for (let k = 1; k < 24; k++) { const th = Math.PI * k / 24; const c = Math.cos(th), si = Math.sin(th); out.push([q.x + (q.nx * c + sign * q.tx * si) * r * (sign > 0 ? 1 : 1), q.y + (q.ny * c + sign * q.ty * si) * r]); } return out; };
  const endCap = cap(last, 1).map((p, i, arr) => p); // from left side (+n) through +t to right (-n)
  const startCap = cap(first, -1).map((p) => p).reverse(); // from right (-n) through -t to left (+n)
  // endCap: th from 0..pi: n*cos + t*sin -> goes +n -> +t -> -n
  const pts = [...L, ...endCap, ...R.reverse().map((p) => [p[0], p[1]]), ...cap(first, -1).map(([x, y]) => [x, y]).reverse()];
  return "M" + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L") + "Z";
}
const lerp = (a, b, t) => a + (b - a) * t;
const prof = (stops) => (u) => { for (let i = 1; i < stops.length; i++) if (u <= stops[i][0]) { const [u0, r0] = stops[i - 1], [u1, r1] = stops[i]; const t = (u - u0) / (u1 - u0); return lerp(r0, r1, (1 - Math.cos(Math.PI * t)) / 2); } return stops[stops.length - 1][1]; };
// ---- anatomy ----
const body = tube([[200, 124], [200, 146], [199, 200], [197, 270], [200, 340], [204, 410], [203, 470], [201, 510], [200, 528]],
  prof([[0, 12], [0.08, 23], [0.2, 37], [0.42, 40], [0.62, 35], [0.8, 23], [0.9, 19], [1, 28]]), { cells: true, ke: 0.25, kc: 0.48, name: "body" });
const sole = tube([[178, 527], [222, 527]], () => 12, { ke: 0.5, kc: 0.0001 });
const bud = tube([[226, 395], [252, 372], [280, 344], [300, 318]], prof([[0, 20], [0.5, 17], [0.85, 13], [1, 9]]), { cells: true, ke: 0.28, kc: 0.42, name: "bud" });
const bump = (u, len, P) => { const ph = (u * len) / P; return 1 + 0.3 * Math.pow(0.5 + 0.5 * Math.sin(ph * 2 * Math.PI), 3) * (u > 0.12 ? 1 : 0); };
const tent = (pts, r0 = 6.6, r1 = 1.6) => tube(pts, (u, len) => lerp(r0, r1, Math.pow(u, 0.85)) * bump(u, len, 11), { ke: 0.42, kc: 0.26, cnid: 11 });
const T = [
  tent([[193, 160], [178, 118], [160, 82], [148, 48], [142, 14]]),
  tent([[190, 166], [160, 146], [122, 118], [84, 104], [44, 98]]),
  tent([[188, 174], [154, 180], [118, 192], [90, 224], [72, 266]]),
  tent([[207, 160], [222, 116], [238, 80], [256, 50], [276, 22]]),
  tent([[210, 166], [242, 144], [282, 124], [320, 112], [362, 112]]),
  tent([[212, 174], [248, 178], [288, 184], [322, 208], [350, 240]]),
];
const bt = (pts) => tube(pts, (u, len) => lerp(3.8, 1.3, u) * bump(u, len, 8), { ke: 0.45, kc: 0.24, cnid: 8 });
const BT = [
  bt([[298, 322], [304, 300], [306, 282], [304, 266]]),
  bt([[302, 318], [322, 308], [340, 300], [356, 300]]),
  bt([[302, 322], [322, 330], [338, 344], [346, 362]]),
];
const tubes = [...T, ...BT, body, bud];
const whole = [T[0], T[2], T[3], T[5], ...BT], sect = [T[1], T[4], body, bud];
const shine = whole.map((t) => { const p = t.samples.filter((q, i) => i % 3 === 0 && q.u < 0.9).map((q) => [q.x + q.nx * q.r * 0.35, q.y + q.ny * q.r * 0.35]); return `<path d="${spline(p, false)}" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="1.2" stroke-linecap="round"/>`; }).join("");
// ---- layers ----
const C = { ink: "#3b2a22", meso: "#c99a3c", endoEdge: "#b8693c" };
const layer = (s, a, fill, list = sect, kind) => list.map((t) => outline(t, kind === "e" ? 1 - t.ke : kind === "c" ? t.kc : s, a)).filter(Boolean).map((d) => `<path d="${d}" fill="${fill}"/>`).join("");
// cell walls
const inside = (x, y, self, pad = 0) => tubes.some((t) => t !== self && t.samples.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + pad));
const rr = rng(13);
let ectoCells = "", endoCells = "", nuclei = "", cnids = "", cnidsW = "";
for (const t of tubes.filter((t) => t.cells)) {
  let acc = 0, accE = 0;
  for (let k = 1; k < t.samples.length; k++) {
    const q = t.samples[k], p = t.samples[k - 1]; const step = Math.hypot(q.x - p.x, q.y - p.y);
    acc += step; accE += step;
    for (const sg of [1, -1]) {
      const ro = q.r, re = q.r * (1 - t.ke), rc = q.r * t.kc;
      const ox = q.x + sg * q.nx * ro, oy = q.y + sg * q.ny * ro;
      if (q.u < 0.04) continue;
      if (inside(ox, oy, t, 2)) continue;
      if (acc >= 5.2 && sg === 1 || acc >= 5.2 && sg === -1) {
        ectoCells += `M${f(q.x + sg * q.nx * (ro - 0.6))} ${f(q.y + sg * q.ny * (ro - 0.6))}L${f(q.x + sg * q.nx * re)} ${f(q.y + sg * q.ny * re)}`;
        const m = (ro + re) / 2 + 0.3; nuclei += `<circle cx="${f(q.x + sg * q.nx * m + q.tx * 2.6)}" cy="${f(q.y + sg * q.ny * m + q.ty * 2.6)}" r="${f(Math.min(1.5, (ro - re) * 0.18))}" fill="#a7744d"/>`;
      }
      if (accE >= 6.4) {
        endoCells += `M${f(q.x + sg * q.nx * re)} ${f(q.y + sg * q.ny * re)}L${f(q.x + sg * q.nx * rc)} ${f(q.y + sg * q.ny * rc)}`;
        const m = re - (re - rc) * 0.3; nuclei += `<circle cx="${f(q.x + sg * q.nx * m + q.tx * 3.2)}" cy="${f(q.y + sg * q.ny * m + q.ty * 3.2)}" r="${f(Math.min(1.9, (re - rc) * 0.13))}" fill="#8e4a26"/>`;
        if (rr() < 0.35) { const m2 = rc + (re - rc) * 0.35; nuclei += `<circle cx="${f(q.x + sg * q.nx * m2 + q.tx * 3.2)}" cy="${f(q.y + sg * q.ny * m2 + q.ty * 3.2)}" r="${f(1.2 + rr() * 1.3)}" fill="#f4cf8e" stroke="#b8693c" stroke-width="0.4"/>`; }
      }
    }
    if (acc >= 5.2) acc = 0;
    if (accE >= 6.4) accE = 0;
  }
}
// stinging cells on tentacles (batteries) + a few on the body
const cn = (x, y, ang, s = 1) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang * 180 / Math.PI)})"><ellipse rx="${f(2.1 * s)}" ry="${f(1.35 * s)}" fill="url(#cnid)" stroke="#4d3a8c" stroke-width="${f(0.45 * s)}"/><path d="M${f(1.9 * s)} 0L${f(3.4 * s)} 0" stroke="#4d3a8c" stroke-width="${f(0.4 * s)}"/></g>`;
for (const t of tubes.filter((t) => t.cnid)) {
  const ss = t.samples, P = t.cnid;
  let prev = -1;
  for (let k = 1; k < ss.length - 2; k++) {
    const q = ss[k], ph = Math.floor((q.u * t.len) / P - 0.25);
    if (q.u < 0.12 || ph === prev) continue; prev = ph;
    for (const sg of [1, -1]) {
      const r = q.r - Math.max(1.4, q.r * 0.24), x = q.x + sg * q.nx * r, y = q.y + sg * q.ny * r;
      if (inside(x, y, t, 1) && !whole.includes(t)) continue;
      if (whole.includes(t) && sect.some((o) => o.samples.some((q2) => Math.hypot(q2.x - x, q2.y - y) < q2.r + 1))) continue;
      const c_ = cn(x, y, Math.atan2(sg * q.ny, sg * q.nx), Math.max(0.6, Math.min(1.25, q.r / 4.8)) * (whole.includes(t) ? 1.3 : 1)); if (whole.includes(t)) { cnidsW += c_; } else cnids += c_;
    }
  }
}
for (const [u, sg] of [[0.3, 1], [0.38, -1], [0.55, 1], [0.7, -1], [0.47, -1]]) {
  const q = body.samples[Math.round(u * (body.samples.length - 1))], r = q.r - 3.4;
  const x = q.x + sg * q.nx * r, y = q.y + sg * q.ny * r; if (!inside(x, y, body, 2)) cnids += cn(x, y, Math.atan2(sg * q.ny, sg * q.nx), 1.15);
}
// mouth channel
const mouth = `<path d="M196.4 150L198.2 125L201.8 125L203.6 150Z" fill="url(#cav)"/><path d="M194 104L194 113.6C196 115.5 197.6 119.5 198.2 125L201.8 125C202.4 119.5 204 115.5 206 113.6L206 104Z" fill="#fff"/><path d="M194 113.6C196 115.5 197.6 119.5 198.2 125M206 113.6C204 115.5 202.4 119.5 201.8 125" fill="none" stroke="${C.ink}" stroke-width="1.3" stroke-linecap="round"/>`;
// food in the gut
const food = `<ellipse cx="203" cy="250" rx="7" ry="4.5" fill="#9cb86a" stroke="#5f7a36" stroke-width="0.6" transform="rotate(30 203 250)"/><circle cx="194" cy="290" r="2.5" fill="#a98b5a"/><circle cx="206" cy="300" r="1.8" fill="#a98b5a"/>`;
// substrate (stone)
const stone = `<path d="M96 562C106 552 136 548 166 549C184 550 192 551 200 551C214 551 230 547 254 547C288 547 316 552 326 562C334 572 322 578 296 578L124 578C96 578 88 570 96 562Z" fill="url(#stone)" stroke="${C.ink}" stroke-width="1.1"/>`;
const defs = [
  rad("ecto", [[0, "#fdf1e2"], [0.7, "#f6dfc2"], [1, "#efcfa8"]], 'gradientUnits="userSpaceOnUse" cx="200" cy="280" r="260"'),
  rad("endo", [[0, "#f0b77c"], [0.6, "#e49a5c"], [1, "#d98a4a"]], 'gradientUnits="userSpaceOnUse" cx="200" cy="300" r="240"'),
  rad("cav", [[0, "#f2fafd"], [1, "#cfe9f3"]], 'gradientUnits="userSpaceOnUse" cx="200" cy="300" r="220"'),
  rad("cnid", [[0, "#f3efff"], [1, "#a996e6"]], 'cx="0.4" cy="0.35"'),
  lin("stone", [[0, "#b9b2a6"], [1, "#857b6e"]], 'x1="0" y1="0" x2="0" y2="1"'),
].join("");
process.stdout.write(svg(Wd, H, defs, [
  layer(1, 1.3, C.ink, whole), layer(1, 0, "url(#ecto)", whole), shine, cnidsW,
  layer(1, 1.3, C.ink),
  layer(1, 0, "url(#ecto)"),
  `<path d="${ectoCells}" stroke="#d7b08a" stroke-width="0.6" fill="none"/>`,
  layer(0, 0.9, C.meso, sect, "e"),
  layer(0, 0, "url(#endo)", sect, "e"),
  `<path d="${endoCells}" stroke="#c0773f" stroke-width="0.6" fill="none"/>`,
  nuclei,
  layer(0, 0.8, C.endoEdge, sect, "c"),
  layer(0, 0, "url(#cav)", sect, "c"),
  mouth, food, cnids, stone,
].join("")));
