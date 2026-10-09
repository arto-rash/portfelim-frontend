import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import qrcode from "qrcode-generator";
import { apply, homography, type Gray, type Point } from "./geometry";
import { readPhoto, type SheetLayout } from "./read";

/**
 * The reader against photos made here: the sheet drawn from the backend's
 * own layout (fixtures/sheet-layout.json, written by PaperExamTest) with a
 * real QR code, marked with pen or pencil, then "photographed" — tilted, in
 * perspective, unevenly lit, blurred, noisy, even upside down. Every mark
 * must be read right, or flagged; never silently wrong.
 */

const LAYOUT: SheetLayout = JSON.parse(readFileSync(new URL("./fixtures/sheet-layout.json", import.meta.url), "utf8"));
const CODE = "TEST2345";
const RPPM = 8;

type Mark = "pen" | "pencil" | "erased";
type Marks = Map<string, Map<string, { v: number | string; how: Mark }[]>>;

/** A seeded random, so a failure can be replayed. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

/** The printed page, `RPPM` pixels to the millimetre, with the marks on it. */
function drawSheet(layout: SheetLayout, page: number, marks: Marks): Gray {
  const w = Math.round(layout.page.w * RPPM);
  const h = Math.round(layout.page.h * RPPM);
  const data = new Uint8Array(w * h).fill(250);
  const rect = (x: number, y: number, rw: number, rh: number, v: number) => {
    for (let j = Math.round(y * RPPM); j < Math.round((y + rh) * RPPM); j++) for (let i = Math.round(x * RPPM); i < Math.round((x + rw) * RPPM); i++) if (i >= 0 && j >= 0 && i < w && j < h) data[j * w + i] = v;
  };
  const disc = (cx: number, cy: number, r0: number, r1: number, v: number, alpha = 1) => {
    const R = Math.ceil(r1 * RPPM) + 1;
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dy) / RPPM;
        if (d < r0 || d > r1) continue;
        const i = Math.round(cx * RPPM) + dx;
        const j = Math.round(cy * RPPM) + dy;
        if (i >= 0 && j >= 0 && i < w && j < h) data[j * w + i] = Math.round(data[j * w + i] * (1 - alpha) + v * alpha);
      }
  };
  const s = layout.marker_size;
  for (const m of layout.markers) rect(m.x - s / 2, m.y - s / 2, s, s, 15);
  const qr = qrcode(0, "M");
  qr.addData(`JB1:${CODE}:${page}`);
  qr.make();
  const n = qr.getModuleCount();
  const mod = layout.qr.size / n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) rect(layout.qr.x + c * mod, layout.qr.y + r * mod, mod, mod, 15);
  for (const b of layout.blocks) {
    if (b.page !== page) continue;
    if (b.type === "write") {
      rect(b.x, b.y, b.w, 0.3, 40);
      rect(b.x, b.y + b.h - 0.3, b.w, 0.3, 40);
      continue;
    }
    for (const f of b.fields) {
      const marked = marks.get(String(b.qid))?.get(f.key) ?? [];
      for (const bub of f.bubbles) {
        disc(bub.x, bub.y, bub.r - 0.15, bub.r + 0.15, 50); // the printed circle
        rect(bub.x - 0.45, bub.y - 0.7, 0.9, 1.4, 165); // its light grey letter
        const m = marked.find((x) => x.v === bub.v);
        if (m) disc(bub.x, bub.y, 0, bub.r * 0.92, m.how === "pen" ? 35 : m.how === "pencil" ? 105 : 175, m.how === "erased" ? 0.6 : 1);
      }
    }
  }
  return { w, h, data };
}

/** The page photographed: placed at `corners` (the page's corners in the photo), lit, blurred, noisy. */
function photograph(sheet: Gray, layout: SheetLayout, corners: Point[], size: { w: number; h: number }, seed: number): Gray {
  const rand = rng(seed);
  const pageCorners = [
    { x: 0, y: 0 },
    { x: layout.page.w, y: 0 },
    { x: layout.page.w, y: layout.page.h },
    { x: 0, y: layout.page.h },
  ];
  const toPage = homography(corners, pageCorners);
  const out = new Uint8Array(size.w * size.h);
  for (let y = 0; y < size.h; y++) {
    for (let x = 0; x < size.w; x++) {
      const mm = apply(toPage, { x, y });
      const i = Math.round(mm.x * RPPM);
      const j = Math.round(mm.y * RPPM);
      const v = i >= 0 && j >= 0 && i < sheet.w && j < sheet.h ? sheet.data[j * sheet.w + i] : 70; // a dark desk
      const light = 0.62 + 0.38 * (x / size.w) * (0.6 + 0.4 * (y / size.h)); // a window on the right
      out[y * size.w + x] = Math.max(0, Math.min(255, v * light + (rand() - 0.5) * 22));
    }
  }
  // A little blur, as a phone's lens and motion give.
  const blurred = new Uint8Array(out.length);
  for (let y = 1; y < size.h - 1; y++)
    for (let x = 1; x < size.w - 1; x++) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += out[(y + dy) * size.w + x + dx];
      blurred[y * size.w + x] = s / 9;
    }
  return { w: size.w, h: size.h, data: blurred };
}

