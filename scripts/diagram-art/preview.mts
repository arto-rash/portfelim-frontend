/**
 * Renders a catalogue entry that is not in lib/figures/diagrams.ts yet, as a
 * test would show it: npx tsx scripts/diagram-art/preview.mts entry.json out-dir
 * entry.json is one DiagramDef ({id, subject, title, width, height, source, parts: [{id, names, also, at, side}]}).
 * Writes <id>_numbers.png, <id>_names.png (desktop) and <id>_phone.png, and checks the labels.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { loadDiagram, renderDiagram, setDiagramSource } from "../../lib/figures/diagram";
import { DIAGRAMS, type DiagramDef } from "../../lib/figures/diagrams";

const here = path.dirname(fileURLToPath(import.meta.url));
const [entryFile, outDir] = process.argv.slice(2);
const def = JSON.parse(readFileSync(entryFile, "utf8")) as DiagramDef;
const i = DIAGRAMS.findIndex((d) => d.id === def.id);
if (i >= 0) DIAGRAMS.splice(i, 1, def);
else DIAGRAMS.push(def);
setDiagramSource({ svg: async (id) => readFileSync(path.join(here, "../../public/diagrams", `${id}.svg`), "utf8") });
const fonts = { fontFiles: ["DejaVuSans.ttf", "DejaVuSans-Bold.ttf"].map((f) => path.join(here, "../../lib/figures/fonts", f)).filter((f) => { try { readFileSync(f); return true; } catch { return false; } }), loadSystemFonts: false, defaultFontFamily: "DejaVu Sans" };
const fig = { v: 1 as const, kind: "diagram" as const, id: def.id, numbered: def.parts.map((p, k) => ({ part: p.id, n: k + 1 })) };
await loadDiagram(fig);
const problems: string[] = [];
for (const [name, f, w] of [["numbers", fig, 0], ["names", { ...fig, labels: "names" as const }, 0], ["phone", fig, 716]] as const) {
  const r = renderDiagram(f)!;
  writeFileSync(path.join(outDir, `${def.id}_${name}.png`), new Resvg(r.svg, { fitTo: w ? { mode: "width", value: w } : { mode: "zoom", value: 1.4 }, font: fonts, background: "#fff" }).render().asPng());
  // Leader lines on one side must not cross; labels at least 30 apart.
  const ls = [...r.svg.matchAll(/<g data-el="label:[a-z0-9_]+"><path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"/g)].map((m) => m.slice(1, 5).map(Number));
  const turn = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  for (const side of [ls.filter((l) => l[2] < r.width / 2), ls.filter((l) => l[2] >= r.width / 2)])
    for (let a = 0; a < side.length; a++)
      for (let b = a + 1; b < side.length; b++) {
        const [p, q] = [side[a], side[b]];
        if (turn(p[0], p[1], p[2], p[3], q[0], q[1]) * turn(p[0], p[1], p[2], p[3], q[2], q[3]) < 0 && turn(q[0], q[1], q[2], q[3], p[0], p[1]) * turn(q[0], q[1], q[2], q[3], p[2], p[3]) < 0) problems.push(`${name}: lines to y=${p[3]} and y=${q[3]} cross`);
      }
}
const svg = readFileSync(path.join(here, "../../public/diagrams", `${def.id}.svg`), "utf8");
const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
if (!vb || Number(vb[1]) !== def.width || Number(vb[2]) !== def.height) problems.push(`size: the svg is ${vb?.[1]}x${vb?.[2]}, the entry says ${def.width}x${def.height}`);
if (/<text\b|<image|<script|<foreignObject|\son[a-z]+=/i.test(svg)) problems.push("the art has text, images or scripts");
for (const a of def.parts) {
  if (!(a.at[0] > 0 && a.at[0] < def.width && a.at[1] > 0 && a.at[1] < def.height)) problems.push(`${a.id}: anchor off the drawing`);
  for (const b of def.parts) if (a !== b && Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 10) problems.push(`${a.id} and ${b.id} anchors closer than 10`);
  for (const l of ["az", "ru", "en"] as const) if (!a.names?.[l]?.trim()) problems.push(`${a.id}: no ${l} name`);
}
console.log(problems.length ? problems.join("\n") : "ok");
