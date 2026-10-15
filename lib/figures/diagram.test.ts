import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadDiagram, renderDiagram, setDiagramSource } from "./diagram";
import { DIAGRAMS } from "./diagrams";
import type { DiagramFigure } from "./types";

const ART = path.join(import.meta.dirname, "../../public/diagrams");
setDiagramSource({ svg: async (id) => readFileSync(path.join(ART, `${id}.svg`), "utf8") });

const all = (id: string): DiagramFigure => ({ v: 1, kind: "diagram", id, numbered: DIAGRAMS.find((d) => d.id === id)!.parts.map((p, i) => ({ part: p.id, n: i + 1 })) });

test("every catalogue part is drawn, named in three languages and anchored on the drawing", () => {
  const ids = new Set<string>();
  for (const d of DIAGRAMS) {
    assert.ok(!ids.has(d.id), `${d.id} twice`);
    ids.add(d.id);
    const svg = readFileSync(path.join(ART, `${d.id}.svg`), "utf8");
    assert.ok(!/<text\b/.test(svg), `${d.id}: the art has no text in it`);
    const drawn = new Set([...svg.matchAll(/data-part="([a-z_]+)"/g)].map((m) => m[1]));
    const parts = new Set<string>();
    for (const p of d.parts) {
      assert.ok(!parts.has(p.id), `${d.id}.${p.id} twice`);
      parts.add(p.id);
      assert.ok(drawn.has(p.id), `${d.id}.${p.id} has no <g data-part> in the art`);
      for (const lang of ["az", "ru", "en"] as const) assert.ok(p.names[lang]?.trim(), `${d.id}.${p.id} has no ${lang} name`);
      assert.ok(/^[\p{Script=Cyrillic}\s().,-]+$/u.test(p.names.ru), `${d.id}.${p.id}: the Russian name is all Cyrillic`);
      const [x, y] = p.at;
      assert.ok(x > 0 && x < d.width && y > 0 && y < d.height, `${d.id}.${p.id} anchor off the drawing`);
    }
    for (const id of drawn) assert.ok(parts.has(id), `${d.id}: <g data-part="${id}"> is not in the catalogue`);
  }
});

/** The leader lines drawn: [anchor x, anchor y, label x, label y] per label. */
function leaders(svg: string) {
  return [...svg.matchAll(/<g data-el="label:[a-z_]+"><path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"/g)].map((m) => m.slice(1, 5).map(Number));
}

test("labels never overlap and their leader lines never cross", async () => {
  for (const d of DIAGRAMS) {
    for (const labels of ["numbers", "names", "blanks"] as const) {
      const fig = { ...all(d.id), labels };
      await loadDiagram(fig);
      const r = renderDiagram(fig)!;
      const ls = leaders(r.svg);
      assert.equal(ls.length, d.parts.length, `${d.id}: every part labelled`);
      for (const side of [ls.filter((l) => l[2] < r.width / 2), ls.filter((l) => l[2] >= r.width / 2)]) {
        const ys = side.map((l) => l[3]).sort((a, b) => a - b);
        for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 29.9, `${d.id} ${labels}: labels ${ys[i - 1]} and ${ys[i]} too close`);
        for (const l of side) assert.ok(l[3] >= 12 && l[3] <= r.height - 12, `${d.id}: a label off the picture`);
        // Two segments cross when each one's ends lie on opposite sides of the other.
        const turn = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
        for (let i = 0; i < side.length; i++)
          for (let j = i + 1; j < side.length; j++) {
            const [a, b] = [side[i], side[j]];
            const cross = turn(a[0], a[1], a[2], a[3], b[0], b[1]) * turn(a[0], a[1], a[2], a[3], b[2], b[3]) < 0 && turn(b[0], b[1], b[2], b[3], a[0], a[1]) * turn(b[0], b[1], b[2], b[3], a[2], a[3]) < 0;
            assert.ok(!cross, `${d.id}: the lines to ${a[3]} and ${b[3]} cross`);
          }
      }
    }
  }
});

test("a diagram draws numbers, names in the test's language, boxes, answers and tints", async () => {
  const fig: DiagramFigure = { v: 1, kind: "diagram", id: "heart", numbered: [{ part: "aorta", n: 1 }, { part: "left_ventricle", n: 2 }], highlight: ["aorta"], answers: { aorta: "Aorta" } };
  await loadDiagram(fig);
  const r = renderDiagram(fig)!;
  assert.match(r.svg, /data-el="part:left_ventricle"/);
  assert.match(r.svg, />2<\/text>/);
  assert.match(r.svg, /fill="#4f36dd">Aorta</);
  assert.match(r.svg, /stroke="#f97316"/);
  assert.match(renderDiagram({ ...fig, labels: "names", lang: "ru", answers: undefined })!.svg, />Аорта</);
  assert.match(renderDiagram({ ...fig, labels: "blanks", answers: undefined })!.svg, /<rect [^>]*height="26"/);
  // Badges alone keep slim columns, so the drawing stays large on a phone.
  assert.ok(renderDiagram({ ...fig, answers: undefined })!.width < renderDiagram({ ...fig, labels: "names" })!.width);
  assert.equal(renderDiagram({ ...fig, id: "nothing" }), null);
});
