import { test } from "node:test";
import assert from "node:assert/strict";
import { GLYPHS } from "./musicGlyphs";
import { pianoKeys, posY, renderMusic, staffPos, yPos } from "./music";
import { parsePitch } from "./musicMath";
import { renderFigure } from "./render";
import type { MusicFigure, MusicItem } from "./types";

const stave = (items: MusicItem[], extra: Partial<NonNullable<MusicFigure["stave"]>> = {}): MusicFigure => ({ v: 1, kind: "music", view: "stave", stave: { clef: "treble", key: 0, items, ...extra } });
const count = (svg: string, d: string) => svg.split(`d="${d}"`).length - 1;
const n = (p: string, d: "w" | "h" | "q" | "e" | "s" = "q", more: object = {}): MusicItem => ({ t: "note", p: [p], d, ...more });

test("stave places: E4 on the bottom line, G4 on the second; taps round to the nearest place", () => {
  assert.equal(staffPos(parsePitch("E4")!, "treble"), 0);
  assert.equal(staffPos(parsePitch("G4")!, "treble"), 2);
  assert.equal(staffPos(parsePitch("G2")!, "bass"), 0);
  assert.equal(yPos(100, posY(100, 5)), 5);
  assert.equal(yPos(100, posY(100, 3) + 2), 3);
});

test("accidentals follow the key and last to the end of the bar", () => {
  const sharp = GLYPHS.accidentalSharp.d;
  const natural = GLYPHS.accidentalNatural.d;
  // G major: F♯ needs no sign; F natural does, and the next F in the bar needs none.
  const g = renderMusic(stave([n("F#5"), n("F5"), n("F5"), { t: "bar" }, n("F5")], { key: 1 })).svg;
  assert.equal(count(g, sharp), 1); // only the key signature's
  assert.equal(count(g, natural), 2); // once per bar
  // C major: F♯ twice in one bar is signed once.
  const c = renderMusic(stave([n("F#4"), n("F#4")])).svg;
  assert.equal(count(c, sharp), 1);
});

test("ledger lines above and below", () => {
  const lines = (svg: string) => (svg.match(/<line [^>]*stroke-width="2\.29"/g) ?? []).length;
  assert.equal(lines(renderMusic(stave([n("C4")])).svg), 1); // middle C: one
  assert.equal(lines(renderMusic(stave([n("A5")])).svg), 1);
  assert.equal(lines(renderMusic(stave([n("C6")])).svg), 2);
  assert.equal(lines(renderMusic(stave([n("G4")])).svg), 0);
});

test("every note, key and fret can be tapped; the slot shows a question mark", () => {
  const s = renderMusic(stave([n("C4"), n("D4"), { t: "rest", d: "q" }, { t: "slot" }])).svg;
  assert.ok(s.includes('data-el="note:0"') && s.includes('data-el="note:1"') && s.includes('data-el="note:2"'));
  assert.ok(s.includes('data-el="slot:3"') && s.includes(">?<"));
  const p = renderMusic({ v: 1, kind: "music", view: "piano", piano: { from: "C4", octaves: 1, marked: ["E4"] } }).svg;
  assert.equal((p.match(/data-el="key:/g) ?? []).length, 13); // C4 … C5
  const gtr = renderMusic({ v: 1, kind: "music", view: "guitar", guitar: { view: "box", start: 0, frets: 4, marks: [] } }).svg;
  assert.equal((gtr.match(/data-el="fret:/g) ?? []).length, 24);
  assert.equal((gtr.match(/data-el="open:/g) ?? []).length, 6);
});

test("eighths in one beat are beamed; a lone eighth keeps its flag", () => {
  const beamed = renderMusic(stave([n("E4", "e"), n("F4", "e"), n("G4", "q")], { time: "4/4" })).svg;
  assert.equal(count(beamed, GLYPHS.flag8thUp.d) + count(beamed, GLYPHS.flag8thDown.d), 0);
  const lone = renderMusic(stave([n("E4", "e"), n("G4", "q")], { time: "4/4" })).svg;
  assert.equal(count(lone, GLYPHS.flag8thUp.d), 1);
});

test("names under notes in the chosen naming; the answer's notes drawn in violet", () => {
  const sol = renderMusic({ ...stave([n("G4")], { labels: "all" }) }).svg;
  assert.ok(sol.includes(">sol<"));
  const letters = renderMusic({ ...stave([n("G4")], { labels: "all" }), names: "letters" }).svg;
  assert.ok(letters.includes(">G<"));
  const answered = renderMusic(stave([n("C4"), { t: "slot" }]), [["E4"]]).svg;
  assert.ok(answered.includes("#4f36dd") && !answered.includes(">?<"));
});

test("piano keys over 1–3 octaves; marked keys spelled either way", () => {
  assert.equal(pianoKeys({ from: "C4", octaves: 2, marked: [] }).filter((k) => k.white).length, 15);
  assert.equal(pianoKeys({ from: "C4", octaves: 9, marked: [] }).filter((k) => k.white).length, 22); // at most 3
  const a = renderMusic({ v: 1, kind: "music", view: "piano", piano: { from: "C4", octaves: 1, marked: ["Db4"] } }).svg;
  const b = renderMusic({ v: 1, kind: "music", view: "piano", piano: { from: "C4", octaves: 1, marked: ["C#4"] } }).svg;
  assert.equal(a, b);
});

test("renderFigure draws music", () => {
  assert.ok(renderFigure(stave([n("C4")]))?.svg.startsWith("<svg"));
});
