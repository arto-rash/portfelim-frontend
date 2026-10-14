"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, EyeOff, Maximize2, Redo2, Ruler, Trash2, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { controlCompactClasses } from "@/components/ui/Field";
import { lookOf } from "@/lib/figures/look";
import { FillPicker } from "./FillPicker";
import { Sheet } from "./kit/Sheet";
import { LookPicker } from "./kit/LookPicker";
import { IconSegment } from "./kit/IconSegment";
import { IconToggle } from "./kit/IconToggle";
import { tile } from "./kit/controls";
import { PlaneIcon, ToolIcon } from "./kit/icons";
import { historyKey, useFigureHistoryControls } from "./kit/history";
import { useI18n, type MessageKey } from "@/lib/i18n";
import {
  CONSTRUCTION_SIZE,
  bodyShape,
  constructionLayout,
  defaultLabel,
  evaluate,
  isPointType,
  cevianObjects,
  measure,
  measureText,
  nextId,
  nextPointId,
  paramOn,
  renderConstruction,
  visiblePart,
  type Value,
} from "@/lib/figures/construction";
import { dragTo, grabAt, objectsInBox, pointsOf, segDist, snapTip, type Box, type Grab } from "@/lib/figures/constructionGrab";
import { DEFAULT_SHAPE_DIMS } from "@/lib/figures/shape";
import { PLACEABLE, shapeObjects } from "@/lib/figures/shapeToConstruction";
import type { ConstructionFigure, ConstructionObject, ConstructionType, GraphView, PlaneShape } from "@/lib/figures/types";
import { NumberField } from "./NumberField";

/**
 * Building an olympiad figure the way it is described: "take the midpoint
 * of BC, drop the perpendicular from A, draw the circumcircle…". A tool asks
 * for its picks one by one; a click on empty paper makes a new point, a click
 * on a line or circle a point that slides along it. With the pointer tool,
 * anything can be grabbed and dragged (lib/figures/constructionGrab): a
 * point, a force by its tip, a body along its slope, a whole triangle by a
 * side; empty paper pans, the wheel or a pinch zooms.
 *
 * The view stays put while the teacher works (a new point lands under the
 * cursor); students and paper get the figure fitted to what is drawn.
 */

/** A drag in progress: something grabbed, or the paper itself. */
type Session =
  | { kind: "grab"; grab: Grab; from: { x: number; y: number }; start: ConstructionObject[]; values: Map<string, Value> }
  | { kind: "pan"; x: number; y: number; view: GraphView; scale: number }
  | { kind: "pinch"; d: number; mid: [number, number]; view: GraphView }
  // A selection box drawn with the mouse; `add` is what was chosen before it (with Shift).
  | { kind: "box"; x: number; y: number; add: string[] };

type Pick = "pt" | "ln" | "ci" | "path" | "seg";
import type { Cevian } from "@/lib/figures/construction";
type Tool = { type: ConstructionType | "move" | "point" | "shape" | "cevian"; picks: Pick[]; shape?: PlaneShape; cevian?: Cevian };

const TOOLS: Record<string, Tool> = {
  move: { type: "move", picks: [] },
  point: { type: "point", picks: [] },
  midpoint: { type: "midpoint", picks: ["pt", "pt"] },
  intersection: { type: "intersection", picks: ["path", "path"] },
  foot: { type: "foot", picks: ["pt", "ln"] },
  reflection: { type: "reflection", picks: ["pt", "ln"] },
  segment: { type: "segment", picks: ["pt", "pt"] },
  line: { type: "line", picks: ["pt", "pt"] },
  ray: { type: "ray", picks: ["pt", "pt"] },
  perpendicular: { type: "perpendicular", picks: ["pt", "ln"] },
  parallel: { type: "parallel", picks: ["pt", "ln"] },
  bisector: { type: "bisector", picks: ["pt", "pt", "pt"] },
  perp_bisector: { type: "perp_bisector", picks: ["pt", "pt"] },
  tangent: { type: "tangent", picks: ["pt", "ci"] },
  // A circle as one draws it: the centre, then out to the radius (shown as it grows).
  circle: { type: "circle_r", picks: ["pt"] },
  circle_pt: { type: "circle", picks: ["pt", "pt"] },
  circumcircle: { type: "circumcircle", picks: ["pt", "pt", "pt"] },
  incircle: { type: "incircle", picks: ["pt", "pt", "pt"] },
  polygon: { type: "polygon", picks: [] },
  centroid: { type: "centroid", picks: ["pt", "pt", "pt"] },
  orthocenter: { type: "orthocenter", picks: ["pt", "pt", "pt"] },
  incenter: { type: "incenter", picks: ["pt", "pt", "pt"] },
  circumcenter: { type: "circumcenter", picks: ["pt", "pt", "pt"] },
  ticks: { type: "ticks", picks: ["seg"] },
  angle_mark: { type: "angle_mark", picks: ["pt", "pt", "pt"] },
  right_mark: { type: "right_mark", picks: ["pt", "pt", "pt"] },
  vector: { type: "vector", picks: ["pt"] },
  body: { type: "body", picks: [] },
  ball: { type: "ball", picks: [] },
  incline: { type: "incline", picks: ["pt", "pt"] },
  ground: { type: "ground", picks: ["ln"] },
  lens: { type: "lens", picks: ["pt"] },
  mirror: { type: "mirror", picks: ["pt", "pt"] },
  // Ready figures, placed with the sizes set for them.
  ...Object.fromEntries(PLACEABLE.map(({ shape }) => [`shape_${shape}`, { type: "shape", picks: [], shape } as Tool])),
  // A triangle's bisector, median, altitude as segments from a vertex to the opposite side.
  bisector_seg: { type: "cevian", picks: ["pt", "seg"], cevian: "bisector" },
  median_seg: { type: "cevian", picks: ["pt", "seg"], cevian: "median" },
  altitude_seg: { type: "cevian", picks: ["pt", "seg"], cevian: "altitude" },
};

const GROUPS: [string, string[]][] = [
  ["shapes", PLACEABLE.map(({ shape }) => `shape_${shape}`)],
  ["point", ["point", "midpoint", "intersection", "foot", "reflection"]],
  ["line", ["segment", "line", "ray", "perpendicular", "parallel", "bisector", "perp_bisector", "tangent", "polygon"]],
  ["circle", ["circle", "circle_pt", "circumcircle", "incircle"]],
  ["triangle", ["bisector_seg", "median_seg", "altitude_seg", "centroid", "orthocenter", "incenter", "circumcenter"]],
  ["mark", ["ticks", "angle_mark", "right_mark"]],
];
/** Physics objects: shown when the drawing is a physics one (the physics editor sends it here for free editing). */
const PHYSICS_GROUP: [string, string[]] = ["physics", ["vector", "body", "ball", "incline", "ground", "lens", "mirror"]];
const PHYSICS_TYPES = new Set(PHYSICS_GROUP[1].concat(["focus"]));

