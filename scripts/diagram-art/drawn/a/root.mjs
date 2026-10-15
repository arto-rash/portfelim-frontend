import { writeFileSync } from "node:fs";
import { rng, f, smooth, blob, svgDoc, radial, linear } from "./lib.mjs";

const W = 340, H = 600, X0 = 170;
const TOP = 8, DOME0 = 480, DOMED = 78; // dome of the meristem: y 480 → 558
const CAP0 = 481, CAPD = 114, CAPW = 50.5; // root cap outer: y → 595
const Z = { cond: [TOP, 205], abs: [205, 385], elong: [385, 465], div: [465, 562] };
const HW = 46;
const hw = (y) => (y < DOME0 ? HW + 4 - 4 * ((y - TOP) / (DOME0 - TOP)) : HW);
const NC = 11;
let defs = "", body = "";

const lerp = (a, b, t) => a + (b - a) * t;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(lerp(v, hex(b)[i], t)).toString(16).padStart(2, "0")).join("");
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Colour by height: flat inside a zone, short blends at the borders. */
function zoneCol(y, cols) {
  const [cCond, cAbs, cElong, cDiv] = cols;
  let c = cCond;
  c = mix(c, cAbs, smoothstep(198, 212, y));
  c = mix(c, cElong, smoothstep(378, 392, y));
  c = mix(c, cDiv, smoothstep(455, 475, y));
  return c;
}
const CORTEX = ["#dcecbc", "#eef6d8", "#d5ebb0", "#b9da84"];
const EPI = ["#cfe2a6", "#f6f1d6", "#dcefb9", "#c3e08f"];
const STELE = ["#f2cf78", "#f3d68a", "#e3e7a6", "#c5df8e"];

// body outline (epidermis), with the dome at the tip
function outlinePts() {
  const L = [], Rr = [];
  for (let y = TOP; y <= DOME0; y += 10) { L.push([X0 - hw(y), y]); Rr.push([X0 + hw(y), y]); }
  const dome = [];
  for (let k = 1; k < 18; k++) { const th = -Math.PI / 2 + (k / 18) * Math.PI; dome.push([X0 - 34 * Math.cos(th) * -1 * -1, 0]); }
  return { L, Rr };
}
function bodyPath() {
  let d = `M${f(X0 - hw(TOP))} ${TOP}`;
  for (let y = TOP + 40; y <= DOME0; y += 40) d += `L${f(X0 - hw(y))} ${f(y)}`;
  d += `L${f(X0 - HW)} ${DOME0}A${HW} ${DOMED} 0 0 0 ${f(X0 + HW)} ${DOME0}`;
  for (let y = DOME0 - 40; y >= TOP; y -= 40) d += `L${f(X0 + hw(y))} ${f(y)}`;
  d += `L${f(X0 + hw(TOP))} ${TOP}Q${X0} ${TOP + 3} ${f(X0 - hw(TOP))} ${TOP}Z`;
  return d;
}
const BODY = bodyPath();
defs += `<clipPath id="cBody"><path d="${BODY}"/></clipPath>`;

/** A soft rounded quad (cell) from 4 corners, inset toward its centre. */
function cell(p, inset, rad) {
  const cx = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, cy = (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4;
  const q = p.map(([x, y]) => { const dx = cx - x, dy = cy - y, l = Math.hypot(dx, dy) || 1; return [x + (dx / l) * inset, y + (dy / l) * inset]; });
  let d = "";
  for (let i = 0; i < 4; i++) {
    const a = q[(i + 3) % 4], b = q[i], c = q[(i + 1) % 4];
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const ra = Math.min(rad, la / 2.2), rc = Math.min(rad, lc / 2.2);
    const s = [b[0] + (a[0] - b[0]) * ra / la, b[1] + (a[1] - b[1]) * ra / la], e = [b[0] + (c[0] - b[0]) * rc / lc, b[1] + (c[1] - b[1]) * rc / lc];
    d += (i ? "L" : "M") + `${f(s[0])} ${f(s[1])}Q${f(b[0])} ${f(b[1])} ${f(e[0])} ${f(e[1])}`;
  }
  return d + "Z";
}
const cellH = (y) => (y < 205 ? 25 : y < 385 ? 22 : y < 465 ? lerp(19, 6.5, (y - 385) / 80) : 5.6);

// ---- root hairs (under the body) ----
{
  const q = rng(21);
  let out = "", inn = "";
  for (const side of [-1, 1]) {
    for (let y = 212; y < 382; y += 7.2 + q() * 2.5) {
      const yy = y + (q() - 0.5) * 2;
      let L = y > 300 ? lerp(4, 80, smoothstep(384, 300, y)) : 80 + (q() - 0.5) * 14;
      L *= 0.85 + q() * 0.3;
      const x0 = X0 + side * (hw(yy) - 2.5);
      const pts = [[x0, yy]];
      const n = L < 20 ? 2 : 4, amp = Math.min(2.4, L / 25), ph = q() * 6, slope = -0.1 + q() * 0.32;
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        pts.push([x0 + side * L * t, yy + L * (slope + 0.16 * t) * t + Math.sin(t * 4.5 + ph) * amp * t]);
      }
      const d = smooth(pts, false);
      out += `<path d="${d}"/>`; inn += `<path d="${d}"/>`;
    }
  }
  body += `<g fill="none" stroke-linecap="round"><g stroke="#8d8458" stroke-width="3.2">${out}</g><g stroke="#fbf8e8" stroke-width="1.9">${inn}</g></g>`;
}

