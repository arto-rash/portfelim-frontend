import { test } from "node:test";
import assert from "node:assert/strict";
import { formulaTspans, lonePairs, moleculeAt, moleculeLayout, moleculeModel, MOLECULES, moleculeViews, renderMolecule, type MoleculeDef, type MoleculeFigure } from "./molecule";

const fig = (id: string, more: Partial<MoleculeFigure> = {}): MoleculeFigure => ({ v: 1, kind: "molecule", id, ...more });

/** Atom counts of a school formula: "C3H5(OH)3" → C 3, H 8, O 3. */
function countFormula(f: string): Record<string, number> {
  const parse = (s: string, i: number): [Record<string, number>, number] => {
    const out: Record<string, number> = {};
    const addAll = (src: Record<string, number>, k: number) => Object.entries(src).forEach(([e, n]) => (out[e] = (out[e] ?? 0) + n * k));
    while (i < s.length && s[i] !== ")") {
      let part: Record<string, number>;
      if (s[i] === "(") {
        [part, i] = parse(s, i + 1);
        i++; // ")"
      } else {
        const m = /^[A-Z][a-z]?/.exec(s.slice(i))!;
        part = { [m[0]]: 1 };
        i += m[0].length;
      }
      const num = /^\d+/.exec(s.slice(i));
      if (num) i += num[0].length;
      addAll(part, num ? +num[0] : 1);
    }
    return [out, i];
  };
  return parse(f, 0)[0];
}

const counts = (def: MoleculeDef) => def.atoms.reduce<Record<string, number>>((m, a) => ((m[a.el] = (m[a.el] ?? 0) + 1), m), {});
const VALENCE: Record<string, number> = { H: 1, C: 4, O: 2, N: 3, Cl: 1, S: 2, P: 3 };
const order = (o: 1 | 2 | 3 | "d") => (o === "d" ? 1 : o);
const dist = (p: number[], q: number[]) => Math.hypot(...p.map((v, i) => v - q[i]));

test("the library: at least 24 molecules, unique ids, names in three languages, both groups", () => {
  assert.ok(MOLECULES.length >= 24, `${MOLECULES.length} molecules`);
  assert.equal(new Set(MOLECULES.map((m) => m.id)).size, MOLECULES.length);
  for (const m of MOLECULES) for (const l of ["az", "ru", "en"] as const) assert.ok(m.names[l].trim(), `${m.id} ${l}`);
  assert.ok(MOLECULES.some((m) => m.group === "inorganic") && MOLECULES.some((m) => m.group === "organic"));
  for (const id of ["h2o", "co2", "nh3", "ch4", "hcl", "n2", "o2", "cl2"]) assert.ok(MOLECULES.find((m) => m.id === id)?.lewis, `${id} has a Lewis view`);
});

test("every molecule's atoms match its formula", () => {
  assert.deepEqual(countFormula("C3H5(OH)3"), { C: 3, H: 8, O: 3 });
  for (const m of MOLECULES) assert.deepEqual(counts(m), countFormula(m.formula), m.id);
});

test("valences are right, counting bond orders (S, N, P where a molecule needs more)", () => {
  for (const m of MOLECULES) {
    m.atoms.forEach((a, i) => {
      const sum = m.bonds.filter((b) => b.a === i || b.b === i).reduce((s, b) => s + order(b.order), 0);
      assert.equal(sum, m.val?.[i] ?? VALENCE[a.el], `${m.id}: ${a.el}${i}`);
    });
    // Connected, no bond twice, no atom bonded to itself.
    const seen = new Set<string>();
    for (const b of m.bonds) {
      assert.notEqual(b.a, b.b);
      const key = [b.a, b.b].sort().join("-");
      assert.ok(!seen.has(key), `${m.id} bond ${key} twice`);
      seen.add(key);
    }
    const reach = new Set([0]);
    for (let k = 0; k < m.atoms.length; k++) for (const b of m.bonds) if (reach.has(b.a) || reach.has(b.b)) reach.add(b.a).add(b.b);
    assert.equal(reach.size, m.atoms.length, `${m.id} connected`);
  }
  assert.deepEqual(MOLECULES.find((m) => m.id === "h2so4")?.val, { 0: 6 });
});

