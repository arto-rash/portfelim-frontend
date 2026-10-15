import { spline, rng, blob, svg, rad, lin, f } from "./lib.mjs";
const Wd = 400, H = 500;
const ink = "#3a2a1c";
const cx = 200, ey = 196, erx = 150, ery = 34;
const E = (a) => [cx + Math.cos(a) * erx, ey + Math.sin(a) * ery];
// soil block
const soilTop = [[12,410],[60,404],[110,408],[160,402],[200,404],[250,401],[300,406],[350,402],[388,407]];
const soilD = `M12 410` + spline(soilTop, false).slice(spline(soilTop, false).indexOf("C")) + `L388 540Q388 548 380 548L20 548Q12 548 12 540Z`;
// mycelium: branching random walks
const r = rng(19);
let hy = [];
function grow(x, y, ang, len, depth) {
  const pts = [[x, y]];
  for (let i = 0; i < len; i++) {
    ang += (r() - 0.5) * 0.7;
    x += Math.cos(ang) * 9; y += Math.sin(ang) * 9;
    if (y < 424) { y = 424 + r() * 3; ang = 0.3 + Math.abs(ang) * 0.5; }
    if (y > 538 || x < 20 || x > 380) break;
    pts.push([x, y]);
    if (depth < 3 && r() < 0.16) grow(x, y, ang + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), Math.floor(len * 0.6), depth + 1);
  }
  if (pts.length > 2) { hy.push({ d: spline(pts, false), w: Math.max(0.6, 1.6 - depth * 0.4) }); if (depth === 0) process.stderr.write(JSON.stringify(pts.slice(3, 9).map((p) => [f(p[0]), f(p[1] - 50)])) + "\n"); }
}
for (const a of [0.15, 0.7, 1.15, 1.6, 2.0, 2.45, 2.95]) grow(200 + Math.cos(a) * 14, 430 + Math.sin(a) * 6, a, 16 + Math.floor(r() * 10), 0);
const myc = hy.map((h) => `<path d="${h.d}" fill="none" stroke="#8a6640" stroke-width="${f(h.w + 1.1)}" stroke-linecap="round" opacity="0.55"/>`).join("") +
  hy.map((h) => `<path d="${h.d}" fill="none" stroke="#fbf6ea" stroke-width="${f(h.w)}" stroke-linecap="round"/>`).join("");
