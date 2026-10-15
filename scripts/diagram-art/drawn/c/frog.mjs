import { writeFileSync } from "node:fs";
import { cr, sample, offset, lerp, pol, deg, tube, svgDoc, f } from "./lib.mjs";

const W = 460, H = 330, SC = 1.3, TX = -34, TY = -90.2;
const OUT = "#2d4a1b", OUT2 = "#3b5a24";
// a finger/toe: tapered, slightly curved, with a rounded, a little swollen tip
function digit(base, tip, w0, w1, bend = 0) {
  const dx = tip[0] - base[0], dy = tip[1] - base[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const at = (u, w) => [base[0] + ux * L * u + nx * (w + bend * Math.sin(Math.PI * u)), base[1] + uy * L * u + ny * (w + bend * Math.sin(Math.PI * u))];
  const wm = (w0 + w1) / 2 * 0.8;
  const side = (sg) => [at(0, sg * w0 / 2), at(0.45, sg * wm / 2), at(0.78, sg * w1 * 0.4), at(0.9, sg * w1 / 2)];
  const r = w1 / 2, c = at(0.9 + r / L * 0, 0);
  const cap = [-0.7, 0, 0.7].map((a) => [c[0] + (ux * Math.cos(a) - nx * Math.sin(a)) * r * 1.3, c[1] + (uy * Math.cos(a) - ny * Math.sin(a)) * r * 1.3]);
  return cr([...side(1), cap[0], cap[1], cap[2], ...side(-1).reverse()]);
}

const defs = `
<linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8dbb52"/><stop offset="0.55" stop-color="#76a540"/><stop offset="1" stop-color="#5e8a32"/></linearGradient>
<linearGradient id="belly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9eab6"/><stop offset="1" stop-color="#cfd38e"/></linearGradient>
<linearGradient id="limb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86b44c"/><stop offset="1" stop-color="#5d8a30"/></linearGradient>
<linearGradient id="limbArm" x1="0" y1="194" x2="0" y2="290" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#7aaa45"/><stop offset="1" stop-color="#5d8a30"/></linearGradient>
<linearGradient id="limbFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f8a34"/><stop offset="1" stop-color="#466c25"/></linearGradient>
<linearGradient id="web" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9cb72"/><stop offset="1" stop-color="#cfe0a2"/></linearGradient>
<radialGradient id="iris" cx="0.45" cy="0.4" r="0.6"><stop offset="0" stop-color="#f7d774"/><stop offset="0.7" stop-color="#d79a2b"/><stop offset="1" stop-color="#8a5a12"/></radialGradient>
<radialGradient id="tymp" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#b9a46a"/><stop offset="1" stop-color="#7d6a3a"/></radialGradient>
<radialGradient id="spot" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#3f5a22"/><stop offset="0.75" stop-color="#46632a"/><stop offset="1" stop-color="#4f6e2c" stop-opacity="0.6"/></radialGradient>
<radialGradient id="shadow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#000" stop-opacity="0.22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
`;
let b = "";
// ground shadow
b += `<ellipse cx="220" cy="300" rx="175" ry="13" fill="url(#shadow)"/>`;

// far-side forelimb (darker), peeking behind the near one
const farArm = [[150, 214], [140, 246], [128, 272], [116, 286], [104, 292], [118, 296], [136, 292], [150, 276], [162, 248], [166, 222]];
b += `<path d="${cr(farArm)}" fill="url(#limbFar)" stroke="${OUT}" stroke-width="1"/>`;
for (const tip of [[94, 295], [100, 300], [114, 301]]) {
  const palm = [118, 290];
  b += `<path d="${digit(palm, tip, 6, 4.4)}" fill="#5a8432" stroke="${OUT}" stroke-width="0.8"/>`;
}

// body (head + trunk), tilted up toward the head as in a sitting frog
const body = [
  [40, 146], [46, 132], [62, 120], [84, 108], [112, 98], [146, 96], [186, 100], [230, 106], [272, 110], [306, 112], [334, 122],
  [354, 146], [362, 182], [354, 222], [334, 254], [306, 270], [262, 266], [214, 248], [170, 226], [130, 204], [94, 186], [62, 168], [44, 158],
];
const bodyD = cr(body);
b += `<clipPath id="bodyclip"><path d="${bodyD}"/></clipPath>`;
b += `<path d="${bodyD}" fill="url(#skin)"/>`;
b += `<g clip-path="url(#bodyclip)">`;
b += `<path d="${cr([[30, 156], [70, 166], [120, 182], [170, 202], [230, 222], [290, 236], [350, 236], [400, 250], [400, 300], [30, 300]])}" fill="url(#belly)"/>`;
for (const [x, y, rx, ry, r] of [[196, 124, 12, 7, 4], [238, 128, 11, 7, 8], [278, 132, 11, 7, 12], [312, 140, 9, 6, 30], [214, 150, 9, 6, 8], [258, 158, 10, 6, 14], [178, 140, 7, 5, 0], [300, 170, 8, 6, 40], [228, 178, 7, 5, 10]])
  b += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})" fill="url(#spot)" opacity="0.85"/>`;
b += `<path d="${cr([[60, 124], [100, 106], [150, 102], [220, 108], [290, 114], [330, 126], [290, 120], [200, 116], [120, 114], [70, 130]])}" fill="#b5d67a" opacity="0.35"/>`;
b += `<path d="${cr([[210, 252], [240, 230], [290, 200], [320, 160], [340, 150], [350, 230], [300, 260]])}" fill="#2d4a1b" opacity="0.18" transform="translate(-8 4)"/>`;
const fold = [[156, 114], [200, 112], [250, 118], [300, 124], [336, 140]];
b += `<path d="${cr(fold, false)}" fill="none" stroke="#cfe08f" stroke-width="3.4" stroke-linecap="round" opacity="0.85"/>`;
b += `<path d="${cr(fold, false)}" fill="none" stroke="#557d2e" stroke-width="0.6" transform="translate(0 2.4)" opacity="0.7"/>`;
b += `</g>`;
b += `<path d="${bodyD}" fill="none" stroke="${OUT}" stroke-width="1.4"/>`;

// near hind limb: foot (webbed) under the shank, thigh on top
const toes = [[[264, 280], [218, 262]], [[262, 284], [186, 266]], [[260, 288], [162, 282]], [[258, 292], [154, 302]], [[256, 296], [190, 318]]];
const webPts = [lerp(toes[0][0], toes[0][1], 0.1)];
toes.forEach(([bs, t], i) => {
  if (i > 0) webPts.push(lerp(bs, t, 0.84));
  webPts.push(lerp(bs, t, 0.92));
  if (i < toes.length - 1) { const [b2, t2] = toes[i + 1]; webPts.push(lerp(bs, t, 0.84), lerp(lerp(bs, t, 0.64), lerp(b2, t2, 0.64), 0.3), lerp(lerp(bs, t, 0.64), lerp(b2, t2, 0.64), 0.7)); }
});
webPts.push(lerp(toes[4][0], toes[4][1], 0.1), [270, 294]);
b += `<path d="${cr(webPts)}" fill="url(#web)" stroke="${OUT2}" stroke-width="0.9" stroke-linejoin="round" opacity="0.95"/>`;
toes.forEach(([bs, t], i) => {
  b += `<path d="${digit(bs, t, 8, 5.2, i < 2 ? -1.5 : 1.5)}" fill="#6e9a3b" stroke="${OUT}" stroke-width="0.8"/>`;
});
const tarsus = [[350, 258], [348, 276], [326, 288], [290, 294], [256, 294], [248, 284], [262, 276], [300, 270], [330, 256]];
b += `<path d="${cr(tarsus)}" fill="url(#limb)" stroke="${OUT}" stroke-width="1.1"/>`;
const shank = [[222, 236], [240, 254], [280, 264], [324, 270], [350, 270], [362, 256], [352, 242], [318, 238], [276, 232], [240, 222]];
b += `<path d="${cr(shank)}" fill="url(#limb)" stroke="${OUT}" stroke-width="1.2"/>`;
const thigh = [[326, 134], [352, 152], [362, 188], [350, 222], [318, 240], [276, 246], [232, 246], [214, 236], [222, 220], [256, 204], [296, 180], [314, 154]];
b += `<path d="${cr(thigh)}" fill="url(#limb)" stroke="${OUT}" stroke-width="1.2"/>`;
for (const [x, y, rx, ry, r] of [[290, 214, 10, 5, -28], [326, 186, 9, 5, -55], [254, 230, 7, 4, -12]])
  b += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})" fill="url(#spot)" opacity="0.8"/>`;
for (const [x, y, rx, ry, r] of [[300, 256, 8, 3.5, 8], [262, 246, 6, 3, 15]])
  b += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${x} ${y})" fill="url(#spot)" opacity="0.7"/>`;

// near forelimb
const arm = [[146, 194], [176, 202], [192, 230], [186, 250], [168, 268], [156, 290], [140, 290], [148, 266], [164, 244], [158, 222]];
b += `<path d="${cr(arm)}" fill="url(#limbArm)"/>`;
b += `<path d="${cr([[178, 204], [192, 230], [186, 250], [168, 268], [156, 290], [140, 290], [148, 266], [164, 244], [157, 222], [152, 210]], false)}" fill="none" stroke="${OUT}" stroke-width="1.2" stroke-linecap="round"/>`;
const palm = [148, 288];
for (const tip of [[116, 293], [122, 304], [142, 309], [166, 306]]) {
  b += `<path d="${digit(palm, tip, 6.5, 4.6)}" fill="#76a442" stroke="${OUT}" stroke-width="0.8"/>`;
}

// mouth line
b += `<path d="${cr([[42, 150], [64, 158], [96, 164], [126, 164], [150, 158]], false)}" fill="none" stroke="${OUT}" stroke-width="1.3" stroke-linecap="round"/>`;
// nostril
b += `<ellipse cx="60" cy="126" rx="3.4" ry="2.2" transform="rotate(-30 60 126)" fill="#1e2a12"/>`;
// eardrum (tympanum)
b += `<circle cx="152" cy="130" r="12" fill="url(#tymp)" stroke="#4d4220" stroke-width="1.1"/>`;
b += `<circle cx="152" cy="130" r="8.4" fill="none" stroke="#cbbb84" stroke-width="0.8" opacity="0.7"/>`;
// eye
b += `<path d="${cr([[86, 108], [92, 88], [110, 76], [132, 78], [142, 94], [138, 110], [112, 116]])}" fill="url(#skin)" stroke="${OUT}" stroke-width="1.2"/>`;
b += `<path d="${cr([[96, 86], [106, 78], [122, 77], [134, 84]], false)}" fill="none" stroke="#b6d77a" stroke-width="2" stroke-linecap="round" opacity="0.8"/>`;
b += `<circle cx="115" cy="96" r="13.5" fill="url(#iris)" stroke="#3a2a10" stroke-width="1"/>`;
b += `<ellipse cx="115" cy="96" rx="8.5" ry="4.4" fill="#111"/>`;
b += `<ellipse cx="110" cy="91" rx="3" ry="2" fill="#fff" opacity="0.85"/>`;
b += `<path d="${cr([[101, 90], [108, 83], [118, 81], [128, 84], [131, 89]], false)}" fill="none" stroke="#3a2a10" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/>`;

writeFileSync(process.argv[2], svgDoc(W, H, `<g transform="translate(${TX} ${TY}) scale(${SC})">${b}</g>`, defs));