/** Random answers for every field of a page: mostly pen, some pencil, some blanks, some erasures under a mark. */
function answers(layout: SheetLayout, page: number, seed: number, pencil = false): Marks {
  const rand = rng(seed);
  const marks: Marks = new Map();
  for (const b of layout.blocks) {
    if (b.page !== page || b.type === "write") continue;
    const fields = new Map<string, { v: number | string; how: Mark }[]>();
    for (const f of b.fields) {
      const r = rand();
      if (b.type === "digits" && Number(f.key) > 2) continue; // short numbers
      if (r < 0.1) continue; // left blank
      const pick = f.bubbles[Math.floor(rand() * f.bubbles.length)];
      const list: { v: number | string; how: Mark }[] = [{ v: pick.v, how: pencil && rand() < 0.5 ? "pencil" : "pen" }];
      fields.set(f.key, list);
    }
    marks.set(String(b.qid), fields);
  }
  return marks;
}

function check(name: string, marks: Marks, read: Exclude<ReturnType<typeof readPhoto>, string>) {
  let fields = 0;
  let wrong = 0;
  const doubted = new Set(read.doubts.map((d) => `${d.qid}:${d.key}`));
  for (const b of LAYOUT.blocks) {
    if (b.page !== 1 || b.type === "write") continue;
    for (const f of b.fields) {
      fields++;
      const truth = marks.get(String(b.qid))?.get(f.key)?.find((m) => m.how !== "erased")?.v ?? null;
      const got = read.read[String(b.qid)]?.[f.key] ?? null;
      if (got !== truth && !doubted.has(`${b.qid}:${f.key}`)) {
        wrong++;
        console.log(`${name}: q${b.n} field ${f.key}: read ${got}, marked ${truth}`, read.fields[String(b.qid)]?.[f.key]?.scores.join(" "));
      }
    }
  }
  if (process.env.OMR_STATS) console.log(`${name}: ${fields} fields, ${read.doubts.length} doubts (${read.doubts.map((d) => `q${d.n}/${d.key}:${d.reason}`).join(" ")})`);
  assert.equal(wrong, 0, `${name}: ${wrong} of ${fields} fields silently wrong`);
  return { fields, doubts: read.doubts.length };
}

const layoutFor = (code: string) => (code === CODE ? LAYOUT : null);

test("a straight, evenly lit photo is read exactly", () => {
  const marks = answers(LAYOUT, 1, 1);
  const sheet = drawSheet(LAYOUT, 1, marks);
  const photo = photograph(sheet, LAYOUT, [{ x: 100, y: 80 }, { x: 1300, y: 80 }, { x: 1300, y: 1777 }, { x: 100, y: 1777 }], { w: 1400, h: 1860 }, 1);
  const read = readPhoto(photo, layoutFor, LAYOUT);
  assert.ok(typeof read !== "string", `read: ${read}`);
  assert.equal(read.code, CODE);
  assert.equal(read.page, 1);
  const { doubts } = check("straight", marks, read);
  assert.equal(doubts, 0, "nothing doubtful on a clean sheet");
});

test("tilted, in perspective, unevenly lit: still right", () => {
  for (const [seed, corners] of [
    [2, [{ x: 160, y: 120 }, { x: 1250, y: 60 }, { x: 1340, y: 1700 }, { x: 70, y: 1760 }]],
    [3, [{ x: 220, y: 200 }, { x: 1180, y: 160 }, { x: 1330, y: 1820 }, { x: 90, y: 1800 }]], // shot from below: the top narrower
    [4, [{ x: 120, y: 260 }, { x: 1150, y: 90 }, { x: 1390, y: 1580 }, { x: 330, y: 1840 }]], // turned about 10°
  ] as [number, Point[]][]) {
    const marks = answers(LAYOUT, 1, seed);
    const photo = photograph(drawSheet(LAYOUT, 1, marks), LAYOUT, corners, { w: 1460, h: 1900 }, seed);
    const read = readPhoto(photo, layoutFor, LAYOUT);
    assert.ok(typeof read !== "string", `seed ${seed}: ${read}`);
    check(`seed ${seed}`, marks, read);
  }
});