test("structural formulas: bonds one length long (a marked branch two), no atoms on top of each other", () => {
  for (const m of MOLECULES) {
    m.bonds.forEach((b, i) => {
      const l = dist([m.atoms[b.a].x, m.atoms[b.a].y], [m.atoms[b.b].x, m.atoms[b.b].y]);
      if (m.long?.includes(i)) assert.ok(l > 1.5 && l <= 2.05, `${m.id} long bond ${i}: ${l}`);
      else assert.ok(Math.abs(l - 1) < 0.05, `${m.id} bond ${i}: ${l}`);
    });
    for (let i = 0; i < m.atoms.length; i++)
      for (let j = i + 1; j < m.atoms.length; j++) assert.ok(dist([m.atoms[i].x, m.atoms[i].y], [m.atoms[j].x, m.atoms[j].y]) >= 0.85, `${m.id}: atoms ${i}, ${j} too close`);
    if (m.lewis) {
      assert.equal(m.lewis.length, m.atoms.length);
      for (let i = 0; i < m.lewis.length; i++) for (let j = i + 1; j < m.lewis.length; j++) assert.ok(dist(m.lewis[i], m.lewis[j]) >= 0.95, `${m.id} lewis ${i}, ${j}`);
    }
  }
});

test("Lewis formulas: every atom has its octet (hydrogen two)", () => {
  for (const m of MOLECULES.filter((x) => x.lewis)) {
    m.atoms.forEach((a, i) => {
      const shared = m.bonds.filter((b) => b.a === i || b.b === i).reduce((s, b) => s + 2 * order(b.order), 0);
      assert.equal(shared + 2 * lonePairs(m, i), a.el === "H" ? 2 : 8, `${m.id}: ${a.el}${i}`);
    });
  }
});

test("3D models: bond lengths near uniform, real bond angles, atoms apart", () => {
  for (const m of MOLECULES) {
    const p = moleculeModel(m);
    for (const b of m.bonds) {
      const l = dist(p[b.a], p[b.b]);
      assert.ok(l > 0.75 && l < 1.05, `${m.id}: bond ${b.a}-${b.b} is ${l.toFixed(2)}`);
    }
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) assert.ok(dist(p[i], p[j]) > 0.6, `${m.id}: atoms ${i}, ${j} at ${dist(p[i], p[j]).toFixed(2)}`);
    // Angles at a four-bonded carbon are tetrahedral; at carbon with a double bond, 120°; with a triple, 180°.
    m.atoms.forEach((a, i) => {
      if (a.el !== "C" || m.ring?.includes(i)) return;
      const nb = m.bonds.filter((b) => b.a === i || b.b === i);
      const want = nb.length === 4 ? 109.47 : nb.length === 3 ? 120 : 180;
      const tol = m.model?.[i] && nb.length === 4 ? 6 : 3;
      for (let x = 0; x < nb.length; x++)
        for (let y = x + 1; y < nb.length; y++) {
          const [j, k] = [nb[x], nb[y]].map((b) => (b.a === i ? b.b : b.a));
          const u = p[j].map((v, d) => v - p[i][d]);
          const w = p[k].map((v, d) => v - p[i][d]);
          const ang = (Math.acos(u.reduce((s, v, d) => s + v * w[d], 0) / (Math.hypot(...u) * Math.hypot(...w))) * 180) / Math.PI;
          assert.ok(Math.abs(ang - want) < tol, `${m.id}: angle at C${i} is ${ang.toFixed(1)}, want ${want}`);
        }
    });
    // On screen, no ball is hidden behind another.
    const L = moleculeLayout(fig(m.id, { view: "ballstick" }));
    for (let i = 0; i < L.atoms.length; i++)
      for (let j = i + 1; j < L.atoms.length; j++) {
        const d = Math.hypot(L.atoms[i].x - L.atoms[j].x, L.atoms[i].y - L.atoms[j].y);
        assert.ok(d > 0.55 * Math.max(L.atoms[i].r, L.atoms[j].r) + 4, `${m.id}: balls ${i}, ${j} overlap (${d.toFixed(1)} px)`);
      }
  }
});

