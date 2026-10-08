import { test } from "node:test";
import assert from "node:assert/strict";
import { compile, tryCompile, paramsIn } from "./expr";

const at = (src: string, x: number) => compile(src)(x);
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test("precedence and associativity", () => {
  close(at("x^2-4x+3", 1), 0);
  close(at("x^2-4x+3", 3), 0);
  close(at("x^2-4x+3", 2), -1);
  close(at("2^3^2", 0), 512); // right-associative
  close(at("-x^2", 3), -9); // unary minus binds looser than ^
  close(at("10-2-3", 0), 5);
  close(at("12/3/2", 0), 2);
});

test("implicit multiplication", () => {
  close(at("2x", 3), 6);
  close(at("3(x+1)", 1), 6);
  close(at("x(x-1)", 4), 12);
  close(at("(x+1)(x-1)", 3), 8);
  close(at("2sin(x)", Math.PI / 2), 2);
  close(at("2x^2", 3), 18);
  close(at("1/2x", 4), 2); // (1/2)·x, as typed left to right
});

test("functions, constants, absolute value", () => {
  close(at("sqrt(x)", 9), 3);
  close(at("|x-2|", -1), 3);
  close(at("abs(x)", -4), 4);
  close(at("e^-x", 0), 1);
  close(at("ln(e)", 0), 1);
  close(at("log(100)", 0), 2);
  close(at("sin x", Math.PI / 2), 1);
  close(at("pi", 0), Math.PI);
  close(at("π·x", 2), 2 * Math.PI);
  close(at("x − 1", 3), 2);
});

test("asymptotes evaluate to non-finite, not throw", () => {
  assert.equal(at("1/x", 0), Infinity);
  assert.ok(Number.isNaN(at("sqrt(x)", -1)));
});

test("errors name the problem", () => {
  for (const bad of ["", "x^", "2*(x+1", "foo(x)", "x$2", "|x", "x)"]) {
    const r = tryCompile(bad);
    assert.equal(r.fn, null, bad);
    assert.ok(r.error, bad);
  }
});

test("parameters are letters the teacher can slide", () => {
  assert.deepEqual(paramsIn("a(x-b)^2+c"), ["a", "b", "c"]);
  assert.deepEqual(paramsIn("kx+sin(x)"), ["k"]);
  assert.deepEqual(paramsIn("cos(x)+abs(x)+pi"), []);
  assert.equal(compile("a(x-b)^2+c", { a: 2, b: 1, c: -3 })(3), 5);
  assert.equal(compile("kx", { k: 4 })(2), 8);
  assert.throws(() => compile("kx"));
});
