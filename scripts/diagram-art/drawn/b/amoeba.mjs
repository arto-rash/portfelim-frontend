import { spline, rng, blob, pip, svg, rad, lin, f } from "./lib.mjs";
const Wd = 460, H = 360;
const body = [
  [30,130],[36,110],[56,100],[90,112],[122,116],
  [140,90],[150,56],[170,34],[196,30],[214,46],[220,80],[238,106],
  [284,104],[330,90],[372,78],[408,80],[432,96],[438,116],[428,132],[408,140],[388,142],[372,148],
  [366,162],[372,176],
  [390,180],[412,182],[432,192],[438,212],[422,230],[396,236],[366,238],
  [338,250],[328,282],[324,314],[308,334],[284,330],[274,300],[264,272],[240,264],
  [200,268],[156,274],[120,298],[96,320],[74,320],[66,302],[80,280],[100,250],
  [96,214],[74,180],[46,150]
];
const D = spline(body);
const r = rng(7);
let gran = "";
for (let i = 0; i < 1100; i++) {
  const x = 30 + r() * 390, y = 25 + r() * 320;
  if (!pip(body, x, y)) continue;
  const s = 0.5 + r() * 1.1;
  gran += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}" fill="${r() < 0.5 ? "#6f8aa6" : "#8aa0b8"}" opacity="${f(0.45 + r() * 0.45)}"/>`;
}
// lipid droplets / crystals
let drops = "";
for (let i = 0; i < 26; i++) {
  const x = 60 + r() * 320, y = 50 + r() * 270;
  if (!pip(body, x, y)) continue;
  drops += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.8 + r() * 1.6)}" fill="url(#drop)" stroke="#8a7a40" stroke-width="0.4"/>`;
}
const defs = [
  rad("endo", [[0, "#e4edf3"], [0.65, "#c9d8e5"], [1, "#b3c6d8"]], 'cx="0.48" cy="0.55" r="0.62"'),
  rad("nuc", [[0, "#9aa6e6"], [0.6, "#5f6fc6"], [1, "#3c4a9e"]], 'cx="0.4" cy="0.38" r="0.7"'),
  rad("nucl", [[0, "#3a4590"], [1, "#27306d"]]),
  rad("cv", [[0, "#ffffff"], [0.55, "#dff3fc"], [1, "#8fcbea"]], 'cx="0.42" cy="0.38" r="0.65"'),
  rad("fv", [[0, "#fff8e6"], [0.7, "#fbe6bf"], [1, "#f0cf96"]], 'cx="0.45" cy="0.4" r="0.65"'),
  rad("food", [[0, "#c58b4c"], [1, "#8c5a2a"]], 'cx="0.4" cy="0.35"'),
  rad("alga", [[0, "#b9e27a"], [0.7, "#6fb43a"], [1, "#468a22"]], 'cx="0.4" cy="0.35" r="0.7"'),
  rad("drop", [[0, "#fffbe0"], [1, "#e9d98c"]], 'cx="0.35" cy="0.35"'),
  `<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.5"/></filter>`,
  `<clipPath id="bc"><path d="${D}"/></clipPath>`,
].join("");
const stroke = "#2b3a48";
const cv = (cx, cy, rr) => {
  let v = "";
  const rr2 = rng(11);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rr2() * 0.4, d = rr + 4 + rr2() * 5; v += `<circle cx="${f(cx + Math.cos(a) * d)}" cy="${f(cy + Math.sin(a) * d)}" r="${f(1.2 + rr2() * 1.6)}" fill="#cbe9f7" stroke="#5a9cc2" stroke-width="0.5"/>`; }
  return v + `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="url(#cv)" stroke="#3f86b0" stroke-width="1"/><ellipse cx="${cx - rr * 0.35}" cy="${cy - rr * 0.4}" rx="${rr * 0.32}" ry="${rr * 0.18}" fill="#fff" opacity="0.85" transform="rotate(-30 ${cx - rr * 0.35} ${cy - rr * 0.4})"/>`;
};
const fv = (cx, cy, rr, seed, kind) => {
  let v = `<path d="${blob(cx, cy, rr, rr * 0.92, 8, 0.05, seed)}" fill="url(#fv)" stroke="#a7834a" stroke-width="0.9"/>`;
  if (kind === "alga") v += `<ellipse cx="${cx}" cy="${cy}" rx="${rr * 0.55}" ry="${rr * 0.42}" fill="url(#alga)" stroke="#3d6e1e" stroke-width="0.7" opacity="0.8" transform="rotate(25 ${cx} ${cy})"/>`;
  else { const q = rng(seed); for (let i = 0; i < 5; i++) { const a = q() * 6.28, d = q() * rr * 0.4; v += `<path d="${blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr * 0.22, rr * 0.18, 6, 0.25, seed + i)}" fill="url(#food)" stroke="#6e4520" stroke-width="0.4"/>`; } }
  return v;
};
const nucleus = `<g transform="rotate(-18 205 182)"><ellipse cx="205" cy="182" rx="30" ry="22" fill="url(#nuc)" stroke="#283480" stroke-width="1.1"/>` +
  (() => { const q = rng(5); let s = ""; for (let i = 0; i < 26; i++) { const a = q() * 6.28, d = Math.sqrt(q()) * 0.8; s += `<circle cx="${f(205 + Math.cos(a) * 30 * d)}" cy="${f(182 + Math.sin(a) * 22 * d)}" r="${f(0.8 + q() * 1.1)}" fill="#2c3787" opacity="0.7"/>`; } return s; })() +
  `<ellipse cx="196" cy="174" rx="9" ry="4" fill="#fff" opacity="0.28"/></g>`;
// alga being engulfed (green flagellate-like cell)
const alga = `<g transform="rotate(-8 396 161)"><path d="M411 160c10-3 22 0 34-5M411 162c11 3 20 8 34 7" fill="none" stroke="#3d6e1e" stroke-width="0.8"/>` +
  `<ellipse cx="396" cy="161" rx="15" ry="11.5" fill="url(#alga)" stroke="#2f5a16" stroke-width="1"/><ellipse cx="393" cy="163" rx="5" ry="4.2" fill="#e8f3c8" stroke="#4a7d26" stroke-width="0.6"/><circle cx="408" cy="158" r="2" fill="#d63a2a"/></g>`;
const out = svg(Wd, H, defs, [
  `<path d="${D}" fill="url(#endo)"/>`,
  `<g clip-path="url(#bc)">${gran}${drops}`,
  `<path d="${D}" fill="none" stroke="#f1f7fa" stroke-width="26" stroke-linejoin="round" filter="url(#soft)"/>`,
  `<path d="${D}" fill="none" stroke="#f6fafc" stroke-width="10" stroke-linejoin="round"/></g>`,
  fv(150, 222, 14, 21, "food"), fv(262, 150, 11, 33, "food"), fv(300, 214, 16, 41, "alga"), fv(120, 172, 8, 51, "food"),
  nucleus, cv(206, 236, 12),
  `<path d="${D}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>`,
  alga,
].join(""));
process.stdout.write(out);
