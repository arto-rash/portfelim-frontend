import { writeFileSync, readFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { renderFigure } from "./render";
import type { Figure } from "./types";
const out = process.argv[2];
const cases: Record<string, Figure> = {
  quad: { v: 1, kind: "graph", functions: [{ expr: "x^2-4x+3", label: "f(x)=x^2-4x+3" }], points: [{ x: 2, y: -1, label: "T(2; −1)" }] },
  two: { v: 1, kind: "graph", functions: [{ expr: "x^2", label: "y=x^2" }, { expr: "-(x-2)^2+3", label: "y=−(x−2)^2+3" }] },
  hyper: { v: 1, kind: "graph", functions: [{ expr: "1/(x-1)+2", label: "y=1/(x−1)+2" }], lines: [{ axis: "x", at: 1, label: "x=1" }, { axis: "y", at: 2, label: "y=2" }] },
  sin: { v: 1, kind: "graph", functions: [{ expr: "2sin(x)", label: "y=2sin x" }], view: { xmin: -7, xmax: 7, ymin: -3, ymax: 3 } },
};
const fonts = ["DejaVuSans.ttf", "DejaVuSans-Oblique.ttf"].map((f) => new URL(`./fonts/${f}`, import.meta.url).pathname);
for (const [name, fig] of Object.entries(cases)) {
  const r = renderFigure(fig)!;
  const png = new Resvg(r.svg, { fitTo: { mode: "width", value: r.width * 2 }, font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: "DejaVu Sans" } }).render().asPng();
  writeFileSync(`${out}/${name}.png`, png);
  writeFileSync(`${out}/${name}.svg`, r.svg);
}
console.log("ok");
