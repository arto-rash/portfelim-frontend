import { test } from "node:test";
import assert from "node:assert/strict";
import { ANIONS, CATIONS, isVolatile, renderSolubility, solubility, solubilityAt, solubilityLayout, type SolubilityFigure } from "./solubility";
import { activityAt, activityLayout, renderActivity, SERIES, type ActivityFigure } from "./activity";
import { INDICATORS, phAt, phLayout, phX, renderPh, type PhFigure } from "./ph";

const sol = (more: Partial<SolubilityFigure> = {}): SolubilityFigure => ({ v: 1, kind: "solubility", ...more });
const act = (more: Partial<ActivityFigure> = {}): ActivityFigure => ({ v: 1, kind: "activity", ...more });
const ph = (more: Partial<PhFigure> = {}): PhFigure => ({ v: 1, kind: "ph", ...more });

test("every cell of the solubility table has a value", () => {
  for (const a of ANIONS) for (const c of CATIONS) assert.match(solubility(c, a) ?? "", /^[RMN-]$/, `${c} ${a}`);
  assert.equal(solubility("Xx+", "Cl-"), null);
  assert.equal(solubility("Na+", "Xx-"), null);
});

test("the solubility table agrees with the school table", () => {
  // R soluble, M slightly soluble, N insoluble, - does not exist / decomposes.
  const expected: [string, string, string][] = [
    ["Ag+", "Cl-", "N"], ["Ag+", "Br-", "N"], ["Ag+", "I-", "N"], ["Ag+", "OH-", "-"], ["Ag+", "NO3-", "R"], ["Ag+", "SO42-", "M"], ["Ag+", "F-", "R"], ["Ag+", "CH3COO-", "M"],
    ["Ca2+", "SO42-", "M"], ["Ca2+", "OH-", "M"], ["Ca2+", "CO32-", "N"], ["Ca2+", "F-", "N"], ["Ca2+", "PO43-", "N"],
    ["Ba2+", "SO42-", "N"], ["Ba2+", "OH-", "R"], ["Ba2+", "CO32-", "N"], ["Ba2+", "Cl-", "R"],
    ["Pb2+", "Cl-", "M"], ["Pb2+", "I-", "N"], ["Pb2+", "SO42-", "N"], ["Pb2+", "S2-", "N"], ["Pb2+", "NO3-", "R"],
    ["Al3+", "S2-", "-"], ["Al3+", "CO32-", "-"], ["Al3+", "OH-", "N"], ["Al3+", "SO42-", "R"],
    ["Fe3+", "CO32-", "-"], ["Fe3+", "I-", "-"], ["Fe3+", "OH-", "N"], ["Fe2+", "S2-", "N"], ["Fe2+", "OH-", "N"],
    ["Cu2+", "CO32-", "-"], ["Cu2+", "I-", "-"], ["Cu2+", "OH-", "N"], ["Cu2+", "S2-", "N"], ["Cu2+", "SO42-", "R"],
    ["Mg2+", "OH-", "N"], ["Mg2+", "SO42-", "R"], ["Sr2+", "SO42-", "N"], ["Hg2+", "I-", "N"], ["Hg2+", "OH-", "-"], ["Hg2+", "Br-", "M"],
    ["H+", "SiO32-", "N"], ["H+", "PO43-", "R"], ["H+", "S2-", "R"], ["Na+", "PO43-", "R"], ["K+", "SiO32-", "R"], ["NH4+", "OH-", "R"], ["Zn2+", "S2-", "N"],
  ];
  assert.ok(expected.length >= 25);
  for (const [c, a, v] of expected) assert.equal(solubility(c, a), v, `${c} ${a}`);
  // Every nitrate and every sodium, potassium and ammonium salt dissolves (Sn(NO₃)₂ is "—" in the table).
  for (const c of CATIONS) if (c !== "Sn2+") assert.equal(solubility(c, "NO3-"), "R", c);
  for (const a of ANIONS) for (const c of ["Na+", "K+"]) assert.equal(solubility(c, a), "R", `${c} ${a}`);
  assert.ok(isVolatile("H+", "CO32-") && isVolatile("H+", "S2-") && isVolatile("H+", "SO32-") && !isVolatile("H+", "Cl-"));
});

