import { test } from "node:test";
import assert from "node:assert/strict";
import { atomView, configText, electronConfig, hundBoxes, massNumberOf, renderAtom, shellCounts, valenceElectrons, type AtomFigure } from "./atom";

const cfg = (z: number, charge = 0) => configText(electronConfig(z, charge));
const fig = (more: Partial<AtomFigure> = {}): AtomFigure => ({ v: 1, kind: "atom", z: 11, ...more });

test("electron configurations, with the known exceptions", () => {
  assert.equal(cfg(1), "1s¹");
  assert.equal(cfg(6), "1s² 2s² 2p²");
  assert.equal(cfg(8), "1s² 2s² 2p⁴");
  assert.equal(cfg(11), "1s² 2s² 2p⁶ 3s¹");
  assert.equal(cfg(17), "1s² 2s² 2p⁶ 3s² 3p⁵");
  assert.equal(cfg(19), "1s² 2s² 2p⁶ 3s² 3p⁶ 4s¹");
  assert.equal(cfg(20), "1s² 2s² 2p⁶ 3s² 3p⁶ 4s²");
  assert.equal(cfg(24), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d⁵ 4s¹");
  assert.equal(cfg(26), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d⁶ 4s²");
  assert.equal(cfg(29), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s¹");
  assert.equal(cfg(30), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s²");
  assert.equal(cfg(35), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁵");
  assert.equal(cfg(47), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s¹");
  assert.equal(cfg(46), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰");
  assert.equal(cfg(79), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 4f¹⁴ 5s² 5p⁶ 5d¹⁰ 6s¹");
  // Every element's electrons add up to Z.
  for (let z = 1; z <= 118; z++) assert.equal(electronConfig(z).reduce((s, x) => s + x.e, 0), z, `Z=${z}`);
});

test("shells and ions", () => {
  assert.deepEqual(shellCounts(11), [2, 8, 1]);
  assert.deepEqual(shellCounts(26), [2, 8, 14, 2]);
  assert.deepEqual(shellCounts(24), [2, 8, 13, 1]);
  assert.deepEqual(shellCounts(29), [2, 8, 18, 1]);
  assert.deepEqual(shellCounts(11, 1), [2, 8]);
  assert.deepEqual(shellCounts(17, -1), [2, 8, 8]);
  assert.deepEqual(shellCounts(8, -2), [2, 8]);
  assert.deepEqual(shellCounts(13, 3), [2, 8]);
  assert.deepEqual(shellCounts(26, 2), [2, 8, 14]);
  assert.equal(cfg(26, 2), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d⁶");
  assert.equal(cfg(26, 3), "1s² 2s² 2p⁶ 3s² 3p⁶ 3d⁵");
  assert.equal(cfg(17, -1), "1s² 2s² 2p⁶ 3s² 3p⁶");
});

test("Lewis valence electrons; non-main-group falls back to shells", () => {
  assert.equal(valenceElectrons(11), 1);
  assert.equal(valenceElectrons(6), 4);
  assert.equal(valenceElectrons(8), 6);
  assert.equal(valenceElectrons(17), 7);
  assert.equal(valenceElectrons(18), 8);
  assert.equal(valenceElectrons(2), 2);
  assert.equal(valenceElectrons(17, -1), 8);
  assert.equal(valenceElectrons(11, 1), 0);
  assert.equal(atomView(fig({ z: 26, view: "lewis" })), "shells");
  assert.equal(atomView(fig({ z: 35, view: "lewis" })), "lewis");
  const svg = renderAtom(fig({ z: 7, view: "lewis" })).svg;
  assert.equal((svg.match(/<circle /g) ?? []).length, 5);
});

test("orbital boxes follow Hund's rule", () => {
  const box = (z: number, name: string) => {
    const s = electronConfig(z).find((x) => `${x.n}${"spdf"[x.l]}` === name)!;
    return hundBoxes(s.l, s.e);
  };
  assert.deepEqual(box(7, "2p"), ["up", "up", "up"]);
  assert.deepEqual(box(8, "2p"), ["pair", "up", "up"]);
  assert.deepEqual(box(26, "3d"), ["pair", "up", "up", "up", "up"]);
  // Drawn: Fe has 11 full boxes (22 arrows) and 4 lone ups in 3d: 26 arrow heads.
  const svg = renderAtom(fig({ z: 26, view: "orbitals" })).svg;
  assert.equal((svg.match(/<path /g) ?? []).length, 26);
  assert.match(svg, />3d</);
  assert.match(renderAtom(fig({ z: 79, view: "orbitals" })).svg, />\[Xe\]</);
});

test("the drawing: nucleus, counts, caption, hidden numbers, mass number", () => {
  const svg = renderAtom(fig()).svg;
  assert.match(svg, />Na</);
  assert.match(svg, />12n</);
  assert.match(svg, /: 2, 8, 1</);
  const hidden = renderAtom(fig({ show: { hideCounts: true } })).svg;
  assert.ok(!/2, 8, 1/.test(hidden));
  assert.equal((hidden.match(/r="4" fill/g) ?? []).length, 11, "all 11 electrons are still drawn");
  assert.equal(massNumberOf({ z: 17 }), 35);
  assert.equal(massNumberOf({ z: 17, massNumber: 37 }), 37);
  assert.equal(massNumberOf({ z: 17, massNumber: 5 }), 35);
  assert.equal(massNumberOf({ z: 43 }), 98);
  assert.match(renderAtom(fig({ z: 17, massNumber: 37 })).svg, />20n</);
  assert.match(renderAtom(fig({ z: 17, charge: -1, view: "config" })).svg, />−</);
});