test("renders in every view it has, every atom and bond tappable", () => {
  for (const m of MOLECULES) {
    for (const view of moleculeViews(m)) {
      const r = renderMolecule(fig(m.id, { view, show: { name: true, formula: true } }));
      assert.ok(r.width > 0 && r.height > 0, `${m.id} ${view}`);
      assert.ok(!/NaN|undefined/.test(r.svg), `${m.id} ${view}: NaN`);
      for (let i = 0; i < m.atoms.length; i++) assert.ok(r.svg.includes(`data-el="atom:${i}"`), `${m.id} ${view} atom ${i}`);
      for (let i = 0; i < m.bonds.length; i++) assert.ok(r.svg.includes(`data-el="bond:${i}"`), `${m.id} ${view} bond ${i}`);
      assert.ok(r.svg.includes(`>${m.names.az.replace(/\(/g, "(")}<`), `${m.id} ${view}: name`);
    }
  }
  // A molecule without a Lewis formula falls back to the structural one.
  assert.equal(moleculeLayout(fig("c2h5oh", { view: "lewis" })).view, "structural");
  // An unknown id draws water rather than nothing.
  assert.equal(moleculeLayout(fig("nope")).def.id, "h2o");
});

test("marks: a numbered atom or bond, a hidden atom shows ?, taps find atoms and bonds", () => {
  const f = fig("c2h5oh", { marks: [{ atom: 2, hidden: true }, { atom: 0, n: 1 }, { bond: 1, n: 2 }] });
  for (const view of ["structural", "ballstick"] as const) {
    const svg = renderMolecule({ ...f, view }).svg;
    assert.match(svg, />\?</);
    assert.match(svg, />1</);
    assert.match(svg, />2</);
    const L = moleculeLayout({ ...f, view });
    const a = L.atoms[3];
    assert.deepEqual(moleculeAt({ ...f, view }, a.x, a.y), { atom: 3 });
    const b = L.bonds[0];
    assert.deepEqual(moleculeAt({ ...f, view }, (b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2 + 2), { bond: 0 });
    assert.equal(moleculeAt({ ...f, view }, 1, 1), null);
  }
  const plain = renderMolecule(fig("h2o", { view: "structural" })).svg;
  assert.match(plain, />O</);
  assert.doesNotMatch(renderMolecule(fig("h2o", { marks: [{ atom: 0, hidden: true }] })).svg, />O</);
  // The name and formula stay off unless asked: they would give the answer away.
  assert.doesNotMatch(plain, /Su</);
  assert.match(renderMolecule(fig("h2o", { show: { name: true }, lang: "ru" })).svg, />Вода</);
});

test("ball-and-stick gradients are unique to each figure (two on one page)", () => {
  const ids = (svg: string) => [...svg.matchAll(/radialGradient id="([^"]+)"/g)].map((m) => m[1]);
  const a = ids(renderMolecule(fig("h2o", { view: "ballstick" })).svg);
  const b = ids(renderMolecule(fig("h2o", { view: "ballstick", marks: [{ atom: 0, n: 1 }] })).svg);
  const c = ids(renderMolecule(fig("nh3", { view: "ballstick" })).svg);
  assert.ok(a.length >= 2);
  assert.ok(a.every((x) => !b.includes(x) && !c.includes(x)));
});

test("formulas get real subscripts", () => {
  const t = formulaTspans("C3H5(OH)3", 17);
  assert.match(t, /<tspan font-size="12.24" dy="4.42">3<\/tspan>/);
  assert.equal((t.match(/font-size/g) ?? []).length, 3);
});
