// Geometry helpers for hand-drawn SVG: Catmull-Rom smoothing, sampling, offsets.
export const f = (n) => +n.toFixed(1);
export function cr(pts, closed = true, t = 1) {
  const n = pts.length;
  const P = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6 * t, p1[1] + (p2[1] - p0[1]) / 6 * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6 * t, p2[1] - (p3[1] - p1[1]) / 6 * t];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? "Z" : "");
}
// Dense samples of the Catmull-Rom curve
export function sample(pts, closed = true, per = 12, t = 1) {
  const n = pts.length, out = [];
  const P = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6 * t, p1[1] + (p2[1] - p0[1]) / 6 * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6 * t, p2[1] - (p3[1] - p1[1]) / 6 * t];
    for (let k = 0; k < per; k++) {
      const u = k / per, v = 1 - u;
      out.push([v*v*v*p1[0] + 3*v*v*u*c1[0] + 3*v*u*u*c2[0] + u*u*u*p2[0], v*v*v*p1[1] + 3*v*v*u*c1[1] + 3*v*u*u*c2[1] + u*u*u*p2[1]]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
// Offset a closed sampled polygon by d along normals (positive = outward for clockwise-in-screen polygons)
export function offset(poly, d, closed = true) {
  const n = poly.length;
  return poly.map((p, i) => {
    const a = poly[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = poly[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    return [p[0] - dy / L * d, p[1] + dx / L * d];
  });
}
export const every = (arr, k) => arr.filter((_, i) => i % k === 0);
export const poly = (pts, closed = true) => "M" + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join("L") + (closed ? "Z" : "");
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const pol = (c, r, ang) => [c[0] + r * Math.cos(ang), c[1] + r * Math.sin(ang)];
export const deg = (x) => x * Math.PI / 180;
// Ray from c at angle ang: distance to first crossing of closed polygon
export function rayHit(c, ang, polyg) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  let best = Infinity;
  for (let i = 0; i < polyg.length; i++) {
    const a = polyg[i], b = polyg[(i + 1) % polyg.length];
    const ex = b[0] - a[0], ey = b[1] - a[1];
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0] - c[0]) * ey - (a[1] - c[1]) * ex) / den;
    const s = ((a[0] - c[0]) * dy - (a[1] - c[1]) * dx) / den;
    if (t > 0 && s >= 0 && s <= 1) best = Math.min(best, t);
  }
  return best;
}
// A tube along a centerline (open), with widths per point → closed outline points
export function tube(center, widths, per = 8) {
  const s = sample(center, false, per);
  const w = (i) => { const u = i / (s.length - 1) * (widths.length - 1); const k = Math.min(widths.length - 2, Math.floor(u)); return widths[k] + (widths[k + 1] - widths[k]) * (u - k); };
  const L = s.map((p, i) => offset(s, w(i) / 2, false)[i]);
  const R = s.map((p, i) => offset(s, -w(i) / 2, false)[i]);
  return [...L, ...R.reverse()];
}
export function svgDoc(w, h, body, defs = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>\n`;
}
