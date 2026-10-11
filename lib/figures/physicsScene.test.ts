import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildScene, type PhysicsParams } from "./physicsScene";

// The same fixtures as backend tests/fixtures/physics-scenes.json, made by App\Support\PhysicsScene:
// a scene the AI described and one a teacher set up must be drawn alike.
const fixtures: { input: PhysicsParams; objects: Record<string, unknown>[] }[] = JSON.parse(
  readFileSync(new URL("./fixtures/physics-scenes.json", import.meta.url), "utf8"),
);

/** Numbers compared to 3 decimals; empty labels and styles count as absent (the backend drops them). */
function normal(o: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === "" || (typeof v === "object" && v !== null && !Array.isArray(v) && Object.keys(v).length === 0)) continue;
    out[k] = typeof v === "number" ? Math.round(v * 1000) / 1000 : v;
  }
  return out;
}

for (const { input, objects } of fixtures) {
  test(`physics scene "${input.scene}${input.lens ? " " + input.lens : ""}" matches the backend's`, () => {
    const built = buildScene(input).objects.map((o) => normal(o as Record<string, unknown>));
    assert.deepEqual(built, objects.map(normal));
  });
}

test("two forces the same way on one body are drawn side by side, labels apart", async () => {
  const { renderConstruction } = await import("./construction");
  const fig = buildScene({ scene: "floor", body_label: "m", forces: [{ label: "F_1", direction: "right" }, { label: "F_2", direction: "right" }, { label: "mg", direction: "down" }] });
  const { svg } = renderConstruction(fig);
  // Force shafts: the thick strokes.
  const shafts = [...svg.matchAll(/<path d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)" stroke="#1f2937" stroke-width="2.4"/g)].map((m) => m.slice(1).map(Number));
  assert.equal(shafts.length, 3);
  const right = shafts.filter(([ax, , bx]) => bx - ax > 10);
  assert.equal(right.length, 2);
  // Parallel, at least 12 px apart, never on the same line.
  assert.ok(Math.abs(right[0][1] - right[1][1]) >= 12);
  // The two names do not sit on top of each other.
  const names = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*fill="#1f2937">F/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(names.length, 2);
  assert.ok(Math.abs(names[0][1] - names[1][1]) >= 12 || Math.abs(names[0][0] - names[1][0]) >= 20);
});