// ---- lateral root (drawn after the parent's cells, see below) ----
function lateralRoot() {
  // a young lateral root: starts at the stele (pericycle), breaks through the cortex
  const ox = X0 + 15, oy = 150, ang = -38, Lr = 100;
  const hwL = (x) => lerp(15, 11.5, Math.min(1, x / (Lr - 14)));
  let s = `<g transform="translate(${ox} ${oy}) rotate(${ang})">`;
  const top = [], bot = [];
  for (let x = 0; x <= Lr - 12; x += 8) { top.push([x, -hwL(x)]); bot.push([x, hwL(x)]); }
  const tipC = Lr - 12;
  const shape = `M${top.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}C${tipC + 8} ${-11.5} ${Lr} -6 ${Lr} 0C${Lr} 6 ${tipC + 8} 11.5 ${f(tipC)} ${f(hwL(tipC))}L${bot.reverse().map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`;
  defs += `<clipPath id="cLat"><path d="${shape}"/></clipPath>`;
  s += `<path d="${shape}" fill="#d9ebb6"/>`;
  s += `<g clip-path="url(#cLat)">`;
  const q = rng(31);
  const NL = 5;
  for (let c = 0; c < NL; c++) {
    let x = -q() * 6;
    while (x < Lr + 2) {
      const near = x > Lr - 40;
      const w = near ? 5 : 8 + q() * 3;
      const yA = (xx) => -hwL(xx) + (2 * hwL(xx) * c) / NL, yB = (xx) => -hwL(xx) + (2 * hwL(xx) * (c + 1)) / NL;
      const p = [[x, yA(x)], [x + w, yA(x + w)], [x + w, yB(x + w)], [x, yB(x)]];
      const st = c === 2 || (c === 1 || c === 3) && x < 30;
      const col = near ? (st ? "#cbe39a" : "#c0dc8c") : c === 2 ? "#f6dc98" : st ? "#efd690" : c === 0 || c === NL - 1 ? "#d2e6aa" : "#dcedbb";
      s += `<path d="${cell(p, 0.45, 1.6)}" fill="${col}" stroke="#7d9a52" stroke-width="0.45"/>`;
      if (near) s += `<circle cx="${f(x + w / 2)}" cy="${f((yA(x) + yB(x)) / 2)}" r="1.15" fill="#7b4c96"/>`;
      x += w;
    }
  }
  s += `</g>`;
  // its own small cap
  const cap = `M${Lr - 19} ${-12.2}C${Lr - 6} ${-13.5} ${Lr + 7} ${-8} ${Lr + 7} 0C${Lr + 7} 8 ${Lr - 6} 13.5 ${Lr - 19} 12.2C${Lr - 9} 9 ${Lr - 4} 5 ${Lr - 4} 0C${Lr - 4} -5 ${Lr - 9} -9 ${Lr - 19} -12.2Z`;
  s += `<path d="${cap}" fill="url(#capG)" stroke="#9a6a2a" stroke-width="0.6"/>`;
  s += `<path d="M${Lr - 12} ${-9}C${Lr - 1} -8 ${Lr + 2} -3 ${Lr + 2} 0C${Lr + 2} 3 ${Lr - 1} 8 ${Lr - 12} 9" fill="none" stroke="#b07a34" stroke-width="0.5" stroke-opacity="0.7"/>`;
  // outline only outside the parent root (inside it the primordium is embedded)
  s += `</g>`;
  // outline only outside the parent root (inside it the primordium is embedded)
  defs += `<clipPath id="cOut"><path d="M0 0H${W}V${H}H0Z${BODY}" clip-rule="evenodd"/></clipPath>`;
  s += `<g clip-path="url(#cOut)"><path d="${shape}" transform="translate(${ox} ${oy}) rotate(${ang})" fill="none" stroke="#4f6b2e" stroke-width="1"/></g>`;
  s += `<path d="${shape}" transform="translate(${ox} ${oy}) rotate(${ang})" fill="none" stroke="#4f6b2e" stroke-width="0.6" stroke-opacity="0.45" stroke-dasharray="0"/>`;
  return s;
}
// torn epidermis lips where the lateral root comes out
function lips() {
  const ex = X0 + hw(120);
  return `<path d="M${f(ex - 0.5)} ${f(99)}c3 -2 7 -2 10 0c-3 1 -7 2 -10 3z" fill="#cfe2a6" stroke="#4f6b2e" stroke-width="0.8"/><path d="M${f(ex - 0.5)} ${f(146)}c4 0 8 -2 10 -5c-3 0 -7 1 -10 2z" fill="#cfe2a6" stroke="#4f6b2e" stroke-width="0.8"/>`;
}

