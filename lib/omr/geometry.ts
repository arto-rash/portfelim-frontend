/**
 * The geometry the sheet reader needs: a grey image, a projective map
 * between the sheet (millimetres) and a photo (pixels), and straightening a
 * photo into a flat picture of the sheet.
 */

/** A grey image: one byte per pixel, 0 black … 255 white. */
export type Gray = { w: number; h: number; data: Uint8Array };

export type Point = { x: number; y: number };

/** RGBA pixels (a canvas's ImageData) to grey. */
export function toGray(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): Gray {
  const data = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < data.length; i++, j += 4) data[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return { w, h, data };
}

/** Smaller by a whole factor, each pixel the average of the block it covers. */
export function shrink(g: Gray, factor: number): Gray {
  if (factor <= 1) return g;
  const w = Math.floor(g.w / factor);
  const h = Math.floor(g.h / factor);
  const data = new Uint8Array(w * h);
  const n = factor * factor;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = 0; dy < factor; dy++) {
        const row = (y * factor + dy) * g.w + x * factor;
        for (let dx = 0; dx < factor; dx++) sum += g.data[row + dx];
      }
      data[y * w + x] = sum / n;
    }
  }
  return { w, h, data };
}

/** A 3×3 projective map, row-major. */
export type Homography = number[];

/** The map taking four points `from` onto four points `to` (solved exactly). */
export function homography(from: Point[], to: Point[]): Homography {
  // h · [x y 1] ∝ [u v 1]; eight unknowns, h33 = 1.
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = from[i];
    const { x: u, y: v } = to[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = solve(A, b);
  return [...h, 1];
}

export function apply(H: Homography, p: Point): Point {
  const d = H[6] * p.x + H[7] * p.y + H[8];
  return { x: (H[0] * p.x + H[1] * p.y + H[2]) / d, y: (H[3] * p.x + H[4] * p.y + H[5]) / d };
}

/** Gaussian elimination with partial pivoting. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      if (f !== 0) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}

/** Bilinear sample of a grey image; outside it reads as white. */
export function sample(g: Gray, x: number, y: number): number {
  if (x < 0 || y < 0 || x > g.w - 1 || y > g.h - 1) return 255;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(g.w - 1, x0 + 1);
  const y1 = Math.min(g.h - 1, y0 + 1);
  const fx = x - x0;
  const fy = y - y0;
  const a = g.data[y0 * g.w + x0];
  const b = g.data[y0 * g.w + x1];
  const c = g.data[y1 * g.w + x0];
  const d = g.data[y1 * g.w + x1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/**
 * The sheet as a flat picture, `ppm` pixels to the millimetre, from a photo
 * and the map from sheet millimetres to photo pixels.
 */
export function straighten(photo: Gray, H: Homography, widthMm: number, heightMm: number, ppm: number): Gray {
  const w = Math.round(widthMm * ppm);
  const h = Math.round(heightMm * ppm);
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const my = (y + 0.5) / ppm;
    for (let x = 0; x < w; x++) {
      const p = apply(H, { x: (x + 0.5) / ppm, y: my });
      data[y * w + x] = sample(photo, p.x, p.y);
    }
  }
  return { w, h, data };
}