test("the solubility table draws letters by language, a legend, and marks", () => {
  const full = renderSolubility(sol({ marks: [{ cation: "Ag+", anion: "Cl-", hidden: true }, { cation: "Ba2+", anion: "SO42-", n: 2 }, { cation: "Cu2+", anion: "OH-", color: "blue" }] }));
  assert.match(full.svg, /data-el="cell:Ag\+\|Cl-"><rect[^>]*fill="#ffffff"[^>]*\/><text[^>]*>\?<\/text>/);
  assert.match(full.svg, />həll olmur \(çöküntü\)</);
  assert.match(full.svg, />Ç</);
  assert.match(full.svg, /fill="#93c5fd"/);
  assert.match(full.svg, /<circle[^>]*\/><text[^>]*>2<\/text>/);
  assert.match(full.svg, /SO<\/tspan><tspan font-size="[\d.]+" dy="[\d.]+">4<\/tspan><tspan font-size="[\d.]+" dy="-[\d.]+">2−/);
  assert.equal((full.svg.match(/data-el="cell:/g) ?? []).length, 22 * 13);
  const ru = renderSolubility(sol({ lang: "ru" })).svg;
  assert.match(ru, />Н</);
  assert.match(ru, />малорастворимо</);
  assert.match(renderSolubility(sol({ lang: "en" })).svg, />sS</);
  // Colours off: every cell white, so they cannot give the answer away.
  const plain = renderSolubility(sol({ show: { colors: false } })).svg;
  assert.ok(!/#fde2e4|#dcfce7|#fef3c7/.test(plain));
});

test("the part view shows the picked ions in the books' order and fits a phone", () => {
  const f = sol({ view: "part", cations: ["Cu2+", "Na+", "Bogus"], anions: ["NO3-", "OH-"] });
  const L = solubilityLayout(f);
  assert.deepEqual(L.cationIds, ["Na+", "Cu2+"]);
  assert.deepEqual(L.anionIds, ["OH-", "NO3-"]);
  assert.deepEqual(solubilityAt(f, L.x0 + L.w * 1.5, L.y0 + 2), { cation: "Cu2+", anion: "OH-" });
  assert.equal(solubilityAt(f, 2, 2), null);
  assert.ok(renderSolubility(sol({ view: "part" })).width <= 360);
});

test("the activity series is in the school order, hydrogen in brackets", () => {
  assert.equal(SERIES.join(" "), "Li K Ba Ca Na Mg Al Mn Zn Cr Fe Ni Sn Pb H2 Cu Hg Ag Pt Au");
  const r = renderActivity(act({ marks: [{ symbol: "Fe", hidden: true }, { symbol: "Cu", n: 1 }, { symbol: "Zn", color: "yellow" }], show: { bands: true } }));
  assert.ok(!/>Fe</.test(r.svg), "a hidden metal is not drawn");
  assert.match(r.svg, /data-el="metal:Fe"[^]*?>\?<\/text>/);
  assert.match(r.svg, />Metalların fəallığı azalır</);
  assert.match(r.svg, />Turşulardan H₂ çıxarır</);
  assert.match(r.svg, /\(H<tspan[^>]*>2<\/tspan>/);
  assert.match(renderActivity(act({ lang: "ru" })).svg, />Активность металлов уменьшается</);
  const wrap = activityLayout(act({ view: "wrap" }));
  assert.equal(wrap.rows, 2);
  assert.ok(wrap.width <= 380);
  const fe = wrap.items.find((it) => it.symbol === "Fe")!;
  assert.equal(activityAt(act({ view: "wrap" }), fe.x + 3, fe.y + 3), "Fe");
  assert.deepEqual(activityLayout(act({ symbols: ["Cu", "Zn", "Fe"] })).items.map((it) => it.symbol), ["Zn", "Fe", "Cu"]);
});

test("the pH scale: indicator colours, words and markers", () => {
  const litmus = INDICATORS.find((i) => i.id === "litmus")!.colors;
  const php = INDICATORS.find((i) => i.id === "phenolphthalein")!.colors;
  const mo = INDICATORS.find((i) => i.id === "methylorange")!.colors;
  assert.deepEqual([litmus.acid, litmus.neutral, litmus.base], ["#dc2626", "#7e22ce", "#2563eb"]); // red, violet, blue
  assert.deepEqual([php.acid, php.neutral], [null, null]); // colourless
  assert.equal(php.base, "#c0266d"); // crimson
  assert.deepEqual([mo.acid, mo.neutral, mo.base], ["#ec4870", "#f59e0b", "#facc15"]); // pink, orange, yellow
  const r = renderPh(ph({ markers: [{ ph: 2, label: "limon" }, { ph: 7, label: "su" }, { ph: 12, n: 1 }], show: { indicators: true } }));
  assert.match(r.svg, />turş</);
  assert.match(r.svg, />qələvi</);
  assert.match(r.svg, />moruğu</);
  assert.match(r.svg, /data-el="marker:2"/);
  assert.match(r.svg, />limon</);
  assert.ok(r.width <= 390);
  assert.ok(!/>turş</.test(renderPh(ph({ show: { words: false } })).svg));
  assert.match(renderPh(ph({ lang: "ru", show: { indicators: true } })).svg, />малиновый</);
  const L = phLayout(ph());
  assert.equal(phAt(ph(), phX(7), L.barY + 5), 7);
  assert.equal(phAt(ph(), phX(3.5), L.barY + 5), 3.5);
  assert.equal(phAt(ph(), phX(7), L.barY - 40), null);
});