defs += radial("capG", [[0, "#f6d79a"], [0.6, "#eebf6c"], [1, "#dba04e"]], 'cx="0.5" cy="0.3" r="0.8"');
defs += linear("bodyShade", [[0, "#000", 0.07], [0.18, "#000", 0], [0.82, "#000", 0], [1, "#000", 0.09]], 'x1="0" y1="0" x2="1" y2="0"');

// ---- body cells ----
body += `<path d="${BODY}" fill="#dcecbc"/>`;
{
  const q = rng(11);
  let g = `<g clip-path="url(#cBody)">`;
  const ux = (u, y) => X0 - hw(y) + u * 2 * hw(y);
  for (let c = 0; c < NC; c++) {
    const u0 = c / NC, u1 = (c + 1) / NC;
    const isEpi = c === 0 || c === NC - 1, isStele = c >= 4 && c <= 6, isVessel = c === 5;
    let y = 562 - q() * 5;
    while (y > TOP - 30) {
      const h = cellH(y) * (0.88 + q() * 0.24);
      const y0 = y - h, y1 = y;
      const p = [[ux(u0, y0), y0], [ux(u1, y0), y0], [ux(u1, y1), y1], [ux(u0, y1), y1]];
      const ym = (y0 + y1) / 2;
      let col = zoneCol(ym, isEpi ? EPI : isStele ? STELE : CORTEX);
      if (isStele && ym < 385) col = mix(col, "#f2cf78", 0.15);
      if (isVessel && ym < 395) col = "#f8e3a4";
      g += `<path d="${cell(p, 0.5, Math.min(2.4, h / 3))}" fill="${col}" stroke="#7d9a52" stroke-width="0.5"/>`;
      const cx = (p[0][0] + p[1][0]) / 2;
      if (isVessel && ym < 395) {
        // annular/spiral thickenings of the xylem vessel
        let d = "";
        for (let yy = y0 + 2; yy < y1 - 1; yy += 3) d += `M${f(ux(u0, yy) + 1.2)} ${f(yy)}Q${f(cx)} ${f(yy + 1.2)} ${f(ux(u1, yy) - 1.2)} ${f(yy)}`;
        g += `<path d="${d}" fill="none" stroke="#c09440" stroke-width="0.7"/>`;
      } else if (ym > 465) {
        g += `<circle cx="${f(cx + (q() - 0.5) * 1.5)}" cy="${f(ym + (q() - 0.5) * 1)}" r="1.55" fill="#7b4c96"/>`;
      } else if (ym > 385) {
        g += `<path d="${cell([[p[0][0], y0 + 2], [p[1][0], y0 + 2], [p[2][0], y1 - 2], [p[3][0], y1 - 2]], 1.6, 2)}" fill="#ffffff" fill-opacity="0.38"/>`;
        g += `<circle cx="${f(cx + (q() - 0.5) * 2)}" cy="${f(y0 + 3.2)}" r="1.25" fill="#7b4c96" fill-opacity="0.85"/>`;
      } else {
        g += `<path d="${cell([[p[0][0], y0 + 2], [p[1][0], y0 + 2], [p[2][0], y1 - 2], [p[3][0], y1 - 2]], 1.5, 2.2)}" fill="#ffffff" fill-opacity="0.4"/>`;
        g += `<ellipse cx="${f(p[q() < 0.5 ? 0 : 1][0] + (q() < 0.5 ? 2.4 : -2.4) * (1))}" cy="${f(ym + (q() - 0.5) * h * 0.4)}" rx="1.1" ry="1.5" fill="#8a64a0" fill-opacity="0.75"/>`;
      }
      y = y0;
    }
  }
  body += g + `</g>`;
}
body += `<path d="${BODY}" fill="url(#bodyShade)"/>`;
body += `<path d="${BODY}" fill="none" stroke="#4f6b2e" stroke-width="1.1"/>`;
body += lateralRoot();
body += lips();

