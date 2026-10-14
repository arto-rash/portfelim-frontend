import type { CircuitFigure, CircuitPart, Rendered } from "./types";
import { FONT, INK, LabelPlacer, prettyLabel, r2, svgDocument, type Spot } from "./svg";

/**
 * A school circuit from what it is made of — parts in series with the
 * source, a group of parallel branches, voltmeters across named parts —
 * laid out the way textbooks draw it: one rectangular loop, the source at
 * the bottom, series parts along the top, the parallel branches stacked
 * between two rails, standard symbols (IEC, as Azerbaijani textbooks use).
 */

export const CIRCUIT_SIZE = { width: 480, height: 320 };

const SLOT = 2; // grid units a part takes along its wire

type Slot = { part: CircuitPart; x1: number; y1: number; x2: number; y2: number; outside: -1 | 1 };
type Layout = { slots: Slot[]; wires: [number, number, number, number][]; dots: [number, number][]; meters: { across: Slot; label?: string; off: number }[]; box: [number, number, number, number] };

export function circuitLayout(fig: CircuitFigure): Layout {
  const main = fig.main ?? [];
  const sourceAt = main.findIndex((p) => p.type === "battery");
  const source = sourceAt >= 0 ? main[sourceAt] : null;
  let rest = main.filter((_, i) => i !== sourceAt);
  let branches = (fig.branches ?? []).filter((b) => b.length);
  // One "branch" is just more of the series.
  if (branches.length === 1) {
    rest = [...rest, ...branches[0]];
    branches = [];
  }
  const meters = fig.meters ?? [];
  const metered = (b: CircuitPart[]) => b.some((p) => meters.some((m) => m.across && m.across === p.label));
  const rowGap = branches.some(metered) ? 2.6 : 1.8;

  const slots: Slot[] = [];
  const wires: Layout["wires"] = [];
  const dots: Layout["dots"] = [];

  // Along the top: the series parts, then the parallel block.
  rest.forEach((part, i) => slots.push({ part, x1: i * SLOT, y1: 0, x2: (i + 1) * SLOT, y2: 0, outside: -1 }));
  let x = rest.length * SLOT;
  if (branches.length) {
    const xa = x + 0.6;
    const widest = Math.max(...branches.map((b) => b.length)) * SLOT;
    const xb = xa + widest + 1;
    wires.push([x, 0, xa, 0]);
    branches.forEach((b, k) => {
      const y = k * rowGap;
      const start = xa + (xb - xa - b.length * SLOT) / 2;
      wires.push([xa, y, start, y], [start + b.length * SLOT, y, xb, y]);
      b.forEach((part, i) => slots.push({ part, x1: start + i * SLOT, y1: y, x2: start + (i + 1) * SLOT, y2: y, outside: -1 }));
    });
    const bottom = (branches.length - 1) * rowGap;
    wires.push([xa, 0, xa, bottom], [xb, 0, xb, bottom]);
    // Where a wire meets two others: the top of each rail, and every branch between the ends.
    dots.push([xa, 0], [xb, 0]);
    for (let k = 1; k < branches.length - 1; k++) dots.push([xa, k * rowGap], [xb, k * rowGap]);
    x = xb + 0.6;
    wires.push([xb, 0, x, 0]);
  }
  const width = Math.max(x, 2 * SLOT);
  if (x < width) wires.push([x, 0, width, 0]);
  const height = Math.max(2.6, branches.length ? (branches.length - 1) * rowGap + 1.8 : 0);

  // Down the right, along the bottom through the source, up the left.
  wires.push([width, 0, width, height]);
  if (source) {
    const s1 = width / 2 - SLOT / 2;
    slots.push({ part: source, x1: s1 + SLOT, y1: height, x2: s1, y2: height, outside: 1 });
    wires.push([width, height, s1 + SLOT, height], [s1, height, 0, height]);
  } else {
    wires.push([width, height, 0, height]);
  }
  wires.push([0, height, 0, 0]);

  const across = meters
    .map((m) => {
      const slot = m.across ? slots.find((s) => s.part.label === m.across && s.part.type !== "voltmeter") : slots.find((s) => s.part === source);
      return slot ? [{ across: slot, label: m.label, off: slot.outside * 1.1 }] : [];
    })
    .flat();

  const top = Math.min(0, ...across.map((m) => m.across.y1 + m.off)) - 0.6;
  const low = Math.max(height, ...across.map((m) => m.across.y1 + m.off)) + 0.6;

  return { slots, wires, dots, meters: across, box: [-0.6, top, width + 0.6, low] };
}

