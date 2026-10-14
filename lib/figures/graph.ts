import type { Fn } from "./expr";
import { resolveCurves } from "./curves";
import type { GraphFigure, GraphView, Rendered } from "./types";
import { LOOK_COLORS, markerSvg } from "./look";
import { FILLS, FONT, curveLook, GRID, INK, LabelPlacer, MUTED, fillOf, formatNumber, niceStep, prettyLabel, r2, svgDocument, type Spot } from "./svg";

/**
 * Function graphs the way a textbook prints them: axes through the origin
 * with arrows, a light grid, numbered ticks, curves broken at asymptotes,
 * labelled points. Without a stored view, one is chosen that shows what
 * matters — roots, turning points, the points the question names.
 */

export const GRAPH_SIZE = { width: 480, height: 360 };

const PAD = 14;

/** Extra room for tick numbers on an axis that lies along the frame (x: one line of 11 px text; y: about "100"). */
const EDGE_NUMBERS = { bottom: 8, left: 18 };

export type GraphLayout = {
  view: GraphView;
  plot: { left: number; top: number; right: number; bottom: number };
  px: (x: number, y: number) => [number, number];
  unpx: (px: number, py: number) => [number, number];
};

/** A slider's step for a parameter: a round 0.01, 0.1, 1… giving about 50 stops, so values read cleanly (1.5, not 1.02). */
export const paramStep = (p: { min: number; max: number }) => 10 ** Math.floor(Math.log10(Math.max(1e-6, (p.max - p.min) / 50)));

/** The parameters' values by name: a = 2, b = −1… */
export const paramValues = (spec: GraphFigure): Record<string, number> => Object.fromEntries((spec.params ?? []).map((p) => [p.name, p.value]));

export function compiled(spec: GraphFigure): { fn: Fn; index: number }[] {
  return resolveCurves(spec)
    .map((c, index) => ({ fn: c.fn, index }))
    .filter((c): c is { fn: Fn; index: number } => c.fn !== null);
}

/**
 * A function's roots and turning points in [-20, 20]. A sign change is a
 * root only if bisection closes in on a zero — across a pole (1/x) the
 * values blow up instead — and a turn only where the curve is continuous.
 */
export function landmarks(fn: Fn): number[] {
  // School graphs live near the origin; a science one (a temperature, a time) may sit far out.
  // A wider look counts when it finds a few landmarks — a parabola's vertex at 35 — and not when
  // it finds dozens, as a sine does, which would shrink every wave to nothing.
  const near = scan(fn, 20, 0.05);
  for (const [reach, step] of [[200, 0.5], [2000, 5]]) {
    const wide = scan(fn, reach, step);
    if (wide.length && wide.length <= 4 && wide.some((x) => Math.abs(x) > 20)) {
      return [...near, ...wide.filter((x) => Math.abs(x) > 20)];
    }
    if (near.length) break;
  }
  return near;
}

function scan(fn: Fn, reach: number, step: number): number[] {
  const xs: number[] = [];
  const smooth = (a: number, b: number) => Math.abs(b - a) < 0.5 * (Math.abs(a) + Math.abs(b)) + 1;
  let prev = fn(-reach);
  let prevSlope = NaN;
  for (let x = -reach + step; x <= reach + 1e-9; x += step) {
    const y = fn(x);
    if (Number.isFinite(prev) && Number.isFinite(y)) {
      if (prev === 0) xs.push(x - step);
      else if (Math.sign(prev) !== Math.sign(y) && y !== 0) {
        let lo = x - step;
        let hi = x;
        for (let i = 0; i < 40; i++) {
          const mid = (lo + hi) / 2;
          if (Math.sign(fn(mid)) === Math.sign(prev)) lo = mid;
          else hi = mid;
        }
        const root = (lo + hi) / 2;
        if (Math.abs(fn(root)) < 1e-6) xs.push(root);
      }
      const slope = y - prev;
      if (Number.isFinite(prevSlope) && slope !== 0 && Math.sign(slope) !== Math.sign(prevSlope) && smooth(prev, y)) xs.push(x - step);
      prevSlope = smooth(prev, y) ? slope : NaN;
    } else {
      prevSlope = NaN;
    }
    prev = y;
  }

  return xs;
}

/**
 * The window to draw when the figure doesn't say — what a textbook shows:
 * the roots, turning points and named points with room around them, the
 * axes in view, and the branches leaving the frame rather than squashing
 * the interesting part flat.
 */