// ---- root cap ----
const TH = 1.5;
{
  const capOuter = (t, th) => {
    const k = t * smoothstep(TH, TH - 0.75, Math.abs(th));
    const w = lerp(HW, CAPW, k), y0 = lerp(DOME0, CAP0, k), dp = lerp(DOMED, CAPD, k);
    return [X0 + w * Math.sin(th), y0 + dp * Math.cos(th)];
  };
  // how far up the sides the cap reaches: TH (below)
  let shape = "";
  {
    const outer = [], inner = [];
    for (let k = 0; k <= 40; k++) { const th = -TH + (k / 40) * 2 * TH; outer.push(capOuter(1, th)); inner.push(capOuter(0, th)); }
    shape = "M" + outer.map(([x, y]) => `${f(x)} ${f(y)}`).join("L") + "L" + inner.reverse().map(([x, y]) => `${f(x)} ${f(y)}`).join("L") + "Z";
  }
  defs += `<clipPath id="cCap"><path d="${shape}"/></clipPath>`;
  body += `<path d="${shape}" fill="url(#capG)"/>`;
  let g = `<g clip-path="url(#cCap)">`;
  const q = rng(41);
  const layers = [0, 0.2, 0.42, 0.66, 1.0];
  for (let L = 0; L < layers.length - 1; L++) {
    const n = 9 + L * 2, off = (q() - 0.5) * 0.15;
    for (let m = -1; m <= n; m++) {
      const th0 = -TH + ((m + off) / n) * 2 * TH, th1 = -TH + ((m + 1 + off) / n) * 2 * TH;
      const p = [capOuter(layers[L], th0), capOuter(layers[L], th1), capOuter(layers[L + 1], th1), capOuter(layers[L + 1], th0)];
      const col = mix("#f5d495", "#e2a958", L / 3 + (q() - 0.5) * 0.15);
      g += `<path d="${cell(p, 0.5, 2.2)}" fill="${col}" stroke="#a8742f" stroke-width="0.5"/>`;
      const c = p.reduce((a, b) => [a[0] + b[0] / 4, a[1] + b[1] / 4], [0, 0]);
      if (q() < 0.6) g += `<circle cx="${f(c[0])}" cy="${f(c[1])}" r="1.1" fill="#8a5a2a" fill-opacity="0.55"/>`;
    }
  }
  body += g + `</g><path d="${shape}" fill="none" stroke="#8a5a22" stroke-width="1"/>`;
  // sloughed-off cap cells
  for (const [x, y, rx, ry, rot] of [[X0 - 22, 594, 5, 3.4, 0.5], [X0 + 25, 590, 4.6, 3.2, -0.6], [X0 + 34, 578, 4, 3, -1.1], [X0 - 33, 583, 4.2, 3, 1]])
    body += `<path d="${blob(q, x, y, rx, ry, 7, 0.1, rot)}" fill="#f0c67a" stroke="#a8742f" stroke-width="0.6"/><circle cx="${x}" cy="${y}" r="0.9" fill="#8a5a2a" fill-opacity="0.5"/>`;
}

writeFileSync(process.argv[2], svgDoc(W, H, defs, body));
