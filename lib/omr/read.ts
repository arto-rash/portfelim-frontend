import jsQR from "jsqr";
import { apply, homography, shrink, straighten, type Gray, type Homography, type Point } from "./geometry";
import { findCorners, markerBlobs } from "./markers";

/**
 * Reading a photographed answer sheet (layout from the backend's
 * App\Support\SheetLayout): find the corner markers, straighten the page,
 * read its QR code (which sheet, which page — and so which way up it is),
 * then look inside every bubble.
 *
 * A bubble is judged by how dark its inside is against the paper around it.
 * One clearly dark bubble in a field is the answer; none is a blank; two, or
 * one only half dark (pencil, an erasure), is a doubt for the teacher —
 * never a guess.
 */

export type Bubble = { x: number; y: number; r: number; v: number | string; label: string };
export type Field = { key: string; label?: string; bubbles: Bubble[] };
export type Block = { qid: number; n: number; type: "choice" | "grid" | "digits" | "write"; page: number; x: number; y: number; w: number; h: number; fields: Field[] };
export type SheetLayout = {
  version: number;
  page: { w: number; h: number };
  pages: number;
  markers: Point[];
  marker_size: number;
  qr: { x: number; y: number; size: number };
  name_box: { x: number; y: number; w: number; h: number };
  blocks: Block[];
};

export type Doubt = { qid: number; n: number; key: string; reason: "two" | "faint" };
export type FieldRead = { value: number | string | null; scores: number[] };
export type PageRead = {
  code: string;
  page: number;
  /** question id → field key → value (null: nothing marked). */
  read: Record<string, Record<string, number | string | null>>;
  /** Every field's darkness per bubble, for drawing what was seen. */
  fields: Record<string, Record<string, FieldRead>>;
  doubts: Doubt[];
  /** The page flat, PPM pixels to the millimetre. */
  sheet: Gray;
};

/** Pixels per millimetre of the straightened page. */
export const PPM = 6;

export type ReadError = "no-sheet" | "no-code" | "unknown-sheet";

/** The QR code on a sheet: JB1:<code>:<page>. */
export function parseCode(text: string): { code: string; page: number } | null {
  const m = /^JB1:([A-Z0-9]{6,12}):(\d)$/.exec(text.trim());
  return m ? { code: m[1], page: Number(m[2]) } : null;
}

/**
 * One photo, read. `layoutFor` gives the layout of the sheet a code names
 * (null when the code is not of this exam).
 */
export function readPhoto(photo: Gray, layoutFor: (code: string) => SheetLayout | null, anyLayout: SheetLayout): PageRead | ReadError {
  // Markers on a smaller copy (fast), the page straightened from the full photo (sharp).
  const factor = Math.max(1, Math.floor(Math.max(photo.w, photo.h) / 1100));
  const small = shrink(photo, factor);
  const { markers, page } = anyLayout;
  const aspect = (markers[1].x - markers[0].x) / (markers[3].y - markers[0].y);
  const corners = findCorners(markerBlobs(small), aspect);
  if (!corners) return "no-sheet";
  const inPhoto = corners.map((p) => ({ x: (p.x + 0.5) * factor - 0.5, y: (p.y + 0.5) * factor - 0.5 }));

  // Which way up: the turn of the corners that puts the QR code where it is printed.
  for (let turn = 0; turn < 4; turn++) {
    const H = homography(markers, [0, 1, 2, 3].map((k) => inPhoto[(k + turn) % 4]));
    const found = qrAt(photo, H, anyLayout);
    if (!found) continue;
    const layout = layoutFor(found.code);
    if (!layout) return "unknown-sheet";
    const sheet = straighten(photo, H, page.w, page.h, PPM);
    return { ...found, ...readBubbles(sheet, layout, found.page), sheet };
  }
  return "no-code";
}

function qrAt(photo: Gray, H: Homography, layout: SheetLayout): { code: string; page: number } | null {
  const { x, y, size } = layout.qr;
  const pad = 4;
  const ppm = 8;
  const n = Math.round((size + 2 * pad) * ppm);
  const rgba = new Uint8ClampedArray(n * n * 4);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const mm = { x: x - pad + (i + 0.5) / ppm, y: y - pad + (j + 0.5) / ppm };
      const p = apply(H, mm);
      const v = sampleSafe(photo, p.x, p.y);
      const k = (j * n + i) * 4;
      rgba[k] = rgba[k + 1] = rgba[k + 2] = v;
      rgba[k + 3] = 255;
    }
  }
  const found = jsQR(rgba, n, n, { inversionAttempts: "dontInvert" });
  return found ? parseCode(found.data) : null;
}

function sampleSafe(g: Gray, x: number, y: number): number {
  const xi = Math.round(x);
  const yi = Math.round(y);
  return xi < 0 || yi < 0 || xi >= g.w || yi >= g.h ? 255 : g.data[yi * g.w + xi];
}

/** How dark a bubble's inside is against the paper just outside it: 0 empty … 1 solid. */
function darkness(sheet: Gray, b: Bubble): number {
  const cx = b.x * PPM;
  const cy = b.y * PPM;
  const r = b.r * PPM;
  let inner = 0;
  let n = 0;
  const ring: number[] = [];
  const reach = Math.ceil(r * 1.7);
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const d = Math.hypot(dx, dy);
      const x = Math.round(cx + dx);
      const y = Math.round(cy + dy);
      if (x < 0 || y < 0 || x >= sheet.w || y >= sheet.h) continue;
      const v = sheet.data[y * sheet.w + x];
      // Inside, clear of the printed circle; and the paper round it, clear of it too.
      if (d <= r * 0.62) {
        inner += v;
        n++;
      } else if (d >= r * 1.3 && d <= r * 1.65) ring.push(v);
    }
  }
  ring.sort((a, b) => a - b);
  const paper = Math.max(60, ring[Math.floor(ring.length * 0.75)] ?? 255);
  return Math.max(0, Math.min(1, 1 - inner / n / paper));
}

/** Thresholds on darkness: a mark, and below it a mark too faint to be sure of. */
const MARK = 0.42;
const FAINT = 0.22;

function readBubbles(sheet: Gray, layout: SheetLayout, page: number): Pick<PageRead, "read" | "fields" | "doubts"> {
  const read: PageRead["read"] = {};
  const fields: PageRead["fields"] = {};
  const doubts: Doubt[] = [];
  for (const block of layout.blocks) {
    if (block.page !== page || block.type === "write") continue;
    const q = String(block.qid);
    read[q] = {};
    fields[q] = {};
    for (const f of block.fields) {
      const scores = f.bubbles.map((b) => darkness(sheet, b));
      const order = scores.map((s, i) => [s, i] as const).sort((a, b) => b[0] - a[0]);
      const [first, second] = order;
      let value: number | string | null = null;
      if (first[0] >= MARK && (second?.[0] ?? 0) < MARK) {
        value = f.bubbles[first[1]].v;
        // A second, fainter mark (an erasure, a change of mind) is worth a look.
        if ((second?.[0] ?? 0) >= FAINT + 0.08) doubts.push({ qid: block.qid, n: block.n, key: f.key, reason: "faint" });
      } else if (first[0] >= MARK) {
        doubts.push({ qid: block.qid, n: block.n, key: f.key, reason: "two" });
      } else if (first[0] >= FAINT) {
        doubts.push({ qid: block.qid, n: block.n, key: f.key, reason: "faint" });
      }
      read[q][f.key] = value;
      fields[q][f.key] = { value, scores: scores.map((s) => Math.round(s * 100) / 100) };
    }
  }
  return { read, fields, doubts };
}