export function renderCircuit(fig: CircuitFigure, width = CIRCUIT_SIZE.width, height = CIRCUIT_SIZE.height, icon?: CircuitPart): Rendered {
  // One part's symbol alone (the editor's picker), drawn by the same code as the circuit.
  const { slots, wires, dots, meters, box } = icon
    ? { slots: [{ part: { ...icon, label: undefined }, x1: 0, y1: 0, x2: SLOT, y2: 0, outside: -1 as const }], wires: [], dots: [] as [number, number][], meters: [], box: [0, -0.55, SLOT, 0.55] as const }
    : circuitLayout(fig);
  const [bx0, by0, bx1, by1] = box;
  const scale = Math.min(width / (bx1 - bx0), height / (by1 - by0), 46);
  const ox = (width - (bx1 - bx0) * scale) / 2 - bx0 * scale;
  const oy = (height - (by1 - by0) * scale) / 2 - by0 * scale;
  const P = (x: number, y: number): [number, number] => [ox + x * scale, oy + y * scale];

  const lines: string[] = [];
  const shapes: string[] = [];
  const texts: string[] = [];
  const placer = new LabelPlacer({ x0: 2, y0: 2, x1: width - 2, y1: height - 2 });
  const line = (a: [number, number], b: [number, number]) => lines.push(`M${r2(a[0])} ${r2(a[1])}L${r2(b[0])} ${r2(b[1])}`);

  for (const [x1, y1, x2, y2] of wires) line(P(x1, y1), P(x2, y2));

  /** One part: its symbol in the middle of its slot, leads to both ends. */
  const part = (p: CircuitPart, a: [number, number], b: [number, number], outside: -1 | 1) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    // The normal pointing away from the loop's inside: up for the top, down for the bottom.
    const [px, py] = [Math.abs(uy) > 0.5 ? outside : 0, Math.abs(ux) > 0.5 ? outside : 0];
    const c: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const at = (t: number, s = 0): [number, number] => [c[0] + ux * t + px * s, c[1] + uy * t + py * s];
    const lead = (half: number) => {
      line(a, at(-half));
      line(at(half), b);
    };
    const S = Math.min(1, scale / 40);

    switch (p.type) {
      case "resistor":
      case "rheostat": {
        const h = 15 * S;
        lead(h);
        const corners = [at(-h, -5 * S), at(h, -5 * S), at(h, 5 * S), at(-h, 5 * S)];
        shapes.push(`<path d="M${corners.map(([x, y]) => `${r2(x)} ${r2(y)}`).join("L")}Z" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>`);
        if (p.type === "rheostat") {
          const [s0, s1] = [at(-h - 4 * S, 10 * S), at(h + 2 * S, -12 * S)];
          shapes.push(`<path d="M${r2(s0[0])} ${r2(s0[1])}L${r2(s1[0])} ${r2(s1[1])}" stroke="${INK}" stroke-width="1.4"/>`, arrowHead(s0, s1));
        }
        break;
      }
      case "lamp": {
        const r = 10 * S;
        lead(r);
        const k = r * 0.7;
        shapes.push(
          `<circle cx="${r2(c[0])}" cy="${r2(c[1])}" r="${r2(r)}" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>`,
          `<path d="M${r2(c[0] - k)} ${r2(c[1] - k)}L${r2(c[0] + k)} ${r2(c[1] + k)}M${r2(c[0] - k)} ${r2(c[1] + k)}L${r2(c[0] + k)} ${r2(c[1] - k)}" stroke="${INK}" stroke-width="1.4"/>`,
        );
        break;
      }
      case "ammeter":
      case "voltmeter": {
        const r = 11 * S;
        lead(r);
        shapes.push(
          `<circle cx="${r2(c[0])}" cy="${r2(c[1])}" r="${r2(r)}" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>`,
          `<text x="${r2(c[0])}" y="${r2(c[1] + 4.5 * S)}" font-size="${r2(13 * S)}" font-weight="bold" text-anchor="middle" fill="${INK}">${p.type === "ammeter" ? "A" : "V"}</text>`,
        );
        break;
      }
      case "battery":
      case "capacitor": {
        const g = 3.5 * S;
        lead(g);
        const plate = (t: number, half: number, w: number) => {
          const [p0, p1] = [at(t, -half), at(t, half)];
          shapes.push(`<path d="M${r2(p0[0])} ${r2(p0[1])}L${r2(p1[0])} ${r2(p1[1])}" stroke="${INK}" stroke-width="${w}"/>`);
        };
        // A cell: the long thin plate is +, the short thick one −.
        if (p.type === "battery") {
          plate(-g, 13 * S, 1.6);
          plate(g, 7 * S, 3.6);
        } else {
          plate(-g, 11 * S, 2);
          plate(g, 11 * S, 2);
        }
        break;
      }
      case "switch": {
        const h = 13 * S;
        lead(h);
        const [s0, s1] = [at(-h), at(h)];
        const tip = p.open ? at(h - 2 * S, 10 * S) : s1;
        shapes.push(
          `<path d="M${r2(s0[0])} ${r2(s0[1])}L${r2(tip[0])} ${r2(tip[1])}" stroke="${INK}" stroke-width="1.6"/>`,
          `<circle cx="${r2(s0[0])}" cy="${r2(s0[1])}" r="2.4" fill="${INK}"/><circle cx="${r2(s1[0])}" cy="${r2(s1[1])}" r="2.4" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/>`,
        );
        break;
      }
      default:
        line(a, b);
    }
    for (const [x, y] of [at(-16 * S, -12 * S), at(16 * S, 12 * S)]) placer.block({ x0: Math.min(x, c[0]), y0: Math.min(y, c[1]), x1: Math.max(x, c[0]), y1: Math.max(y, c[1]) });
    if (p.label) {
      // Outside the loop, beside the symbol.
      const spots: Spot[] = [
        { dx: px * 22 * S, dy: py * 22 * S + 5, anchor: px > 0 ? "start" : px < 0 ? "end" : "middle" },
        { dx: -px * 22 * S, dy: -py * 22 * S + 5, anchor: px > 0 ? "end" : px < 0 ? "start" : "middle" },
        { dx: 18 * S, dy: -12 * S, anchor: "start" },
      ];
      texts.push(placer.place(c[0], c[1], prettyLabel(p.label), { italic: true, size: 14, spots }));
    }
  };

  for (const s of slots) part(s.part, P(s.x1, s.y1), P(s.x2, s.y2), s.outside);

  // A finger-sized target on each part, for tapping it in the editor: "main:2", "b1:0".
  const where = new Map<CircuitPart, string>();
  (fig.main ?? []).forEach((pt, i) => where.set(pt, `part:main:${i}`));
  (fig.branches ?? []).forEach((b, k) => b.forEach((pt, i) => where.set(pt, `part:b${k}:${i}`)));
  const targets: string[] = [];
  if (!icon) {
    for (const s of slots) {
      const id = where.get(s.part);
      if (!id) continue;
      const [cx, cy] = P((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2);
      targets.push(`<rect x="${r2(cx - 20)}" y="${r2(cy - 20)}" width="40" height="40" fill="transparent" data-el="${id}"/>`);
    }
  }

  // Voltmeters across their parts: a bracket on the outside with the meter in its middle.
  for (const m of meters) {
    const { x1, y1, x2 } = m.across;
    const [lo, hi] = [Math.min(x1, x2) + 0.25, Math.max(x1, x2) - 0.25];
    const y = y1 + m.off;
    line(P(lo, y1), P(lo, y));
    line(P(hi, y1), P(hi, y));
    dots.push([lo, y1], [hi, y1]);
    part({ type: "voltmeter", label: m.label }, P(lo, y), P(hi, y), m.off < 0 ? -1 : 1);
  }

  for (const [x, y] of dots) {
    const [cx, cy] = P(x, y);
    shapes.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="3" fill="${INK}"/>`);
  }

  const body = `<path d="${lines.join("")}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="square"/>` + shapes.join("") + texts.join("") + targets.join("");

  return { svg: svgDocument(width, height, `<g font-family="${FONT}">${body}</g>`, fig.alt), width, height };
}

function arrowHead(from: [number, number], to: [number, number]): string {
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const [ux, uy] = [(to[0] - from[0]) / l, (to[1] - from[1]) / l];
  const s = 7;
  return `<path d="M${r2(to[0])} ${r2(to[1])}L${r2(to[0] - ux * s - uy * s * 0.45)} ${r2(to[1] - uy * s + ux * s * 0.45)}L${r2(to[0] - ux * s + uy * s * 0.45)} ${r2(to[1] - uy * s - ux * s * 0.45)}Z" fill="${INK}"/>`;
}
