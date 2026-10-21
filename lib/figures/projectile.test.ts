import { test } from "node:test";
import assert from "node:assert/strict";
import { projectileAt, projectileMotion, renderProjectile } from "./projectile";
import { renderFigure } from "./render";
import type { ProjectileFigure } from "./types";

const F = (extra: Partial<ProjectileFigure>): ProjectileFigure => ({ v: 1, kind: "projectile", v0: 20, angle: 30, ...extra });
const close = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);

test("a throw from the ground: the book's H, L and t", () => {
  // v0 = 20 m/s at 30°, g = 10: vy = 10, t = 2 s, H = 5 m, L = 20√3 ≈ 34.64 m.
  const m = projectileMotion(F({}));
  close(m.time, 2);
  close(m.height, 5);
  close(m.range, 20 * Math.sqrt(3));
  close(m.apexTime, 1);
});

test("a horizontal throw from a height", () => {
  // 10 m/s horizontally from 45 m, g = 10: t = 3 s, L = 30 m, lands at √(10² + 30²).
  const m = projectileMotion(F({ v0: 10, angle: 0, h0: 45 }));
  close(m.time, 3);
  close(m.range, 30);
  close(m.height, 45);
  close(m.landingSpeed, Math.hypot(10, 30));
});

test("45° gives the longest range on level ground, and g = 9.8 is kept", () => {
  const at = (angle: number) => projectileMotion(F({ angle })).range;
  assert.ok(at(45) > at(30) && at(45) > at(60));
  close(at(30), at(60), 1e-9);
  close(projectileMotion(F({ g: 9.8 })).time, 20 / 9.8);
});

test("the body's place and velocity at a moment", () => {
  const p = projectileAt(projectileMotion(F({})), 1);
  close(p.vy, 0);
  close(p.y, 5);
});

test("the drawing names what the student finds, and writes values when asked", () => {
  const plain = renderProjectile(F({})).svg;
  assert.match(plain, />H</);
  assert.match(plain, />L</);
  assert.doesNotMatch(plain, /H = /);
  const valued = renderProjectile(F({ show: { values: true } })).svg;
  assert.match(valued, /H = 5 m/);
  assert.match(valued, /L = 34\.64 m/);
  assert.ok(renderFigure(F({ h0: 20, at: 1, show: { components: true } }))!.svg.includes("<svg"));
});

test("a label keeps the asked quantity hidden while the givens show their values", () => {
  const svg = renderProjectile(F({ show: { values: true }, labels: { H: "H" } })).svg;
  assert.doesNotMatch(svg, /H = /);
  assert.match(svg, /<tspan[^>]*>0<\/tspan><tspan[^>]*> = 20 m\/s/);
  assert.match(svg, /L = 34\.64 m/);
});

test("units are spelt in the figure's language", () => {
  assert.match(renderProjectile(F({ lang: "ru", show: { values: true } })).svg, /20 м\/с/);
  assert.match(renderProjectile(F({ show: { values: true } })).svg, /20 m\/s/);
});