/** Objects that measure something (a length, a radius, an angle) the teacher may show on the figure. */
const MEASURABLE = new Set(["segment", "circle", "circle_r", "circumcircle", "incircle", "angle_mark", "vector"]);

/** A radius as one would say it: whole halves when it is not small, tenths when it is. */
const snapRadius = (r: number) => (r >= 2 ? Math.max(0.5, Math.round(r * 2) / 2) : Math.max(0.1, Math.round(r * 10) / 10));

/** Objects with a number of their own, edited in the list: an angle, a focal length, a size, a radius. */
const VALUED: Partial<Record<ConstructionType, { step: number; unit: string }>> = {
  incline: { step: 1, unit: "°" },
  lens: { step: 0.5, unit: "f" },
  body: { step: 0.1, unit: "" },
  ball: { step: 0.05, unit: "" },
  circle_r: { step: 0.5, unit: "r" },
};

const COUNTED = new Set(["ticks", "angle_mark"]);

/** Objects with an inside a teacher may colour, or leave see-through. */
const FILLABLE = new Set(["polygon", "circle", "circle_r", "circumcircle", "incircle", "body", "ball", "incline"]);

export const CONSTRUCTION_STARTER: ConstructionFigure = {
  v: 1,
  kind: "construction",
  objects: [
    { id: "A", type: "point", x: 1, y: 4 },
    { id: "B", type: "point", x: -1, y: 0 },
    { id: "C", type: "point", x: 5, y: 0 },
    { id: "AB", type: "segment", refs: ["A", "B"] },
    { id: "BC", type: "segment", refs: ["B", "C"] },
    { id: "CA", type: "segment", refs: ["C", "A"] },
  ],
};

/** An object and everything built on it, in turn. */
function withDependents(objects: ConstructionObject[], id: string): Set<string> {
  const gone = new Set([id]);
  for (const o of objects) if (o.refs?.some((r) => gone.has(r))) gone.add(o.id);
  return gone;
}

const r1 = (n: number) => Math.round(n * 100) / 100;

