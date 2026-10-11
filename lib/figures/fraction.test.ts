import { test } from "node:test";
import assert from "node:assert/strict";
import { fractionParts, renderFraction } from "./fraction";
import { renderFigure } from "./render";
import type { FractionFigure } from "./types";

const F = (extra: Partial<FractionFigure>): FractionFigure => ({ v: 1, kind: "fraction", shape: "bar", parts: 4, shaded: 3, ...extra });
const shaded = (svg: string) => (svg.match(/url\(#fr-hatch\)/g) ?? []).length;

test("a strip has its equal parts, the first ones shaded", () => {
  const { svg } = renderFraction(F({ parts: 8, shaded: 3 }));
  assert.equal((svg.match(/<rect x=/g) ?? []).length, 8 + 1); // eight cells and the strip's frame
  assert.equal(shaded(svg), 3);
});

test("a circle is cut into sectors", () => {
  const { svg } = renderFraction(F({ shape: "circle", parts: 6, shaded: 2 }));
  assert.equal((svg.match(/<path d="M/g) ?? []).length, 6 + 1); // six sectors and the hatch's line
  assert.equal(shaded(svg), 2);
});

test("a fraction above one takes several wholes", () => {
  const { svg, height } = renderFraction(F({ parts: 4, shaded: 7, wholes: 2 }));
  assert.equal(shaded(svg), 7);
  assert.ok(height > renderFraction(F({})).height);
});

test("numbers are kept in range, and the figure draws through the shared entry point", () => {
  assert.deepEqual(fractionParts(F({ parts: 100, shaded: 500, wholes: 9 })), { parts: 24, wholes: 4, shaded: 96 });
  assert.deepEqual(fractionParts(F({ parts: 0, shaded: -2 })), { parts: 1, wholes: 1, shaded: 0 });
  assert.ok(renderFigure(F({}))?.svg.startsWith("<svg"));
});
