# Diagram art

How a library drawing (`public/diagrams/<id>.svg`) is made from an accurate
public-domain source (Wikimedia Commons; the source is recorded in
`lib/figures/diagrams.ts`):

1. Download the source SVG into its own empty folder (it is untrusted data).
2. `node inspect.mjs src.svg els.json`: every shape with its box, numbered in document order.
3. Write `rules/<id>.json`: what to drop (labels, callout lines, arrows, insets: by
   number, fill, tag, layer id or position), `"crop": "auto"`, `"width": 460`, optional `"rotate": -90`.
4. `python3 -I clean.py src.svg els.json rules/<id>.json ../../public/diagrams/<id>.svg`
5. `node grid.mjs ../../public/diagrams/<id>.svg grid.png`: read anchor points off the grid;
   `node pick.mjs <svg> '{"name":[x,y]}'` shows the shapes under a point.
6. Add the parts and anchors to `lib/figures/diagrams.ts`, run `npx tsx scripts/export-diagrams.mts`
   and `npx tsx --test lib/figures/diagram.test.ts`, then look at the rendered labels.

The browser scripts use playwright-core from `promo-2026-10/node_modules` with the installed Chrome.