export function ConstructionEditor({ figure, onChange }: { figure: ConstructionFigure; onChange: (next: ConstructionFigure) => void }) {
  // A physics drawing (bodies, forces, lenses) gets the physics tools too.
  const physics = figure.objects.some((o) => PHYSICS_TYPES.has(o.type));
  const groups = physics ? [...GROUPS, PHYSICS_GROUP] : GROUPS;
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  // Undo and redo live in the figure slot (every editor has them); shown here by the drawing.
  const history = useFigureHistoryControls();
  const [group, setGroup] = useState<string | null>(null);
  const [tool, setTool] = useState("move");
  const [picks, setPicks] = useState<{ id: string; at: [number, number] }[]>([]);
  const session = useRef<Session | null>(null);
  const [dragging, setDragging] = useState(false);
  /** Fingers or the mouse on the paper, for pinching. */
  const pointers = useRef(new Map<number, [number, number]>());
  /** What the pointer tool would take hold of here, for the cursor and a glow. */
  const [over, setOver] = useState<Grab | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  /** Several objects chosen together (a box drawn with the mouse, or Shift-clicks): moved, styled and deleted as one. */
  const [many, setMany] = useState<string[]>([]);
  const [boxRect, setBoxRect] = useState<Box | null>(null);
  const [groupSheet, setGroupSheet] = useState(false);
  /** The space bar held: a mouse drag then moves the paper. */
  const space = useRef(false);
  /** A mouse (not a finger) on the paper: empty paper then draws a selection box, and the hint says so. */
  const [mouse, setMouse] = useState(false);
  /** A force's length and direction while its tip is dragged. */
  const [tipInfo, setTipInfo] = useState<{ x: number; y: number; text: string } | null>(null);
  /** Once the teacher zooms, new objects no longer widen the view behind their back. */
  const zoomed = useRef(false);
  /** The plain wheel zooms only after a click on the paper, so scrolling the page past it still scrolls. */
  const engaged = useRef(false);
  const [listOpen, setListOpen] = useState(false);
  /** The object whose settings are open: tapped on the drawing or in the list. */
  const [sheetFor, setSheetFor] = useState<string | null>(null);
  const moved = useRef(false);
  /** The cursor over the paper, for the live preview of what the tool is making. */
  const [hover, setHover] = useState<[number, number] | null>(null);
  /** Sizes for the ready figures, as the teacher set them. */
  const [shapeDims, setShapeDims] = useState<Record<string, Record<string, number>>>(() =>
    Object.fromEntries(PLACEABLE.map(({ shape }) => [shape, { ...(DEFAULT_SHAPE_DIMS[shape] as Record<string, number>) }])),
  );
  const { width, height } = CONSTRUCTION_SIZE;

  // The paper stays where it is while editing; "fit" re-centres it.
  const [view, setView] = useState<GraphView>(() => constructionLayout(figure).view);
  const shown: ConstructionFigure = useMemo(() => ({ ...figure, view }), [figure, view]);
  const layout = useMemo(() => constructionLayout(shown), [shown]);
  const rendered = useMemo(() => renderConstruction(shown), [shown]);
  const objects = figure.objects;
  const byId = useMemo(() => new Map(objects.map((o) => [o.id, o])), [objects]);

  function commit(next: ConstructionObject[], remember = true) {
    if (remember) {
      // Something new that reaches past the paper (a big circle) widens the view; nothing else moves it.
      const fit = constructionLayout({ ...figure, objects: next, view: undefined }).view;
      if (!zoomed.current && fit.xmin < view.xmin || fit.xmax > view.xmax || fit.ymin < view.ymin || fit.ymax > view.ymax) {
        setView({ xmin: Math.min(fit.xmin, view.xmin), xmax: Math.max(fit.xmax, view.xmax), ymin: Math.min(fit.ymin, view.ymin), ymax: Math.max(fit.ymax, view.ymax) });
      }
    }
    onChange({ ...figure, objects: next });
  }

  // Half-made objects point at what was picked, which an undo may take away.
  function undo() {
    history?.undo();
    setPicks([]);
  }
  function redo() {
    history?.redo();
    setPicks([]);
  }

  function choose(name: string) {
    setTool(name);
    setPicks([]);
    setMany([]);
  }

  function toPx(e: { clientX: number; clientY: number }): [number, number] {
    const rect = box.current!.getBoundingClientRect();
    return [((e.clientX - rect.left) * width) / rect.width, ((e.clientY - rect.top) * height) / rect.height];
  }

  /** The view scaled by `factor` about a spot on the paper, which stays under the cursor. */
  function zoomed_(base: GraphView, at: { x: number; y: number }, factor: number): GraphView {
    const span = (base.xmax - base.xmin) / factor;
    if (span < 0.5 || span > 2000) return base;
    zoomed.current = true;
    return {
      xmin: at.x - (at.x - base.xmin) / factor,
      xmax: at.x + (base.xmax - at.x) / factor,
      ymin: at.y - (at.y - base.ymin) / factor,
      ymax: at.y + (base.ymax - at.y) / factor,
    };
  }
  const layoutRef = useRef(layout);
  useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);
  const zoomBy = (factor: number, x = width / 2, y = height / 2) => {
    const l = layoutRef.current;
    setView(zoomed_(l.view, l.unpx(x, y), factor));
  };

  // The wheel (and a trackpad pinch, which arrives as a wheel with ctrl) zooms about the cursor.
  // Not passive, so the page does not scroll as well.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !engaged.current) return;
      e.preventDefault();
      const [x, y] = toPx(e);
      const l = layoutRef.current;
      setView(zoomed_(l.view, l.unpx(x, y), Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** What is under the cursor, nearest first; points win over lines, lines over circles. */
  function hit(x: number, y: number, want: Pick): string | null {
    let best: { id: string; d: number } | null = null;
    const consider = (id: string, d: number, limit: number) => {
      if (d < limit && (!best || d < best.d)) best = { id, d };
    };
    for (const o of objects) {
      const v = layout.values.get(o.id);
      if (!v) continue;
      if (v.kind === "pt" && want === "pt") {
        const [px, py] = layout.px(v);
        consider(o.id, Math.hypot(px - x, py - y), 14);
      } else if (v.kind === "ln" && (want === "ln" || want === "path" || (want === "seg" && v.extent === "segment"))) {
        const part = visiblePart(v, layout.px, width, height);
        if (part) consider(o.id, segDist(x, y, part), 9);
      } else if (v.kind === "ci" && (want === "ci" || want === "path")) {
        const [cx, cy] = layout.px(v.c);
        consider(o.id, Math.abs(Math.hypot(x - cx, y - cy) - v.r * layout.scale), 9);
      }
    }
    return (best as { id: string } | null)?.id ?? null;
  }

  /** A point made by clicking: on a line or circle it slides along it, elsewhere it is free. */
  function newPoint(x: number, y: number, list: ConstructionObject[]): ConstructionObject {
    const id = nextPointId(list);
    const on = hit(x, y, "path");
    const v = on ? layout.values.get(on) : null;
    if (on && v) return { id, type: "glider", refs: [on], value: r1(paramOn(v, layout.unpx(x, y))) };
    const p = layout.unpx(x, y);
    return { id, type: "point", x: r1(p.x), y: r1(p.y) };
  }

  function onPointerDown(e: React.PointerEvent) {
    const [x, y] = toPx(e);
    const spec = TOOLS[tool];
    engaged.current = true;
    box.current?.focus({ preventScroll: true });
    pointers.current.set(e.pointerId, [x, y]);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    // A second finger: the two pinch and pan the paper, whatever the tool.
    if (pointers.current.size === 2) {
      const [[ax, ay], [bx, by]] = [...pointers.current.values()];
      session.current = { kind: "pinch", d: Math.hypot(bx - ax, by - ay) || 1, mid: [(ax + bx) / 2, (ay + by) / 2], view: layout.view };
      setTipInfo(null);
      return;
    }

    if (spec.type === "move") {
      const grab = grabAt(objects, layout, x, y, width, height);
      moved.current = false;
      const byMouse = e.pointerType !== "touch";
      if (byMouse !== mouse) setMouse(byMouse);
      const pan = () => {
        session.current = { kind: "pan", x, y, view: layout.view, scale: layout.scale };
        setDragging(true);
      };
      // With a mouse the paper moves by the middle button, or with the space bar held.
      if (byMouse && (e.button === 1 || space.current)) return pan();
      const chosen = many.length ? many : selected ? [selected] : [];
      // Shift (or ⌘/Ctrl): a click adds or takes away one object, a box adds what it touches.
      if (byMouse && (e.shiftKey || e.metaKey || e.ctrlKey)) {
        moved.current = true; // no settings sheet for this click
        if (grab) {
          setMany(chosen.includes(grab.id) ? chosen.filter((i) => i !== grab.id) : [...chosen, grab.id]);
          setSelected(null);
        } else session.current = { kind: "box", x, y, add: chosen };
        return;
      }
      // Pressing on one of several chosen: they all move together.
      if (grab && many.length > 1 && many.includes(grab.id)) {
        const points = pointsOf(objects, many);
        if (points.length) {
          session.current = { kind: "grab", grab: { kind: "move", id: grab.id, points }, from: layout.unpx(x, y), start: objects, values: layout.values };
          setDragging(true);
        }
        return;
      }
      setMany([]);
      setSelected(grab?.id ?? null);
      if (!grab) {
        // Empty paper: a mouse draws a selection box, a finger moves the paper.
        if (byMouse) session.current = { kind: "box", x, y, add: [] };
        else pan();
      } else if (grab.kind !== "fixed") {
          session.current = { kind: "grab", grab, from: layout.unpx(x, y), start: objects, values: layout.values };
        setDragging(true);
      }
      return;
    }

    if (spec.type === "point") {
      commit([...objects, newPoint(x, y, objects)]);
      return;
    }

    // A ready figure, centred where the click lands, with the sizes set for it.
    if (spec.type === "shape" && spec.shape) {
      const at = layout.unpx(x, y);
      const placed = shapeObjects({ v: 1, kind: "shape", shape: spec.shape, dims: shapeDims[spec.shape] }, at.x, at.y, objects);
      if (placed.length) commit([...objects, ...placed]);
      return;
    }

    // A circle: its centre picked (or made), then the radius wherever the second click lands —
    // or exactly through a point clicked there.
    if (spec.type === "circle_r" && picks.length === 1) {
      const centre = layout.values.get(picks[0].id);
      if (centre?.kind === "pt") {
        const through = hit(x, y, "pt");
        const tv = through ? layout.values.get(through) : null;
        const p = tv?.kind === "pt" ? tv : layout.unpx(x, y);
        const r = tv?.kind === "pt" ? Math.round(Math.hypot(p.x - centre.x, p.y - centre.y) * 1000) / 1000 : snapRadius(Math.hypot(p.x - centre.x, p.y - centre.y));
        if (r > 0) commit([...objects, { id: nextId(objects, "c"), type: "circle_r", refs: [picks[0].id], value: r }]);
      }
      setPicks([]);
      return;
    }

    // A body or a ball: on a point, resting on a line or slope (at a hidden sliding point), or on empty paper.
    if (spec.type === "body" || spec.type === "ball") {
      const at = hit(x, y, "pt");
      const on = at ? null : hit(x, y, "ln");
      const anchor: ConstructionObject | null = at ? null : { ...newPoint(x, y, objects), style: { hidden: true } };
      const base = anchor ? [...objects, anchor] : objects;
      const refs = [at ?? anchor!.id, ...(on && anchor?.type === "glider" ? [on] : [])];
      commit([...base, { id: nextId(base, spec.type === "body" ? "box" : "ball"), type: spec.type, refs, value: spec.type === "body" ? 1 : 0.35, label: "m" }]);
      return;
    }

    // A vector: its start picked (or made), then its tip wherever the second click lands.
    if (spec.type === "vector" && picks.length === 1) {
      const from = layout.values.get(picks[0].id);
      if (from?.kind === "pt") {
        const tip = layout.unpx(x, y);
        commit([...objects, { id: nextId(objects, "v"), type: "vector", refs: [picks[0].id], x: r1(tip.x - from.x), y: r1(tip.y - from.y), label: "F" }]);
      }
      setPicks([]);
      return;
    }

    let list = objects;
    const want: Pick = spec.type === "polygon" ? "pt" : spec.picks[picks.length];
    let id = hit(x, y, want);

    if (spec.type === "polygon" && id && picks.length >= 3 && id === picks[0].id) {
      commit([...objects, { id: nextId(objects, "poly"), type: "polygon", refs: picks.map((p) => p.id) }]);
      setPicks([]);
      return;
    }
    if (!id && want === "pt") {
      const p = newPoint(x, y, list);
      list = [...list, p];
      id = p.id;
    }
    if (!id || picks.some((p) => p.id === id)) return;

    const chosen = [...picks, { id, at: [x, y] as [number, number] }];
    if (spec.type === "polygon" || spec.type === "vector" || spec.type === "circle_r" || chosen.length < spec.picks.length) {
      if (list !== objects) commit(list);
      setPicks(chosen);
      return;
    }

    if (spec.type === "cevian" && spec.cevian) {
      commit([...list, ...cevianObjects(spec.cevian, chosen[0].id, chosen[1].id, list)]);
      setPicks([]);
      return;
    }

    commit([...list, ...build(spec.type as ConstructionType, chosen, list)]);
    setPicks([]);
  }

  /** The new object(s) from the picks; of two possible points, the one nearer the click. */
  function build(type: ConstructionType, chosen: { id: string; at: [number, number] }[], list: ConstructionObject[]): ConstructionObject[] {
    const refs = chosen.map((c) => c.id);
    const nearer = (make: (value: number) => ConstructionObject[], probe: string) => {
      const [x, y] = chosen[chosen.length - 1].at;
      const options = [0, 1].map((value) => {
        const objs = make(value);
        const v = evaluate([...list, ...objs]).get(objs.find((o) => o.id === probe)!.id);
        const d = v?.kind === "pt" ? Math.hypot(layout.px(v)[0] - x, layout.px(v)[1] - y) : v ? 0 : Infinity;
        return { objs, d };
      });
      return options[0].d <= options[1].d ? options[0].objs : options[1].objs;
    };

    switch (type) {
      case "intersection": {
        const id = nextPointId(list);
        return nearer((value) => [{ id, type, refs, value }], id);
      }
      case "tangent": {
        // The touch point too: olympiad problems name it.
        const tp = nextPointId(list);
        const line = nextId([...list, { id: tp, type: "point" }], "t");
        return nearer((value) => [{ id: tp, type: "tangent_point", refs, value }, { id: line, type: "tangent", refs, value }], tp);
      }
      case "segment":
      case "line":
      case "ray": {
        const wish = refs.join("");
        return [{ id: nextId(list, type === "segment" ? "s" : type === "ray" ? "r" : "l", wish), type, refs }];
      }
      case "midpoint":
      case "foot":
      case "reflection":
      case "centroid":
      case "orthocenter":
      case "incenter":
      case "circumcenter":
        return [{ id: nextPointId(list), type, refs }];
      case "incline":
        return [{ id: nextId(list, "inc"), type, refs, value: 30, label: "30°" }];
      case "ground":
      case "mirror":
        return [{ id: nextId(list, type === "ground" ? "gr" : "mir"), type, refs }];
      case "lens": {
        // With both focal points, named F.
        const id = nextId(list, "lens");
        const f1 = nextId([...list, { id, type }], "fo");
        const f2 = nextId([...list, { id, type }, { id: f1, type: "focus" }], "fo");
        return [
          { id, type, refs, value: 2 },
          { id: f1, type: "focus", refs: [id], value: 0 },
          { id: f2, type: "focus", refs: [id], value: 1 },
        ];
      }
      case "ticks":
      case "angle_mark":
      case "right_mark":
        return [{ id: nextId(list, "m"), type, refs, ...(COUNTED.has(type) ? { value: 1 } : {}) }];
      default:
        return [{ id: nextId(list, type === "circle" || type === "circumcircle" || type === "incircle" ? "c" : "l"), type, refs }];
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const [x, y] = toPx(e);
    if (pointers.current.has(e.pointerId)) {
      const was = pointers.current.get(e.pointerId)!;
      if (Math.hypot(x - was[0], y - was[1]) > 3) moved.current = true;
      pointers.current.set(e.pointerId, [x, y]);
    }
    const now = session.current;

    if (now?.kind === "pinch" && pointers.current.size === 2) {
      const [[ax, ay], [bx, by]] = [...pointers.current.values()];
      const d = Math.hypot(bx - ax, by - ay) || 1;
      const mid: [number, number] = [(ax + bx) / 2, (ay + by) / 2];
      // Zoom about where the pinch began, then follow the fingers' middle.
      const base = constructionLayout({ ...figure, view: now.view });
      const z = zoomed_(base.view, base.unpx(...now.mid), d / now.d);
      const k = width / (z.xmax - z.xmin);
      const [sx, sy] = [(mid[0] - now.mid[0]) / k, (mid[1] - now.mid[1]) / k];
      setView({ xmin: z.xmin - sx, xmax: z.xmax - sx, ymin: z.ymin + sy, ymax: z.ymax + sy });
      return;
    }
    if (now?.kind === "box") {
      setBoxRect([now.x, now.y, x, y]);
      return;
    }
    if (now?.kind === "pan") {
      const [sx, sy] = [(x - now.x) / now.scale, (y - now.y) / now.scale];
      setView({ xmin: now.view.xmin - sx, xmax: now.view.xmax - sx, ymin: now.view.ymin + sy, ymax: now.view.ymax + sy });
      return;
    }
    if (now?.kind === "grab") {
      const to = layout.unpx(x, y);
      commit(dragTo(now.start, now.grab, now.from, to, now.values), false);
      if (now.grab.kind === "tip") {
        const v = now.values.get(now.grab.id);
        if (v?.kind === "ln") {
          const tip = snapTip(v.a, { x: v.b.x + to.x - now.from.x, y: v.b.y + to.y - now.from.y });
          setTipInfo({ x, y, text: `${String(tip.length).replace(".", ",")} · ${tip.degrees}°` });
        }
      }
      return;
    }

    if ((e.pointerType !== "touch") !== mouse) setMouse(e.pointerType !== "touch");
    if (tool === "move") setOver(grabAt(objects, layout, x, y, width, height));
    else setHover([x, y]);
  }

  function onPointerUp(e: React.PointerEvent) {
    const now = session.current;
    if (now?.kind === "box") {
      // What the box took, with what was chosen before; one object is simply the selected one.
      const [x, y] = toPx(e);
      const taken = moved.current || now.add.length ? [...new Set([...now.add, ...(moved.current ? objectsInBox(objects, layout, [now.x, now.y, x, y], width, height) : [])])] : [];
      setMany(taken.length > 1 ? taken : []);
      setSelected(taken.length === 1 ? taken[0] : null);
      setBoxRect(null);
    } else if (spec.type === "move" && now?.kind !== "pinch" && !moved.current) {
      // A still tap on an object (with the pointer tool) opens its settings; on one of several, theirs.
      if (many.length > 1) setGroupSheet(true);
      else setSheetFor(selected);
    }
    pointers.current.delete(e.pointerId);
    session.current = null;
    setDragging(false);
    setTipInfo(null);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === " ") {
      e.preventDefault(); // not a page scroll
      space.current = true;
    } else if ((e.key === "Delete" || e.key === "Backspace") && many.length) {
      e.preventDefault();
      removeAll(many);
    } else if ((e.key === "Delete" || e.key === "Backspace") && selected && byId.has(selected)) {
      e.preventDefault();
      remove(selected);
      setSelected(null);
    } else if (e.key === "Escape") {
      setPicks([]);
      setSelected(null);
      setMany([]);
    } else if (e.key.toLowerCase() === "a" && (e.metaKey || e.ctrlKey) && tool === "move") {
      e.preventDefault();
      setMany(objects.filter((o) => !o.style?.hidden).map((o) => o.id));
      setSelected(null);
    } else {
      historyKey(e, { undo, redo });
    }
  }

  const edit = (id: string, patch: Partial<ConstructionObject>) => commit(objects.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const style = (o: ConstructionObject, key: "dashed" | "hidden" | "arrow" | "measure" | "bold") => {
    const s = { ...o.style, [key]: !o.style?.[key] };
    if (!s[key]) delete s[key];
    edit(o.id, { style: Object.keys(s).length ? s : undefined });
  };
  const remove = (id: string) => {
    const gone = withDependents(objects, id);
    commit(objects.filter((o) => !gone.has(o.id)));
  };
  const removeAll = (ids: string[]) => {
    const gone = new Set(ids.flatMap((id) => [...withDependents(objects, id)]));
    commit(objects.filter((o) => !gone.has(o.id)));
    setMany([]);
    setGroupSheet(false);
  };
  /** The same change of look on every chosen object. */
  const restyleAll = (ids: string[], change: (st: NonNullable<ConstructionObject["style"]>) => NonNullable<ConstructionObject["style"]>) => {
    const chosen = new Set(ids);
    commit(
      objects.map((o) => {
        if (!chosen.has(o.id)) return o;
        const st = Object.fromEntries(Object.entries(change({ ...o.style })).filter(([, v]) => v !== undefined && v !== false));
        return { ...o, style: Object.keys(st).length ? st : undefined };
      }),
    );
  };

  const spec = TOOLS[tool];
  const want: Pick | null = spec.type === "polygon" ? "pt" : (spec.picks[picks.length] ?? null);
  const hint =
    spec.type === "move" && many.length > 1
      ? t("fig_c_hint_many").replace("{n}", String(many.length))
      : spec.type === "move"
      ? t(over?.kind === "fixed" ? "fig_c_hint_fixed" : over?.kind === "tip" ? "fig_c_hint_tip" : mouse ? "fig_c_hint_move_mouse" : "fig_c_hint_move")
      : spec.type === "shape"
        ? t("fig_c_hint_shape")
        : spec.type === "circle_r"
          ? t(picks.length === 1 ? "fig_c_hint_radius" : "fig_c_hint_centre")
          : spec.type === "cevian"
            ? t(picks.length === 1 ? "fig_c_pick_side" : "fig_c_pick_vertex_any")
      : spec.type === "point"
        ? t("fig_c_hint_point")
        : spec.type === "polygon"
          ? t("fig_c_hint_polygon")
          : spec.type === "body" || spec.type === "ball"
            ? t("fig_c_hint_body")
            : spec.type === "vector" && picks.length === 1
              ? t("fig_c_hint_vector")
          : spec.type === "bisector" || spec.type === "angle_mark" || spec.type === "right_mark"
            ? t(picks.length === 1 ? "fig_c_pick_vertex" : "fig_c_pick_pt")
            : t(`fig_c_pick_${want}` as MessageKey);

  // Picked objects, highlighted; hidden helpers, shown faintly so they can be picked.
  const overlay = useMemo(() => {
    const parts: string[] = [];
    const draw = (v: Value | undefined, color: string, w: number, dash = "") => {
      if (!v) return;
      if (v.kind === "pt") {
        const [x, y] = layout.px(v);
        parts.push(`<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="${color}" stroke-width="2.5"/>`);
      } else if (v.kind === "ln") {
        const part = visiblePart(v, layout.px, width, height);
        if (part) parts.push(`<line x1="${part[0]}" y1="${part[1]}" x2="${part[2]}" y2="${part[3]}" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round"/>`);
      } else if (v.kind === "ci") {
        const [cx, cy] = layout.px(v.c);
        parts.push(`<circle cx="${cx}" cy="${cy}" r="${v.r * layout.scale}" fill="none" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash}"/>`);
      }
    };
    for (const o of objects) if (o.style?.hidden) draw(layout.values.get(o.id), "#cbd5e1", 1.2, "3 4");
    for (const p of picks) draw(layout.values.get(p.id), "rgba(37,99,235,0.45)", 5);

    // With the pointer tool: a glow on what would be grabbed and on the chosen object, and a
    // handle at every force's tip, so it is plain that the tip can be pulled.
    if (spec.type === "move") {
      const glow = (id: string | undefined, color: string) => {
        const o = id ? byId.get(id) : undefined;
        if (!o) return;
        const shape = o.type === "body" || o.type === "ball" ? bodyShape(o, layout.values, layout.px, layout.scale) : null;
        if (shape?.kind === "box") parts.push(`<path d="M${shape.corners.map(([cx, cy]) => `${cx} ${cy}`).join("L")}Z" fill="none" stroke="${color}" stroke-width="5" stroke-linejoin="round"/>`);
        else if (shape?.kind === "ball") parts.push(`<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}" fill="none" stroke="${color}" stroke-width="5"/>`);
        else {
          const v = layout.values.get(o.id);
          if (v?.kind === "poly") parts.push(`<path d="M${v.pts.map((q) => layout.px(q).join(" ")).join("L")}Z" fill="none" stroke="${color}" stroke-width="5" stroke-linejoin="round"/>`);
          else draw(v, color, 5);
        }
      };
      if (!dragging && over && over.kind !== "fixed") glow(over.id, "rgba(37,99,235,0.18)");
      glow(selected ?? undefined, "rgba(37,99,235,0.35)");
      for (const id of many) glow(id, "rgba(37,99,235,0.35)");
      if (boxRect) {
        // The box being drawn, and what it would take so far.
        for (const id of objectsInBox(objects, layout, boxRect, width, height)) glow(id, "rgba(37,99,235,0.25)");
        const [l, t2, r, b] = [Math.min(boxRect[0], boxRect[2]), Math.min(boxRect[1], boxRect[3]), Math.max(boxRect[0], boxRect[2]), Math.max(boxRect[1], boxRect[3])];
        parts.push(`<rect x="${l}" y="${t2}" width="${r - l}" height="${b - t2}" fill="rgba(37,99,235,0.08)" stroke="#2563eb" stroke-width="1.2" stroke-dasharray="4 3"/>`);
      }
      for (const o of objects) {
        if (o.type !== "vector" || o.style?.hidden) continue;
        const v = layout.values.get(o.id);
        if (v?.kind !== "ln") continue;
        const [tx, ty] = layout.px(v.b);
        const hot = (over?.kind === "tip" && over.id === o.id) || selected === o.id;
        parts.push(`<circle cx="${tx}" cy="${ty}" r="${hot ? 6 : 4.5}" fill="#fff" fill-opacity="0.85" stroke="#2563eb" stroke-width="1.6"/>`);
      }
    }
    if (tipInfo) {
      const { x, y, text } = tipInfo;
      parts.push(`<text x="${x + 12}" y="${y - 12}" font-size="12" font-family="sans-serif" fill="none" stroke="#fff" stroke-width="3.5">${text}</text><text x="${x + 12}" y="${y - 12}" font-size="12" font-family="sans-serif" fill="#2563eb">${text}</text>`);
    }

    // What the tool is about to make, following the cursor, with its length or radius.
    const from = picks.length === 1 ? layout.values.get(picks[0].id) : undefined;
    if (hover && from?.kind === "pt" && ["segment", "line", "ray", "circle", "circle_r", "vector", "mirror"].includes(spec.type)) {
      const [ax, ay] = layout.px(from);
      const [hx, hy] = hover;
      const world = layout.unpx(hx, hy);
      let len = Math.hypot(world.x - from.x, world.y - from.y);
      const ring = spec.type === "circle" || spec.type === "circle_r";
      if (spec.type === "circle_r") len = snapRadius(len);
      const tag = (x: number, y: number, text: string) =>
        `<text x="${x}" y="${y}" font-size="12" font-family="sans-serif" fill="none" stroke="#fff" stroke-width="3.5">${text}</text><text x="${x}" y="${y}" font-size="12" font-family="sans-serif" fill="#2563eb">${text}</text>`;
      if (ring) {
        parts.push(`<circle cx="${ax}" cy="${ay}" r="${len * layout.scale}" fill="none" stroke="#2563eb" stroke-width="1.4" stroke-dasharray="5 4"/>`, `<line x1="${ax}" y1="${ay}" x2="${ax + (hx - ax) * (spec.type === "circle_r" ? (len * layout.scale) / (Math.hypot(hx - ax, hy - ay) || 1) : 1)}" y2="${ay + (hy - ay) * (spec.type === "circle_r" ? (len * layout.scale) / (Math.hypot(hx - ax, hy - ay) || 1) : 1)}" stroke="#2563eb" stroke-width="1.2"/>`);
        parts.push(tag((ax + hx) / 2 + 6, (ay + hy) / 2 - 6, measureText({ kind: "radius", value: len })));
      } else {
        parts.push(`<line x1="${ax}" y1="${ay}" x2="${hx}" y2="${hy}" stroke="#2563eb" stroke-width="1.4" stroke-dasharray="5 4"/>`);
        parts.push(tag((ax + hx) / 2 + 6, (ay + hy) / 2 - 6, measureText({ kind: "length", value: len })));
      }
    }
    return parts.join("");
  }, [objects, picks, layout, width, height, hover, spec.type, over, selected, many, boxRect, dragging, tipInfo, byId]);

  const label = (o: ConstructionObject) => t(`fig_c_${o.type}` as MessageKey);
  const refsOf = (o: ConstructionObject) => (o.refs ?? []).map((r) => defaultLabel(byId.get(r) ?? { id: r, type: "point" }) || r).join(", ");

  return (
    <div className="space-y-2 rounded-xl border border-line bg-surface-muted p-3">
      {/* The tools as pictures: the pointer and the groups, then undo and redo. */}
      <div className="flex items-start gap-2">
        <div className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
          <ToolTile active={tool === "move"} onClick={() => (choose("move"), setGroup(null))} icon={ToolIcon.move()} label={t("fig_c_move")} />
          {groups.map(([g, tools]) => (
            <ToolTile key={g} active={group === g || tools.includes(tool)} onClick={() => (setGroup(group === g ? null : g), choose(tools[0]))} icon={ToolIcon[`g_${g}`]()} label={t(`fig_cg_${g}` as MessageKey)} />
          ))}
        </div>
        <span className="flex shrink-0 flex-col gap-1">
          <IconButton title={t("fig_c_undo")} disabled={!history?.canUndo} onClick={undo}>
            <Undo2 size={16} />
          </IconButton>
          <IconButton title={t("fig_redo")} disabled={!history?.canRedo} onClick={redo}>
            <Redo2 size={16} />
          </IconButton>
        </span>
      </div>
      {group && (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
          {groups
            .find(([g]) => g === group)?.[1]
            .map((name) => (
              <ToolTile
                key={name}
                small
                active={tool === name}
                onClick={() => choose(name)}
                icon={name.startsWith("shape_") ? PlaneIcon[name.slice(6)]?.() : ToolIcon[name]?.()}
                label={t(`fig_c_${name}` as MessageKey)}
              />
            ))}
        </div>
      )}

      {/* The sizes of the figure about to be placed. */}
      {spec.type === "shape" && spec.shape && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {PLACEABLE.find((x) => x.shape === spec.shape)!.dims.map((key) => (
            <label key={key} className="flex items-center gap-1">
              <span className="italic">{key}</span>
              <NumberField
                value={shapeDims[spec.shape!]?.[key]}
                min={key === "n" ? 3 : 0.1}
                max={key === "n" ? 12 : 50}
                onChange={(n) => setShapeDims((d) => ({ ...d, [spec.shape!]: { ...d[spec.shape!], [key]: key === "n" ? Math.round(n) : n } }))}
                className="w-16"
                ariaLabel={key}
              />
            </label>
          ))}
        </div>
      )}

      <div className="relative max-w-[480px]">
        <div
          ref={box}
          data-figure-editor="construction"
          tabIndex={0}
          onKeyDown={onKeyDown}
          onKeyUp={(e) => {
            if (e.key === " ") space.current = false;
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={() => {
            setHover(null);
            setOver(null);
            if (!session.current) engaged.current = false;
          }}
          className={`touch-none select-none overflow-hidden rounded border border-slate-200 bg-white outline-none focus-visible:ring-2 focus-visible:ring-brand-200 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${
            dragging ? "cursor-grabbing" : tool !== "move" ? "cursor-crosshair" : over?.kind === "fixed" ? "cursor-not-allowed" : over?.kind === "tip" ? "cursor-crosshair" : over ? "cursor-grab" : mouse ? "cursor-default" : "cursor-move"
          }`}
          dangerouslySetInnerHTML={{ __html: rendered.svg }}
        />
        <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 h-full w-full" dangerouslySetInnerHTML={{ __html: overlay }} />
        {/* Zoom and fit on the drawing's corner, as on the map. */}
        <span className="absolute right-2 top-2 flex flex-col gap-1">
          <IconButton title={t("fig_c_zoom_in")} onClick={() => zoomBy(1.25)}>
            <ZoomIn size={16} />
          </IconButton>
          <IconButton title={t("fig_c_zoom_out")} onClick={() => zoomBy(1 / 1.25)}>
            <ZoomOut size={16} />
          </IconButton>
          <IconButton
            title={t("fig_c_fit")}
            onClick={() => {
              zoomed.current = false;
              setView(constructionLayout({ ...figure, view: undefined }).view);
            }}
          >
            <Maximize2 size={16} />
          </IconButton>
        </span>
      </div>
      <p className="text-xs text-slate-400">{hint}</p>

      {groupSheet && many.length > 1 && (
        <GroupSheet
          objs={objects.filter((o) => many.includes(o.id))}
          title={t("fig_c_selected").replace("{n}", String(many.length))}
          restyle={(change) => restyleAll(many, change)}
          remove={() => removeAll(many)}
          onClose={() => setGroupSheet(false)}
        />
      )}
      {sheetFor && byId.get(sheetFor) && (
        <ObjectSheet
          o={byId.get(sheetFor)!}
          title={`${label(byId.get(sheetFor)!)}${byId.get(sheetFor)!.label ? ` ${byId.get(sheetFor)!.label}` : ""}`}
          measured={MEASURABLE.has(byId.get(sheetFor)!.type) ? measure(byId.get(sheetFor)!, layout.values) : null}
          edit={(patch) => edit(sheetFor, patch)}
          toggle={(key) => style(byId.get(sheetFor)!, key)}
          remove={() => {
            remove(sheetFor);
            setSheetFor(null);
            setSelected(null);
          }}
          onClose={() => setSheetFor(null)}
        />
      )}

      <div>
        <button type="button" onClick={() => setListOpen(!listOpen)} aria-expanded={listOpen} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink md:min-h-8">
          <ChevronDown size={16} className={`transition-transform ${listOpen ? "rotate-180" : ""}`} aria-hidden />
          {t("fig_c_objects")} ({objects.length})
        </button>
        {listOpen && (
          <ul className="mt-1 max-h-72 space-y-1 overflow-y-auto pr-1">
            {objects.map((o) => {
              const m = MEASURABLE.has(o.type) ? measure(o, layout.values) : null;
              return (
                <li key={o.id} className={`flex items-center gap-2 rounded-xl border px-2 py-1 text-sm ${sheetFor === o.id ? "border-brand-500 bg-brand-50" : "border-line bg-surface"} ${o.style?.hidden ? "opacity-60" : ""}`}>
                  <input
                    value={o.label ?? (isPointType(o.type) ? defaultLabel(o) : "")}
                    onChange={(e) => edit(o.id, { label: e.target.value === (isPointType(o.type) ? o.id : "") ? undefined : e.target.value })}
                    placeholder={isPointType(o.type) ? "" : o.type.includes("circle") ? "ω" : ""}
                    className={`${controlCompactClasses} w-14`}
                  />
                  <button type="button" onClick={() => (setSheetFor(o.id), setSelected(o.id))} className="flex min-h-10 min-w-0 flex-1 items-center gap-1.5 text-left text-ink-secondary">
                    <span className="shrink-0 text-ink-muted">{ToolIcon[o.type]?.() ?? null}</span>
                    <span className="min-w-0 truncate" title={refsOf(o)}>
                      {label(o)}
                      {o.refs?.length ? <span className="text-ink-muted"> · {refsOf(o)}</span> : null}
                      {!layout.values.has(o.id) && !["ticks", "angle_mark", "right_mark"].includes(o.type) && <span className="text-warning"> · {t("fig_c_undefined")}</span>}
                    </span>
                    {m && <span className="ml-auto shrink-0 tabular-nums text-ink-muted">{measureText(m)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * One object's settings, in a sheet: its colour, its line (dashed, bold, an
 * arrow, its kind), a fill, the marks it carries, its number, whether its
 * measure is written, hidden, or removed.
 */
function ObjectSheet({
  o,
  title,
  measured,
  edit,
  toggle,
  remove,
  onClose,
}: {
  o: ConstructionObject;
  title: string;
  measured: ReturnType<typeof measure> | null;
  edit: (patch: Partial<ConstructionObject>) => void;
  toggle: (key: "dashed" | "hidden" | "arrow" | "measure" | "bold") => void;
  remove: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const stroked = !isPointType(o.type) && !["ticks", "angle_mark", "right_mark"].includes(o.type);
  const line = ["segment", "ray", "line"].includes(o.type);
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="space-y-3">
        <LookPicker
          look={lookOf({ color: o.style?.color }, 0, { color: "black" })}
          rows={["color"]}
          onChange={(patch) => {
            const st = { ...o.style, color: patch.color === "black" ? undefined : patch.color };
            if (!st.color) delete st.color;
            edit({ style: Object.keys(st).length ? st : undefined });
          }}
        />
        {line && (o.refs?.length ?? 0) === 2 && (
          <IconSegment
            label={t("fig_c_kind_segment")}
            value={o.type as "segment" | "ray" | "line"}
            onChange={(type) => edit({ type })}
            options={(["segment", "ray", "line"] as const).map((k) => ({ id: k, label: t(`fig_c_kind_${k}`), icon: ToolIcon[k]() }))}
          />
        )}
        {COUNTED.has(o.type) && (
          <IconSegment
            label={t(`fig_c_${o.type}` as MessageKey)}
            value={String(o.value ?? 1) as "1" | "2" | "3"}
            onChange={(v) => edit({ value: Number(v) })}
            options={(["1", "2", "3"] as const).map((n) => ({ id: n, label: n, icon: <span className="font-semibold">{o.type === "ticks" ? "|".repeat(Number(n)) : "◠".repeat(Number(n))}</span> }))}
          />
        )}
        {VALUED[o.type] && (
          <label className="flex items-center gap-1 text-sm text-ink-secondary">
            {VALUED[o.type]!.unit === "°" ? "" : VALUED[o.type]!.unit}
            <NumberField value={o.value} onChange={(value) => edit({ value })} className="w-20" ariaLabel={VALUED[o.type]!.unit || o.type} />
            {VALUED[o.type]!.unit === "°" ? "°" : ""}
          </label>
        )}
        {FILLABLE.has(o.type) && (
          <FillPicker
            value={o.style?.fill}
            fallback={o.type.includes("circle") ? "none" : "blue"}
            onChange={(fill) => {
              const st = { ...o.style, fill };
              if (!fill) delete st.fill;
              edit({ style: Object.keys(st).length ? st : undefined });
            }}
          />
        )}
        <div className="flex flex-wrap gap-1.5">
          {stroked && !["polygon", "body", "ball", "incline", "lens", "ground", "mirror"].includes(o.type) && (
            <IconToggle on={!!o.style?.dashed} onChange={() => toggle("dashed")} symbol="- -" label={t("fig_c_dashed")} />
          )}
          {stroked && <IconToggle on={!!o.style?.bold} onChange={() => toggle("bold")} symbol="━" label={t("fig_c_bold")} />}
          {line && <IconToggle on={!!o.style?.arrow} onChange={() => toggle("arrow")} symbol="→" label={t("fig_c_arrow")} />}
          {measured && <IconToggle on={!!o.style?.measure} onChange={() => toggle("measure")} symbol={<Ruler size={17} />} label={`${t("fig_c_measure")}: ${measureText(measured)}`} />}
          <IconToggle on={!!o.style?.hidden} onChange={() => toggle("hidden")} symbol={<EyeOff size={17} />} label={t("fig_c_hidden")} />
        </div>
        <button type="button" onClick={remove} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1 text-sm font-medium text-danger hover:bg-danger-bg md:min-h-9">
          <Trash2 size={15} /> {t("fig_remove")}
        </button>
      </div>
    </Sheet>
  );
}

/** The look of several objects at once: a colour, dashed, bold, hidden, and removing them. */
function GroupSheet({
  objs,
  title,
  restyle,
  remove,
  onClose,
}: {
  objs: ConstructionObject[];
  title: string;
  restyle: (change: (st: NonNullable<ConstructionObject["style"]>) => NonNullable<ConstructionObject["style"]>) => void;
  remove: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  // A toggle is on when every chosen object has it; pressing it gives it to all, or takes it from all.
  const all = (key: "dashed" | "bold" | "hidden") => objs.every((o) => o.style?.[key]);
  const flip = (key: "dashed" | "bold" | "hidden") => {
    const on = !all(key);
    restyle((st) => ({ ...st, [key]: on || undefined }));
  };
  const colors = new Set(objs.map((o) => o.style?.color ?? "black"));
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="space-y-3">
        <LookPicker
          look={lookOf({ color: colors.size === 1 ? [...colors][0] : "black" }, 0, { color: "black" })}
          rows={["color"]}
          onChange={(patch) => restyle((st) => ({ ...st, color: patch.color === "black" ? undefined : patch.color }))}
        />
        <div className="flex flex-wrap gap-1.5">
          <IconToggle on={all("dashed")} onChange={() => flip("dashed")} symbol="- -" label={t("fig_c_dashed")} />
          <IconToggle on={all("bold")} onChange={() => flip("bold")} symbol="━" label={t("fig_c_bold")} />
          <IconToggle on={all("hidden")} onChange={() => flip("hidden")} symbol={<EyeOff size={17} />} label={t("fig_c_hidden")} />
        </div>
        <button type="button" onClick={remove} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1 text-sm font-medium text-danger hover:bg-danger-bg md:min-h-9">
          <Trash2 size={15} /> {t("fig_remove")}
        </button>
      </div>
    </Sheet>
  );
}

/** A tool as a picture with its name under it (names may take two lines, never cut). */
function ToolTile({ active, onClick, icon, label, small = false }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; small?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} title={label} className={`${tile(active)} ${small ? "min-w-[4.75rem]" : "min-w-[4.5rem]"} w-max max-w-[8.5rem] min-h-16 shrink-0 gap-1 px-1.5 py-1.5`}>
      {icon}
      <span className="text-center text-[10.5px] leading-tight">{label}</span>
    </button>
  );
}

function IconButton({ title, onClick, disabled, children }: { title: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} disabled={disabled} className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-ink-secondary hover:text-brand-600 disabled:opacity-40 md:h-8 md:w-8">
      {children}
    </button>
  );
}