export function autoView(spec: GraphFigure, width = GRAPH_SIZE.width, height = GRAPH_SIZE.height): GraphView {
  const fns = compiled(spec).map((c) => c.fn);
  if (!fns.length && spec.segments?.length) return dataView(spec);
  const own = fns.map((fn) => landmarks(fn));
  // Where curves cross each other matters as much as where they cross the
  // axis ("find the intersection points" needs both in the picture), so the
  // roots of every difference count, at both curves' heights.
  for (let i = 0; i < fns.length; i++) {
    for (let j = i + 1; j < fns.length; j++) {
      const diff: Fn = (x) => fns[i](x) - fns[j](x);
      // The same curve twice (∫ y1 drawn over y1) meets itself everywhere: nothing to mark.
      if ([-3.7, -1.1, 0.3, 1.9, 4.6].every((x) => Math.abs(diff(x)) < 1e-9 || !Number.isFinite(diff(x)))) continue;
      const cross = landmarks(diff).filter((x) => Math.abs(diff(x)) < 1e-6);
      own[i].push(...cross);
      own[j].push(...cross);
    }
  }
  const marks = own.flat();
  // A shaded region is seen whole: its bounds, and the curves' heights at them.
  const areaXs = (spec.areas ?? []).flatMap((a) => [a.from, a.to]);
  const xs = [
    ...marks,
    ...areaXs,
    ...(spec.points ?? []).map((p) => p.x),
    ...(spec.lines ?? []).filter((l) => l.axis === "x").map((l) => l.at),
    0,
  ];

  let xmin = Math.min(...xs);
  let xmax = Math.max(...xs);
  const xpad = Math.max(2, (xmax - xmin) * 0.3);
  xmin -= xpad;
  xmax += xpad;

  // Heights that matter: the curves at their landmarks and at x = 0, the
  // named points, horizontal guides, and the x-axis itself.
  const finite = (v: number) => Number.isFinite(v) && Math.abs(v) < 1e4;
  const ys = [
    0,
    // Each curve at its own landmarks: one parabola's roots say nothing
    // about how tall the other one should be drawn.
    ...fns.flatMap((fn, i) => [...own[i], 0].map(fn)).filter(finite),
    ...(spec.points ?? []).map((p) => p.y),
    ...(spec.lines ?? []).filter((l) => l.axis === "y").map((l) => l.at),
    ...(spec.areas ?? []).flatMap((a) => [a.fn, a.other].flatMap((i) => (i !== undefined && fns[i] ? [a.from, a.to, (a.from + a.to) / 2].map((x) => fns[i](x)) : []))).filter(finite),
  ];
  // A curve with no landmarks in range (a line, an exponential) still needs
  // its values across the window.
  if (marks.length === 0) {
    for (const fn of fns) for (const x of [xmin, (xmin + xmax) / 2, xmax]) if (finite(fn(x))) ys.push(fn(x));
  }
  let ymin = Math.min(...ys);
  let ymax = Math.max(...ys);
  const ypad = Math.max(1.5, (ymax - ymin) * 0.25);
  ymin -= ypad;
  ymax += ypad;

  // Square grid cells when that costs little room, as on squared paper;
  // a steep curve keeps its own scales rather than shrink to a sliver.
  const sx = width / (xmax - xmin);
  const sy = height / (ymax - ymin);
  if (sx / sy < 1.8 && sy / sx < 1.8) {
    if (sx < sy) {
      const grow = height / sx - (ymax - ymin);
      ymin -= grow / 2;
      ymax += grow / 2;
    } else {
      const grow = width / sy - (xmax - xmin);
      xmin -= grow / 2;
      xmax += grow / 2;
    }
  }

  return { xmin, xmax, ymin, ymax };
}

/**
 * The window for a graph of data — a v–t or s–t graph, broken lines through
 * given points: just around the data and the origin, the first quadrant
 * alone when the data are all positive, each axis on its own scale (seconds
 * and metres per second share no unit).
 */
