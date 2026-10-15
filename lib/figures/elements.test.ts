import { test } from "node:test";
import assert from "node:assert/strict";
import { ELEMENTS, element, romanGroup, schoolMass } from "./elements";

test("118 elements, each where the table puts it", () => {
  assert.equal(ELEMENTS.length, 118);
  ELEMENTS.forEach((e, i) => assert.equal(e.z, i + 1));
  const at = (z: number) => [element(z)!.period, element(z)!.group];
  assert.deepEqual(at(1), [1, 1]);
  assert.deepEqual(at(2), [1, 18]);
  assert.deepEqual(at(5), [2, 13]);
  assert.deepEqual(at(18), [3, 18]);
  assert.deepEqual(at(26), [4, 8]);
  assert.deepEqual(at(29), [4, 11]);
  assert.deepEqual(at(53), [5, 17]);
  assert.deepEqual(at(57), [6, 3]);
  assert.deepEqual(at(71), [6, 3]);
  assert.deepEqual(at(72), [6, 4]);
  assert.deepEqual(at(79), [6, 11]);
  assert.deepEqual(at(86), [6, 18]);
  assert.deepEqual(at(104), [7, 4]);
  assert.deepEqual(at(118), [7, 18]);
  // Every element named in three languages; symbols unique.
  assert.equal(new Set(ELEMENTS.map((e) => e.symbol)).size, 118);
  for (const e of ELEMENTS) for (const l of ["az", "ru", "en"] as const) assert.ok(e.names[l]);
  // Masses grow with Z, except the real inversions (Ar–K, Co–Ni, Te–I, Th–Pa, U–Np, Pu–Am, Bh–Hs).
  assert.deepEqual(ELEMENTS.slice(1).filter((e, i) => e.mass < ELEMENTS[i].mass).map((e) => e.symbol), ["K", "Ni", "I", "Pa", "Np", "Am", "Hs"]);
});

test("school masses and group names", () => {
  assert.equal(schoolMass(element(17)!), "35,5");
  assert.equal(schoolMass(element(29)!), "64");
  assert.equal(schoolMass(element(8)!), "16");
  assert.equal(schoolMass(element(43)!), "[98]");
  assert.deepEqual([1, 2, 3, 8, 9, 10, 11, 12, 13, 17, 18].map(romanGroup), ["IA", "IIA", "IIIB", "VIIIB", "VIIIB", "VIIIB", "IB", "IIB", "IIIA", "VIIA", "VIIIA"]);
  assert.equal(element(11)!.category, "alkali");
  assert.equal(element(14)!.category, "metalloid");
  assert.equal(element(35)!.category, "halogen");
  assert.equal(element(26)!.category, "transition");
});
