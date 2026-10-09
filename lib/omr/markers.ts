import type { Gray, Point } from "./geometry";

/**
 * Finding the four solid corner squares of an answer sheet in a photo.
 *
 * Dark is decided against the neighbourhood (so a shadow across the page does
 * not swallow it), dark pixels are grouped into blobs, and a blob counts as a
 * marker when it is about square, solid, and solid at its very centre — which
 * keeps out the QR code's hollow finder squares and the hollow bubbles. Of
 * those, the four that make the largest sensible quadrilateral are the
 * corners, returned top-left, top-right, bottom-right, bottom-left as the
 * photo shows them.
 */

export type Blob = Point & { size: number; area: number };

/** Dark where clearly darker than the average around it. */
export function darkMask(g: Gray): Uint8Array {
  const { w, h, data } = g;
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += data[y * w + x];
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + row;
    }
  }
  const r = Math.max(8, Math.round(Math.min(w, h) / 30));
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const sum = integral[y1 * (w + 1) + x1] - integral[y0 * (w + 1) + x1] - integral[y1 * (w + 1) + x0] + integral[y0 * (w + 1) + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      const v = data[y * w + x];
      mask[y * w + x] = v < mean * 0.78 && v < 170 ? 1 : 0;
    }
  }
  return mask;
}

/** Marker-like blobs: square, solid, solid at the centre. */
export function markerBlobs(g: Gray, mask = darkMask(g)): Blob[] {
  const { w, h } = g;
  const label = new Int32Array(w * h);
  const out: Blob[] = [];
  const minSide = Math.min(w, h);
  const stack: number[] = [];
  let next = 0;
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue;
    next++;
    let count = 0;
    let sx = 0;
    let sy = 0;
    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;
    stack.push(start);
    label[start] = next;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w;
      const y = (i - x) / w;
      count++;
      sx += x;
      sy += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const visit = (j: number) => {
        if (mask[j] && !label[j]) {
          label[j] = next;
          stack.push(j);
        }
      };
      if (x > 0) visit(i - 1);
      if (x < w - 1) visit(i + 1);
      if (y > 0) visit(i - w);
      if (y < h - 1) visit(i + w);
    }
    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    if (bw < 6 || bh < 6 || bw > minSide * 0.12 || bh > minSide * 0.12) continue;
    const aspect = bw / bh;
    if (aspect < 0.6 || aspect > 1.65) continue;
    if (count / (bw * bh) < 0.5) continue;
    const cx = sx / count;
    const cy = sy / count;
    // Solid in the middle, and the middle is this blob's own (a hollow square's middle is not).
    const rr = Math.max(1, Math.round(Math.min(bw, bh) * 0.22));
    let own = 0;
    let all = 0;
    for (let dy = -rr; dy <= rr; dy++) {
      for (let dx = -rr; dx <= rr; dx++) {
        const x = Math.round(cx + dx);
        const y = Math.round(cy + dy);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        all++;
        if (label[y * w + x] === next) own++;
      }
    }
    if (own / all < 0.9) continue;
    out.push({ x: cx, y: cy, size: Math.sqrt(count), area: count });
  }
  return out;
}

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** The quadrilateral's corners in order round it, starting top-left as the photo shows it. */
export function orderCorners(pts: Point[]): Point[] {
  const c = { x: pts.reduce((a, p) => a + p.x, 0) / 4, y: pts.reduce((a, p) => a + p.y, 0) / 4 };
  const round = [...pts].sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x));
  // Clockwise on screen (y down) from the one nearest the top-left.
  const start = round.reduce((best, p, i) => (p.x + p.y < round[best].x + round[best].y ? i : best), 0);
  return [0, 1, 2, 3].map((k) => round[(start + k) % 4]);
}

/**
 * The four corner markers, or null. `aspect` is the sheet's marker rectangle,
 * width over height (A4 portrait: 186 / 273).
 */
export function findCorners(blobs: Blob[], aspect: number): Point[] | null {
  const top = [...blobs].sort((a, b) => b.area - a.area).slice(0, 16);
  let best: { pts: Point[]; score: number } | null = null;
  for (let a = 0; a < top.length; a++)
    for (let b = a + 1; b < top.length; b++)
      for (let c = b + 1; c < top.length; c++)
        for (let d = c + 1; d < top.length; d++) {
          const four = [top[a], top[b], top[c], top[d]];
          const sizes = four.map((p) => p.size);
          if (Math.max(...sizes) > 2.2 * Math.min(...sizes)) continue;
          const q = orderCorners(four);
          // Convex, and each side long next to the markers.
          const turns = [0, 1, 2, 3].map((i) => cross(q[i], q[(i + 1) % 4], q[(i + 2) % 4]));
          if (!turns.every((t) => t > 0)) continue;
          const side = (i: number) => Math.hypot(q[(i + 1) % 4].x - q[i].x, q[(i + 1) % 4].y - q[i].y);
          const [top_, right, bottom, left] = [0, 1, 2, 3].map(side);
          const mean = sizes.reduce((s, x) => s + x, 0) / 4;
          if (Math.min(top_, right, bottom, left) < mean * 8) continue;
          // Upright or lying on its side, the sheet's shape within what a slanted photo can do to it.
          const ratio = (top_ + bottom) / (left + right);
          const fit = Math.min(Math.abs(Math.log(ratio / aspect)), Math.abs(Math.log(ratio * aspect)));
          if (fit > 0.55) continue;
          const area = Math.abs(cross(q[0], q[1], q[2])) / 2 + Math.abs(cross(q[0], q[2], q[3])) / 2;
          const score = area * (1 - fit);
          if (!best || score > best.score) best = { pts: q, score };
        }
  return best?.pts ?? null;
}