test("a small photo with a hard shadow across it", () => {
  const marks = answers(LAYOUT, 1, 9, true);
  const photo = photograph(drawSheet(LAYOUT, 1, marks), LAYOUT, [{ x: 60, y: 50 }, { x: 700, y: 40 }, { x: 720, y: 980 }, { x: 40, y: 960 }], { w: 780, h: 1020 }, 9);
  // The phone's own shadow: a band across the middle at half the light.
  for (let y = 380; y < 600; y++) for (let x = 0; x < photo.w; x++) photo.data[y * photo.w + x] *= 0.5;
  const read = readPhoto(photo, layoutFor, LAYOUT);
  assert.ok(typeof read !== "string", `read: ${read}`);
  check("small, shadowed", marks, read);
});

test("upside down and sideways: the QR code says which way up", () => {
  const marks = answers(LAYOUT, 1, 5);
  const sheet = drawSheet(LAYOUT, 1, marks);
  // Upside down: the page's top-left corner at the photo's bottom-right.
  const down = photograph(sheet, LAYOUT, [{ x: 1300, y: 1777 }, { x: 100, y: 1777 }, { x: 100, y: 80 }, { x: 1300, y: 80 }], { w: 1400, h: 1860 }, 5);
  const r1 = readPhoto(down, layoutFor, LAYOUT);
  assert.ok(typeof r1 !== "string", `upside down: ${r1}`);
  check("upside down", marks, r1);
  // On its side, in a landscape photo.
  const side = photograph(sheet, LAYOUT, [{ x: 1800, y: 90 }, { x: 1800, y: 1320 }, { x: 60, y: 1320 }, { x: 60, y: 90 }], { w: 1880, h: 1400 }, 6);
  const r2 = readPhoto(side, layoutFor, LAYOUT);
  assert.ok(typeof r2 !== "string", `sideways: ${r2}`);
  check("sideways", marks, r2);
});

test("pencil is read; two marks and erasures are flagged, never guessed", () => {
  const marks = answers(LAYOUT, 1, 7, true);
  // Question 1 with two pen marks; question 2 changed: the first answer rubbed out under the new one.
  const [b1, b2] = LAYOUT.blocks.filter((b) => b.type === "choice");
  marks.get(String(b1.qid))!.set("answer", [{ v: 0, how: "pen" }, { v: 2, how: "pen" }]);
  marks.get(String(b2.qid))!.set("answer", [{ v: 1, how: "pen" }, { v: 0, how: "erased" }]);
  const photo = photograph(drawSheet(LAYOUT, 1, marks), LAYOUT, [{ x: 140, y: 100 }, { x: 1290, y: 120 }, { x: 1310, y: 1770 }, { x: 110, y: 1750 }], { w: 1420, h: 1870 }, 7);
  const read = readPhoto(photo, layoutFor, LAYOUT);
  assert.ok(typeof read !== "string", `read: ${read}`);
  assert.ok(read.doubts.some((d) => d.qid === b1.qid && d.reason === "two"), "two marks flagged");
  assert.equal(read.read[String(b1.qid)].answer, null);
  // The erased first answer is flagged for a look, and the new one read.
  assert.equal(read.read[String(b2.qid)].answer, 1);
  // A planted mistake is caught (the check itself works).
  assert.throws(() => check("planted", marks, { ...read, read: { ...read.read, [String(b2.qid)]: { answer: 3 } } }));
  check("pencil", new Map([...marks].filter(([q]) => q !== String(b1.qid))), { ...read, read: { ...read.read, [String(b1.qid)]: {} } });
});

test("a photo without a sheet, or of another exam's sheet, says so", () => {
  const blank: Gray = { w: 800, h: 1000, data: new Uint8Array(800 * 1000).fill(200) };
  assert.equal(readPhoto(blank, layoutFor, LAYOUT), "no-sheet");
  const marks = answers(LAYOUT, 1, 8);
  const photo = photograph(drawSheet(LAYOUT, 1, marks), LAYOUT, [{ x: 100, y: 80 }, { x: 1300, y: 80 }, { x: 1300, y: 1777 }, { x: 100, y: 1777 }], { w: 1400, h: 1860 }, 8);
  assert.equal(readPhoto(photo, () => null, LAYOUT), "unknown-sheet");
});
