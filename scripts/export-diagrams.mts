/**
 * The diagram catalogue (lib/figures/diagrams.ts) for the backend: which
 * drawings and parts exist, and what each part is called — so a saved figure
 * keeps known parts only, and answers can be checked against the names.
 * Run after changing the catalogue: npx tsx scripts/export-diagrams.mts
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DIAGRAMS } from "../lib/figures/diagrams";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "../../backend/resources/data/diagrams.json");
const data = Object.fromEntries(
  DIAGRAMS.map((d) => [d.id, { subject: d.subject, title: d.title, parts: Object.fromEntries(d.parts.map((p) => [p.id, { names: p.names, also: p.also ?? [] }])) }]),
);
writeFileSync(out, JSON.stringify(data, null, 1) + "\n");
console.log(`${DIAGRAMS.length} diagrams → ${out}`);