function dataView(spec: GraphFigure): GraphView {
  const pts = [...(spec.segments ?? []).flatMap((s) => s.points), ...(spec.points ?? []).map((p): [number, number] => [p.x, p.y])];
  const xs = [0, ...pts.map((p) => p[0])];
  const ys = [0, ...pts.map((p) => p[1])];
  const span = (lo: number, hi: number) => Math.max(hi - lo, 1);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Room past the data for the arrow and the axis name; a little before 0 for the tick numbers.
  return {
    xmin: x0 - span(x0, x1) * (x0 < 0 ? 0.12 : 0.08),
    xmax: x1 + span(x0, x1) * 0.14,
    ymin: y0 - span(y0, y1) * (y0 < 0 ? 0.15 : 0.1),
    ymax: y1 + span(y0, y1) * 0.18,
  };
}

export function graphLayout(spec: GraphFigure, width = GRAPH_SIZE.width, height = GRAPH_SIZE.height): GraphLayout {
  const view = spec.view ?? autoView(spec, width, height);
  // An axis along the frame's edge (a window starting at 0, as a v–t graph's does) keeps its
  // numbers outside the plot: room for them below the x-axis and left of the y-axis, or they
  // were cut off at the picture's edge.
  const plot = {
    left: view.xmin >= 0 ? PAD + EDGE_NUMBERS.left : PAD,
    top: PAD,
    right: width - PAD,
    bottom: height - PAD - (view.ymin >= 0 ? EDGE_NUMBERS.bottom : 0),
  };
  const sx = (plot.right - plot.left) / (view.xmax - view.xmin);
  const sy = (plot.bottom - plot.top) / (view.ymax - view.ymin);

  return {
    view,
    plot,
    px: (x, y) => [plot.left + (x - view.xmin) * sx, plot.bottom - (y - view.ymin) * sy],
    unpx: (px, py) => [view.xmin + (px - plot.left) / sx, view.ymin + (plot.bottom - py) / sy],
  };
}

/** Polyline segments of a function across the view, broken at gaps and asymptotes. */
export function sampleCurve(fn: Fn, layout: GraphLayout, domain?: [number, number]): [number, number][][] {
  const { view, plot } = layout;
  const from = Math.max(view.xmin, domain?.[0] ?? -Infinity);
  const to = Math.min(view.xmax, domain?.[1] ?? Infinity);
  if (!(to > from)) return [];

  const height = plot.bottom - plot.top;
  const steps = 900;
  const segments: [number, number][][] = [];
  let current: [number, number][] = [];
  let prevPy: number | null = null;

  for (let i = 0; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps;
    const y = fn(x);
    if (!Number.isFinite(y)) {
      if (current.length > 1) segments.push(current);
      current = [];
      prevPy = null;
      continue;
    }
    // Far outside the window is clamped (the clip path hides it); a jump of
    // more than a window's height between neighbours is an asymptote, not a line.
    const [px, rawPy] = layout.px(x, y);
    const py = Math.max(plot.top - height * 2, Math.min(plot.bottom + height * 2, rawPy));
    if (prevPy !== null && Math.abs(py - prevPy) > height * 1.2) {
      if (current.length > 1) segments.push(current);
      current = [];
    }
    current.push([px, py]);
    prevPy = py;
  }
  if (current.length > 1) segments.push(current);

  return segments;
}

