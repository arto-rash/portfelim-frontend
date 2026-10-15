import { Resvg } from "/Users/artorash/dev/fullstack-projects/portfelim/frontend/node_modules/@resvg/resvg-js/index.js";
import { readFileSync, writeFileSync } from "node:fs";
const [src, out, w = "900"] = process.argv.slice(2);
writeFileSync(out, new Resvg(readFileSync(src, "utf8"), { fitTo: { mode: "width", value: Number(w) }, background: "#fff", font: { loadSystemFonts: true } }).render().asPng());
