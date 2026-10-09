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
