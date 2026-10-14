import { test } from "node:test";
import assert from "node:assert/strict";
import {
  answerLabel, barLengths, barQuarters, formatPitch, interval, intervalName, keyAlters, keyName, keyOf, midi, normalizePitch,
  parseAnswer, parsePitch, pitchLabel, pitchName, pitchOfMidi, sameAnswer, triad, triadName,
} from "./musicMath";

const P = (s: string) => parsePitch(s)!;

test("pitches read, write and count", () => {
  assert.deepEqual(P("F#4"), { step: 3, alter: 1, octave: 4 });
  assert.equal(normalizePitch("bb3"), "Bb3");
  assert.equal(normalizePitch("C♯5"), "C#5");
  assert.equal(normalizePitch("Cx4"), "Cx4");
  assert.equal(parsePitch("H4"), null);
  assert.equal(parsePitch("C9"), null);
  assert.equal(midi(P("C4")), 60);
  assert.equal(midi(P("A4")), 69);
  assert.equal(midi(P("Cb4")), 59); // the same key as B3
  assert.equal(formatPitch(pitchOfMidi(61)), "C#4");
});

test("names: solfège by default, letters on request, in three languages", () => {
  assert.equal(pitchName(P("G4")), "sol");
  assert.equal(pitchName(P("A4")), "lya");
  assert.equal(pitchName(P("F#4")), "fa♯");
  assert.equal(pitchName(P("Bb3"), "solfege", "az", false), "si bemol");
  assert.equal(pitchName(P("Bb3"), "letters", "en", false), "B flat");
  assert.equal(pitchName(P("G4"), "solfege", "ru"), "соль");
  assert.equal(pitchLabel(P("G4")), "Sol (G4)");
  assert.equal(pitchLabel(P("F#5")), "Fa diyez (F♯5)");
});

test("intervals by letter and by size", () => {
  const name = (a: string, b: string) => intervalName(interval(P(a), P(b))!);
  assert.equal(name("C4", "E4"), "böyük tersiya");
  assert.equal(name("E4", "G4"), "kiçik tersiya");
  assert.equal(name("C4", "G4"), "xalis kvinta");
  assert.equal(name("F4", "B4"), "artırılmış kvarta");
  assert.equal(name("B3", "F4"), "azaldılmış kvinta");
  assert.equal(name("G4", "C4"), "xalis kvinta"); // either order: the lower note first
  assert.equal(name("G4", "C5"), "xalis kvarta");
  assert.equal(name("C4", "C5"), "xalis oktava");
  assert.equal(name("D4", "D4"), "xalis prima");
  assert.equal(intervalName(interval(P("C4"), P("E4"))!, "ru"), "большая терция");
  assert.equal(intervalName(interval(P("C4"), P("E5"))!), null); // past an octave
});

test("triads in any order or inversion", () => {
  assert.deepEqual(triad(["C4", "E4", "G4"].map(P))?.quality, "major");
  assert.equal(triad(["A3", "C4", "E4"].map(P))?.quality, "minor");
  const inv = triad(["E4", "G4", "C5"].map(P))!;
  assert.equal(formatPitch(inv.root), "C5");
  assert.equal(inv.inversion, 1);
  assert.equal(triad(["B3", "D4", "F4"].map(P))?.quality, "diminished");
  assert.equal(triad(["C4", "E4", "G#4"].map(P))?.quality, "augmented");
  assert.equal(triad(["C4", "D4", "G4"].map(P)), null);
  assert.equal(triadName("minor"), "minor üçsəsi");
});

test("key signatures", () => {
  assert.deepEqual(keyAlters(2), [1, 0, 0, 1, 0, 0, 0]); // F♯ C♯
  assert.deepEqual(keyAlters(-1), [0, 0, 0, 0, 0, 0, -1]); // B♭
  const name = (n: number, mode: "major" | "minor") => keyName(keyOf(n)[mode], mode);
  assert.equal(name(0, "major"), "Do major");
  assert.equal(name(0, "minor"), "Lya minor");
  assert.equal(name(1, "major"), "Sol major");
  assert.equal(name(1, "minor"), "Mi minor");
  assert.equal(name(-1, "major"), "Fa major");
  assert.equal(name(-3, "major"), "Mi bemol major");
  assert.equal(name(6, "major"), "Fa diyez major");
  assert.equal(name(-6, "major"), "Sol bemol major");
});

test("beats in a bar", () => {
  assert.equal(barQuarters("3/4"), 3);
  assert.equal(barQuarters("6/8"), 3);
  assert.equal(barQuarters("C"), 4);
  assert.deepEqual(
    barLengths([{ t: "note", p: ["C4"], d: "h", dot: true }, { t: "note", p: ["D4"], d: "q" }, { t: "bar" }, { t: "note", p: ["E4"], d: "e" }, { t: "rest", d: "e" }]),
    [4, 1],
  );
});

test("answers written as notes", () => {
  assert.deepEqual(parseAnswer("stave", "g4  c5+e5"), [["G4"], ["C5", "E5"]]);
  assert.equal(parseAnswer("stave", "G4 X9"), null);
  assert.deepEqual(parseAnswer("guitar", "6:3 5:02"), [["6:3"], ["5:2"]]);
  // Stave: spelling and order count; a chord in any order.
  assert.ok(sameAnswer("stave", "C4+E4+G4", "G4+C4+E4"));
  assert.ok(!sameAnswer("stave", "F#4", "Gb4"));
  assert.ok(!sameAnswer("stave", "C4 D4", "D4 C4"));
  // Piano: the key counts, in any order.
  assert.ok(sameAnswer("piano", "Gb4 C4", "C4 F#4"));
  assert.ok(!sameAnswer("piano", "C4 E4", "C4 E4 G4"));
  // Guitar: the same places, or the same notes sounding (3rd string 4th fret = 2nd string open: B3).
  assert.ok(sameAnswer("guitar", "6:3 5:2", "5:2 6:3"));
  assert.ok(sameAnswer("guitar", "3:4", "2:0"));
  assert.ok(!sameAnswer("guitar", "3:4", "2:1"));
  assert.ok(!sameAnswer("stave", "", "C4"));
  assert.equal(answerLabel("stave", "G4"), "Sol (G4)");
  assert.equal(answerLabel("stave", "C4 E4 G4"), "do, mi, sol");
  assert.equal(answerLabel("guitar", "6:3"), "6 sim – 3 lad");
});