// pebbles
let peb = "";
const q = rng(4);
for (let i = 0; i < 18; i++) { const x = 25 + q() * 350, y = 425 + q() * 110; if (Math.abs(x - 200) < 50 && y < 450) continue; peb += `<path d="${blob(x, y, 3 + q() * 5, 2 + q() * 3, 7, 0.15, i + 2)}" fill="url(#peb)" stroke="#5a4636" stroke-width="0.6"/>`; }
// gills
let gills = "";
for (let i = 0; i < 120; i++) {
  const a = i / 120 * Math.PI * 2, [x, y] = E(a);
  const ix = cx + Math.cos(a) * 26, iy = ey + 4 + Math.sin(a) * 6;
  gills += `<path d="M${f(ix)} ${f(iy)}L${f(x)} ${f(y)}" stroke="#a88660" stroke-width="${i % 2 ? 0.5 : 0.8}" opacity="0.75"/>`;
}
// cap: dome + back arc of rim
const capD = `M${cx - erx} ${ey}C${cx - erx - 6} ${ey - 40} ${cx - 104} ${ey - 116} ${cx} ${ey - 118}C${cx + 104} ${ey - 116} ${cx + erx + 6} ${ey - 40} ${cx + erx} ${ey}A${erx} ${ery} 0 0 0 ${cx - erx} ${ey}Z`;
let fib = "";
const fr = rng(8);
for (let i = 0; i < 26; i++) { const t = 0.08 + i / 26 * 0.84, a = Math.PI * (1 + t); const x0 = cx + Math.cos(a) * 40, y0 = ey - 112 + Math.sin(a) * 10; const x1 = cx + Math.cos(a) * (erx - 6), y1 = ey - 10 + Math.sin(a) * ery * 0.8 + (fr() - 0.5) * 4; fib += `<path d="M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2 + Math.cos(a) * 30)} ${f((y0 + y1) / 2 - 20)} ${f(x1)} ${f(y1)}" fill="none" stroke="#6b3a17" stroke-width="0.7" opacity="${f(0.15 + fr() * 0.2)}"/>`; }
// stem
const stemD = `M178 206C181 260 176 320 172 372C169 392 164 404 166 416C170 432 230 432 234 416C236 404 231 392 228 372C224 320 219 260 222 206Z`;
// ring (annulus): skirt
const ringD = `M180 236C176 246 166 258 158 266C164 272 172 268 178 274C186 279 192 272 200 277C208 272 214 279 222 274C228 268 236 272 242 266C234 258 224 246 220 236C214 240 186 240 180 236Z`;
let ringLines = "";
for (const x of [172, 184, 196, 206, 216, 228]) ringLines += `<path d="M${200 + (x - 200) * 0.45} 241Q${x} 258 ${x + (x - 200) * 0.1} 270" fill="none" stroke="#b9a582" stroke-width="0.6"/>`;
// volva
const volvaBack = `<path d="M160 392C164 384 236 384 240 392C236 398 164 398 160 392Z" fill="#a8916c" stroke="${ink}" stroke-width="0.9"/>`;
const volvaD = `M160 392C153 406 154 426 168 437C184 447 216 447 232 437C246 426 247 406 240 392C236 399 233 393 228 399C223 394 219 402 213 399C208 404 204 398 199 402C194 398 190 404 185 399C180 402 176 395 171 399C167 394 164 399 160 392Z`;
// grass
const grass = [[60, 406, -0.3, 30], [70, 405, 0.2, 22], [84, 407, -0.1, 18], [128, 405, 0.25, 26], [138, 404, -0.2, 20], [262, 403, 0.2, 24], [272, 403, -0.25, 30], [282, 404, 0.1, 18], [350, 403, 0.3, 26], [358, 404, -0.15, 20]].map(([x, y, l, h]) => `<path d="M${x - 2} ${y + 2}Q${x + l * h * 0.3} ${y - h * 0.6} ${x + l * h} ${y - h}Q${x + l * h * 0.2} ${y - h * 0.5} ${x + 2} ${y + 2}Z" fill="url(#gr)" stroke="#3e6b1f" stroke-width="0.6"/>`).join("");
// young fruit body (button) on mycelium
const button = `<path d="M318 408C316 396 318 388 320 384L330 384C332 388 334 396 332 408Z" fill="url(#stem)" stroke="${ink}" stroke-width="0.9"/><path d="M308 388C308 372 316 364 325 364C334 364 342 372 342 388C334 392 316 392 308 388Z" fill="url(#cap)" stroke="${ink}" stroke-width="1"/>`;
const defs = [
  lin("soil", [[0, "#9a6d43"], [0.15, "#86593a"], [1, "#5e3d25"]], 'x1="0" y1="0" x2="0" y2="1"'),
  rad("peb", [[0, "#b3a493"], [1, "#7d6b5a"]], 'cx="0.35" cy="0.35"'),
  rad("cap", [[0, "#d99a58"], [0.45, "#b06b33"], [0.85, "#86471f"], [1, "#6e3818"]], 'cx="0.42" cy="0.28" r="0.75"'),
  rad("gill", [[0, "#8d6a45"], [0.35, "#cfae84"], [0.75, "#ead3b0"], [1, "#f3e3c6"]], 'cx="0.5" cy="0.62" r="0.62"'),
  lin("stem", [[0, "#d6c4a2"], [0.35, "#fbf5e8"], [0.7, "#efe4cc"], [1, "#c9b48e"]]),
  lin("ring", [[0, "#ddd0b4"], [0.4, "#fffaf0"], [1, "#d3c29f"]]),
  lin("volva", [[0, "#dccdb0"], [0.4, "#fbf6ec"], [1, "#cdb994"]]),
  lin("gr", [[0, "#8cc04e"], [1, "#4f8a2a"]], 'x1="0" y1="0" x2="0" y2="1"'),
  lin("rs", [[0, "#6b4a25", 0.32], [1, "#6b4a25", 0]], 'x1="0" y1="0" x2="0" y2="1"'),
  rad("hl", [[0, "#fff", 0.45], [1, "#fff", 0]]),
  `<clipPath id="sc"><path d="${stemD}"/></clipPath>`,
  `<clipPath id="gc"><ellipse cx="${cx}" cy="${ey}" rx="${erx}" ry="${ery}"/></clipPath>`,
].join("");
process.stdout.write(svg(Wd, H, defs, ['<g transform="translate(0 -50)">',
  `<path d="${soilD}" fill="url(#soil)" stroke="${ink}" stroke-width="1.2"/>`,
  peb, myc,
  volvaBack, `<path d="${stemD}" fill="url(#stem)" stroke="${ink}" stroke-width="1.2"/>`,
  `<path d="${volvaD}" fill="url(#volva)" stroke="${ink}" stroke-width="1.1"/>`,
  grass, button,
  // underside with gills
  `<ellipse cx="${cx}" cy="${ey}" rx="${erx}" ry="${ery}" fill="url(#gill)"/>`,
  `<g clip-path="url(#gc)">${gills}</g>`,
  `<path d="M${cx - erx + 2} ${ey + 1}A${erx - 2} ${ery - 2} 0 0 0 ${cx + erx - 2} ${ey + 1}" fill="none" stroke="#86471f" stroke-width="4"/>`,
  `<ellipse cx="${cx}" cy="${ey}" rx="${erx}" ry="${ery}" fill="none" stroke="${ink}" stroke-width="1.2"/>`,
  `<path d="${capD}" fill="url(#cap)" stroke="${ink}" stroke-width="1.3"/>`,
  `<ellipse cx="160" cy="112" rx="50" ry="18" fill="url(#hl)" transform="rotate(-14 160 112)"/>`,
  // stem top over gills
  `<path d="M180 204C181 196 219 196 220 204L222 236L178 236Z" fill="url(#stem)"/>`,
  `<path d="M180 204L178 236M220 204L222 236" stroke="${ink}" stroke-width="1.2" fill="none"/>`,
  `<path d="M176 202C182 196 218 196 224 202" fill="none" stroke="${ink}" stroke-width="1"/>`,
  `<path d="M176 272C190 284 210 284 224 272L225 318C210 324 190 324 175 318Z" fill="url(#rs)" clip-path="url(#sc)"/>`,
  `<path d="${ringD}" fill="url(#ring)" stroke="${ink}" stroke-width="1.1"/>`, ringLines, '</g>',
].join("")));
