import { test } from "node:test";
import assert from "node:assert/strict";
import { periodicAt, periodicLayout, renderPeriodic } from "./periodic";
import type { PeriodicFigure } from "./types";

const fig = (more: Partial<PeriodicFigure> = {}): PeriodicFigure => ({ v: 1, kind: "periodic", ...more });

test("the whole table has every element in its own cell; the main groups have periods 1–4", () => {
  const L = periodicLayout(fig());
  assert.equal(L.cells.length, 118);
  const spots = new Set(L.cells.map((c) => `${c.x},${c.y}`));
  assert.equal(spots.size, 118);
  const main = periodicLayout(fig({ view: "main" }));
  assert.deepEqual(main.cells.map((c) => c.e.symbol).join(" "), "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Ga Ge As Se Br Kr");
  // A tap finds the cell under it.
  const fe = L.cells.find((c) => c.e.z === 26)!;
  assert.equal(periodicAt(fig(), fe.x + 5, fe.y + 5), 26);
  assert.equal(periodicAt(fig(), 100, 30), null);
});

test("marks, names, masses, families and group numbers are drawn", () => {
  const svg = renderPeriodic(fig({ show: { mass: true, colors: true }, groups: "roman", marks: [{ z: 11, n: 1 }, { z: 17, hidden: true }, { z: 26, color: "yellow" }] })).svg;
  assert.match(svg, />VIIIA</);
  assert.match(svg, />Qələvi metallar</);
  assert.match(svg, /fill="#fde68a"/);
  assert.match(svg, />\?</);
  assert.ok(!/>Cl</.test(svg), "a hidden element's symbol is not drawn");
  assert.match(svg, />\[98\]</);
  assert.match(renderPeriodic(fig({ view: "main", lang: "ru" })).svg, />Кислород</);
  assert.match(renderPeriodic(fig({ view: "cell", z: 79 })).svg, />Qızıl</);
});