export function renderGraph(spec: GraphFigure, width = GRAPH_SIZE.width, height = GRAPH_SIZE.height): Rendered {
  const layout = graphLayout(spec, width, height);
  const { view, plot, px } = layout;
  const parts: string[] = [];

  // Whole units whenever the window is wide enough: school graphs count 1, 2, 3.
  const step = (span: number, target: number) => {
    const s = niceStep(span, target);
    return span >= 4 && s < 1 ? 1 : s;
  };
  const xstep = step(view.xmax - view.xmin, 12);
  const ystep = step(view.ymax - view.ymin, 10);
  const ticks = (min: number, max: number, step: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v / step) * step);
    return out;
  };
  // A graph of positive data (time, a distance) has no negative side to number.
  const data = !spec.functions?.length && spec.segments?.length ? [...spec.segments.flatMap((s) => s.points), ...(spec.points ?? []).map((p) => [p.x, p.y])] : null;
  const xticks = ticks(data && data.every(([x]) => x >= 0) ? 0 : view.xmin, view.xmax, xstep);
  const yticks = ticks(data && data.every(([, y]) => y >= 0) ? 0 : view.ymin, view.ymax, ystep);

  // Axes sit at zero when zero is in view, else along the edge.
  const [ax0, ay0] = px(0, 0);
  const axisY = Math.min(plot.bottom, Math.max(plot.top, ay0));
  const axisX = Math.min(plot.right, Math.max(plot.left, ax0));

  if (spec.grid !== false) {
    const g = [
      ...xticks.map((t) => { const [x] = px(t, 0); return `M${r2(x)} ${plot.top}V${plot.bottom}`; }),
      ...yticks.map((t) => { const [, y] = px(0, t); return `M${plot.left} ${r2(y)}H${plot.right}`; }),
    ].join("");
    parts.push(`<path d="${g}" stroke="${GRID}" stroke-width="1" fill="none"/>`);
  }

  // Shaded regions go here, over the grid and under the axes and curves.
  const areaAt = parts.length;

  // Axes with arrowheads.
  parts.push(
    `<path d="M${plot.left} ${r2(axisY)}H${plot.right}M${r2(axisX)} ${plot.bottom}V${plot.top}" stroke="${INK}" stroke-width="1.4" fill="none"/>`,
    `<path d="M${plot.right} ${r2(axisY)}l-9 -4v8zM${r2(axisX)} ${plot.top}l-4 9h8z" fill="${INK}"/>`,
  );

  // Every label from here on goes through the placer: nothing overlaps,
  // nothing leaves the frame.
  const placer = new LabelPlacer({ x0: 2, y0: 2, x1: width - 2, y1: height - 2 });

  // A guide drawn on an axis is the model naming that axis: it becomes the
  // axis name, not a dashed line over the axis.
  const onAxis = (l: { axis: "x" | "y"; at: number }) => Math.abs(l.at) < 1e-9;
  const xname = spec.xlabel ?? spec.lines?.find((l) => l.axis === "y" && onAxis(l))?.label ?? "x";
  const yname = spec.ylabel ?? spec.lines?.find((l) => l.axis === "x" && onAxis(l))?.label ?? "y";

  // Ticks and their numbers; 0 once, at the origin.
  const tickMarks: string[] = [];
  const tickLabels: string[] = [];
  for (const t of xticks) {
    const [x] = px(t, 0);
    if (Math.abs(t) < 1e-9 || x > plot.right - 14) continue;
    tickMarks.push(`M${r2(x)} ${r2(axisY - 3)}v6`);
    tickLabels.push(placer.fixed(x, axisY + 15, formatNumber(t), { anchor: "middle", size: 11, fill: MUTED }));
  }
  for (const t of yticks) {
    const [, y] = px(0, t);
    if (Math.abs(t) < 1e-9 || y < plot.top + 14) continue;
    tickMarks.push(`M${r2(axisX - 3)} ${r2(y)}h6`);
    tickLabels.push(placer.fixed(axisX - 6, y + 4, formatNumber(t), { anchor: "end", size: 11, fill: MUTED }));
  }
  parts.push(`<path d="${tickMarks.join("")}" stroke="${INK}" stroke-width="1.2"/>`);
  if (ax0 >= plot.left && ax0 <= plot.right && ay0 >= plot.top && ay0 <= plot.bottom) {
    tickLabels.push(placer.fixed(axisX - 6, axisY + 15, "0", { anchor: "end", size: 11, fill: MUTED }));
  }

  // Axis names first: they matter most, beside their arrows.
  const names = [
    placer.place(plot.right - 2, axisY, prettyLabel(xname), {
      italic: xname.length <= 2,
      spots: [{ dx: 0, dy: -9, anchor: "end" }, { dx: 0, dy: 30, anchor: "end" }, { dx: -40, dy: -9, anchor: "end" }],
    }),
    placer.place(axisX, plot.top, prettyLabel(yname), {
      italic: yname.length <= 2,
      spots: [{ dx: 9, dy: 10, anchor: "start" }, { dx: -9, dy: 10, anchor: "end" }, { dx: 9, dy: 28, anchor: "start" }],
    }),
  ];

  // Straight guides: asymptotes, axes of symmetry (not ones on an axis).
  for (const line of spec.lines ?? []) {
    if (onAxis(line)) continue;
    if (line.axis === "x") {
      const [x] = px(line.at, 0);
      if (x < plot.left || x > plot.right) continue;
      parts.push(`<path d="M${r2(x)} ${plot.top}V${plot.bottom}" stroke="${MUTED}" stroke-width="1.3" stroke-dasharray="6 4"/>`);
      if (line.label) tickLabels.push(placer.place(x, plot.top + 14, prettyLabel(line.label), { size: 12, fill: MUTED, spots: [{ dx: 5, dy: 0, anchor: "start" }, { dx: -5, dy: 0, anchor: "end" }, { dx: 5, dy: 18, anchor: "start" }, { dx: -5, dy: 18, anchor: "end" }] }));
    } else {
      const [, y] = px(0, line.at);
      if (y < plot.top || y > plot.bottom) continue;
      parts.push(`<path d="M${plot.left} ${r2(y)}H${plot.right}" stroke="${MUTED}" stroke-width="1.3" stroke-dasharray="6 4"/>`);
      if (line.label) tickLabels.push(placer.place(plot.right - 4, y, prettyLabel(line.label), { size: 12, fill: MUTED, spots: [{ dx: 0, dy: -6, anchor: "end" }, { dx: 0, dy: 15, anchor: "end" }, { dx: -60, dy: -6, anchor: "end" }] }));
    }
  }

  // Points' dots are kept clear of every label.
  const shownPoints = (spec.points ?? []).map((p) => ({ p, at: px(p.x, p.y) })).filter(({ at: [x, y] }) => x >= plot.left - 2 && x <= plot.right + 2 && y >= plot.top - 2 && y <= plot.bottom + 2);
  for (const { at: [x, y] } of shownPoints) placer.block({ x0: x - 5, y0: y - 5, x1: x + 5, y1: y + 5 });

  // Curves, clipped to the plot.
  // Deterministic, so the same figure is the same SVG on server and client.
  const clipId = `c${hash(JSON.stringify(spec))}`;
  parts.push(`<clipPath id="${clipId}"><rect x="${plot.left}" y="${plot.top}" width="${plot.right - plot.left}" height="${plot.bottom - plot.top}"/></clipPath>`);
  // Areas: under a curve down to the x-axis, or between two curves, from x = a to x = b —
  // what an integral or "the area between" asks about. Sampled finely, clipped to the plot.
  const fns = new Map(compiled(spec).map(({ fn, index }) => [index, fn]));
  const areas: string[] = [];
  for (const area of spec.areas ?? []) {
    const top = fns.get(area.fn);
    const bottom = area.other !== undefined ? fns.get(area.other) : () => 0;
    const [from, to] = [Math.max(Math.min(area.from, area.to), view.xmin), Math.min(Math.max(area.from, area.to), view.xmax)];
    if (!top || !bottom || !(to > from)) continue;
    const n = 240;
    const xs = Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
    const upper = xs.map((x) => [x, top(x)]).filter(([, y]) => Number.isFinite(y));
    const lower = xs.map((x) => [x, bottom(x)]).filter(([, y]) => Number.isFinite(y)).reverse();
    if (upper.length < 2 || lower.length < 2) continue;
    const d = "M" + [...upper, ...lower].map(([x, y]) => px(x, y).map(r2).join(" ")).join("L") + "Z";
    areas.push(`<path d="${d}" clip-path="url(#${clipId})" fill="${fillOf(area.fill, FILLS.blue)}" fill-opacity="0.85" stroke="none"/>`);
    // The bounds, thin and dashed, from the lower edge to the upper one.
    const edges = [from, to].map((x) => {
      const [, y1] = px(x, bottom(x));
      const [ex, y2] = px(x, top(x));
      return Number.isFinite(y1) && Number.isFinite(y2) ? `M${r2(ex)} ${r2(y1)}V${r2(y2)}` : "";
    });
    areas.push(`<path d="${edges.join("")}" clip-path="url(#${clipId})" stroke="${MUTED}" stroke-width="1" stroke-dasharray="4 3"/>`);
  }
  parts.splice(areaAt, 0, ...areas);

  const curveLabels: string[] = [];
  for (const { fn, index } of compiled(spec)) {
    const f = spec.functions![index];
    const segments = sampleCurve(fn, layout, f.domain);
    const d = segments.map((seg) => "M" + seg.map(([x, y]) => `${r2(x)} ${r2(y)}`).join("L")).join("");
    if (!d) continue;
    const { color, dash } = curveLook(index, f);
    parts.push(
      `<path d="${d}" clip-path="url(#${clipId})" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""} data-el="fn:${index}"/>`,
      // A finger-wide target along the curve, for tapping it in the editor.
      `<path d="${d}" clip-path="url(#${clipId})" fill="none" stroke="transparent" stroke-width="16" data-el="fn:${index}"/>`,
    );

    // The label goes where the curve is comfortably inside the window and
    // clear of the axes, near the right, on the outer side of the bend.
    if (f.label) {
      const pts = segments.flat();
      const ok = (i: number) => {
        const [x, y] = pts[i];
        return x > plot.left + 30 && x < plot.right - 30 && y > plot.top + 22 && y < plot.bottom - 22 && Math.abs(y - axisY) > 22 && Math.abs(x - axisX) > 30;
      };
      const candidates = pts.map((_, i) => i).filter(ok);
      const i = candidates[Math.floor(candidates.length * (0.8 - index * 0.17))] ?? candidates[candidates.length - 1];
      if (i !== undefined) {
        const [x, y] = pts[i];
        const [, ny] = pts[Math.min(pts.length - 1, i + 3)];
        const rising = ny < y; // screen y grows downward
        // Above-left of a rising curve and above-right of a falling one is the open side.
        const open: Spot[] = rising
          ? [{ dx: -8, dy: -10, anchor: "end" }, { dx: 8, dy: 16, anchor: "start" }, { dx: 8, dy: -10, anchor: "start" }, { dx: -8, dy: 18, anchor: "end" }]
          : [{ dx: 8, dy: -10, anchor: "start" }, { dx: -8, dy: 16, anchor: "end" }, { dx: -8, dy: -10, anchor: "end" }, { dx: 8, dy: 18, anchor: "start" }];
        curveLabels.push(placer.place(x, y, prettyLabel(f.label), { spots: open, fill: color, italic: true }));
      }
    }
  }

  // Broken lines through given points, after the curves in the same colours and dashes.
  const offset = spec.functions?.length ?? 0;
  for (const [si, seg] of (spec.segments ?? []).entries()) {
    if (seg.points.length < 2) continue;
    const index = offset + si;
    const at = seg.points.map(([x, y]) => px(x, y));
    const { color, dash } = curveLook(index, seg);
    parts.push(
      `<path d="M${at.map(([x, y]) => `${r2(x)} ${r2(y)}`).join("L")}" clip-path="url(#${clipId})" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""} data-el="seg:${si}"/>`,
      `<path d="M${at.map(([x, y]) => `${r2(x)} ${r2(y)}`).join("L")}" clip-path="url(#${clipId})" fill="none" stroke="transparent" stroke-width="16" data-el="seg:${si}"/>`,
    );
    // Corners are where a motion changes: a small dot each, kept clear of labels.
    for (const [x, y] of at) placer.block({ x0: x - 3, y0: y - 3, x1: x + 3, y1: y + 3 });
    if (seg.label) {
      // Beside the longest piece, on its upper side.
      let best = 0;
      for (let i = 1; i < at.length - 1; i++) if (Math.hypot(at[i + 1][0] - at[i][0], at[i + 1][1] - at[i][1]) > Math.hypot(at[best + 1][0] - at[best][0], at[best + 1][1] - at[best][1])) best = i;
      const mx = (at[best][0] + at[best + 1][0]) / 2;
      const my = (at[best][1] + at[best + 1][1]) / 2;
      curveLabels.push(placer.place(mx, my, prettyLabel(seg.label), { italic: true, fill: color, spots: [{ dx: 0, dy: -9, anchor: "middle" }, { dx: 0, dy: 18, anchor: "middle" }, { dx: 8, dy: -8, anchor: "start" }, { dx: -8, dy: -8, anchor: "end" }] }));
    }
  }

  // Points, over the curves.
  const pointMarks: string[] = [];
  for (const { p, at: [x, y] } of shownPoints) {
    // A point's own colour and marker, else a dark dot; a white rim keeps it clear of the curve under it.
    const ink = p.color ? LOOK_COLORS[p.color].ink : INK;
    const marker = p.marker ?? "circle";
    const i = (spec.points ?? []).indexOf(p);
    pointMarks.push(markerSvg(marker, x, y, 3.8, ink, marker === "cross" ? `data-el="pt:${i}"` : `stroke="#ffffff" stroke-width="1.2" data-el="pt:${i}"`));
  }
  for (const { p, at: [x, y] } of shownPoints) {
    if (p.label) pointMarks.push(placer.place(x, y, prettyLabel(p.label), { size: 12 }));
  }

  const body = parts.join("") + tickLabels.join("") + curveLabels.join("") + pointMarks.join("") + names.join("");

  return { svg: svgDocument(width, height, `<g font-family="${FONT}">${body}</g>`, spec.alt), width, height };
}

function hash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);

  return (h >>> 0).toString(36);
}
