import {
  geoArea,
  geoBounds,
  geoConicConformal,
  geoContains,
  geoEqualEarth,
  geoMercator,
  geoPath,
  geoProjection,
  type GeoPermissibleObjects,
  type GeoProjection,
} from "d3-geo";
import { feature, neighbors } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import { COUNTRY_VIEW, MAP_AREAS, REGION_COUNTRIES, REGION_GROUPS, boxPoints, mainland, polygonsOf, regionFile, type Names } from "./mapAreas";
import { FONT, INK, LabelPlacer, MUTED, esc, near, r2, svgDocument, type FillName } from "./svg";
import type { MapFigure, Rendered } from "./types";

/**
 * Maps for geography: the world, a part of it, or one country — by its
 * countries, or a country by its regions — coloured (political), as outlines
 * to fill in (blank), or over the relief (physical).
 *
 * The data is Natural Earth's (public domain), prepared once by
 * scripts/build-maps.mjs into public/maps: borders follow Azerbaijan's
 * official position (Karabakh, Crimea, Northern Cyprus, Kosovo, Western
 * Sahara, Taiwan), names are in Azerbaijani, Russian and English. It is
 * loaded on demand — loadMap() first, then renderMap() draws synchronously
 * like every other figure. The browser fetches it from the site; the PNG
 * route reads it from disk (setMapSource).
 */

type Unit = Feature<Polygon | MultiPolygon, { n: Names; c?: string; t?: string }> & { id: string };
type Lang = "az" | "ru" | "en";

const WIDTH = 480;
const MAX_HEIGHT = 540;
const MIN_HEIGHT = 220;

/** The sea on every map (scripts/build-relief.mjs fills the relief's sea with the same). */
export const SEA = "#dfecf7";
const BORDER = "#6b7280";
const WATER_LINE = "#4b8fd1";
/** Countries and regions of a political map: no two neighbours alike. */
const PALETTE = ["#f6d8a8", "#cfe6b8", "#f5c6cb", "#c6d9f0", "#e3d0ef", "#f9eba0", "#cdeae5"];
/** Land outside the area a map is about. */
const OUTSIDE = { political: "#ecebe6", blank: "#f5f5f3", physical: "#ffffff" };
/** A teacher's colours, stronger than a political map's own so they stand out on it. */
export const MAP_FILLS: Record<Exclude<FillName, "none">, string> = { blue: "#7fa8e0", green: "#86c98f", yellow: "#f2d35f", red: "#e98b8b", purple: "#b49ae3", gray: "#a9b1ba" };

export { MAP_AREAS, REGION_COUNTRIES, REGION_GROUPS };

// ── Data ───────────────────────────────────────────────────────

export type City = { n: Names; x: number; y: number; cap: 0 | 1; c: string };
type ReliefIndex = Record<string, { ppd: number; tile: number; tiles: string[] }>;

type Source = {
  /** A data file under public/maps, parsed. */
  json: (file: string) => Promise<unknown>;
  /** A relief tile (as "2/41_9.jpg") as the image's href; by default its URL on this site. */
  tile?: (file: string) => Promise<string>;
};
let source: Source = {
  json: async (file) => {
    const r = await fetch(`/maps/${file}`);
    if (!r.ok) throw new Error(`map data ${file}: ${r.status}`);
    return r.json();
  },
};
/** Where the data comes from: the PNG route reads it from disk and embeds the relief. */
export function setMapSource(s: Source) {
  source = s;
}

const files = new Map<string, unknown>();
const pending = new Map<string, Promise<void>>();
const tiles = new Map<string, string>();
const units = new Map<string, Unit[]>();

function fetchFile(file: string): Promise<void> {
  if (files.has(file)) return Promise.resolve();
  let p = pending.get(file);
  if (!p) {
    p = source.json(file).then(
      (data) => void files.set(file, data),
      (e) => {
        pending.delete(file);
        throw e;
      },
    );
    pending.set(file, p);
  }
  return p;
}

const isCountry = (area: string) => /^[A-Z]{2,3}$/.test(area);
/**
 * The countries a map draws: the whole world simplified for its scale, or —
 * for a country or a named area — the file prepared for it, cut to its
 * surroundings and detailed enough to look at closely.
 */
const baseOf = (fig: MapFigure) => (MAP_AREAS[fig.area]?.bbox || (isCountry(fig.area) && fig.area !== "AQ") ? `views/${fig.area}.json` : "world.json");
/** The data file of the map's regions (or groups of them), when it is drawn by them. */
const regionsOf = (fig: MapFigure) => regionFile(fig.area, fig.detail);

/** The data files a map needs. */
function needs(fig: MapFigure): string[] {
  const out = [baseOf(fig)];
  const r = regionsOf(fig);
  if (r) out.push(r);
  if (fig.rivers || fig.lakes) out.push("water.json");
  if (fig.style === "physical") out.push("relief.json");
  return out;
}

/** Whether renderMap can draw this map now. */
export function mapReady(fig: MapFigure): boolean {
  if (!needs(fig).every((f) => files.has(f))) return false;
  if (!unitsOf(baseOf(fig), "countries").length) return false;
  if (fig.style === "physical" && source.tile) return reliefTiles(fig, layout(fig).projection).every((t) => tiles.has(t.file));
  return true;
}

/** Loads what a map needs (once; later maps share it). */
export async function loadMap(fig: MapFigure): Promise<void> {
  await Promise.all(needs(fig).map(fetchFile));
  const tile = source.tile;
  if (fig.style === "physical" && tile) {
    await Promise.all(
      reliefTiles(fig, layout(fig).projection)
        .filter((t) => !tiles.has(t.file))
        .map(async (t) => tiles.set(t.file, await tile(t.file))),
    );
  }
}

/** Every country (for choosing a map's area): loads the world. */
export async function loadCountries(lang: Lang): Promise<{ id: string; name: string }[]> {
  await fetchFile("world.json");
  return unitsOf("world.json", "countries")
    .filter((u) => u.id !== "AQ")
    .map((u) => ({ id: u.id, name: nameOf(u, lang) }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

/** The cities a teacher can put on a map. */
export async function loadCities(): Promise<City[]> {
  await fetchFile("cities.json");
  return files.get("cities.json") as City[];
}

function unitsOf(file: string, object: string): Unit[] {
  const key = `${file}#${object}`;
  let list = units.get(key);
  if (!list) {
    const topo = files.get(file) as Topology;
    list = (feature(topo, topo.objects[object] as GeometryCollection) as FeatureCollection).features as Unit[];
    // Simplifying can turn a speck of an island inside out (a ring now wound the other way), which d3 would
    // fill as the whole globe but it: such a piece is turned back.
    for (const u of list) {
      const g = u.geometry;
      if (g?.type === "Polygon" && geoArea(g) > 2 * Math.PI) g.coordinates = g.coordinates.map((r) => r.slice().reverse());
      if (g?.type === "MultiPolygon") g.coordinates = g.coordinates.map((p) => (geoArea({ type: "Polygon", coordinates: p }) > 2 * Math.PI ? p.map((r) => r.slice().reverse()) : p));
    }
    units.set(key, list);
  }
  return list;
}

const colourings = new Map<string, Map<string, number>>();
/** Each unit's palette colour, so that neighbours differ (greedy, most neighbours first). */
function colouring(file: string, object: string): Map<string, number> {
  const key = `${file}#${object}`;
  let out = colourings.get(key);
  if (!out) {
    const topo = files.get(file) as Topology;
    const geoms = (topo.objects[object] as GeometryCollection).geometries;
    const near = neighbors(geoms as Parameters<typeof neighbors>[0]);
    const order = geoms.map((_, i) => i).sort((a, b) => near[b].length - near[a].length || String(geoms[a].id).localeCompare(String(geoms[b].id)));
    const colour: number[] = [];
    for (const i of order) {
      const taken = new Set(near[i].map((j) => colour[j]));
      let c = 0;
      while (taken.has(c)) c++;
      colour[i] = c;
    }
    out = new Map(geoms.map((g, i) => [String(g.id), colour[i] % PALETTE.length]));
    colourings.set(key, out);
  }
  return out;
}

// ── Layout ─────────────────────────────────────────────────────

/** An equirectangular projection true to scale along latitude φ0, so the relief raster lines up with it by a plain scale. */
function plateCarree(phi0: number): GeoProjection {
  const k = Math.cos((phi0 * Math.PI) / 180);
  const raw = Object.assign((l: number, p: number): [number, number] => [l * k, p], { invert: (x: number, y: number): [number, number] => [x / k, y] });
  return geoProjection(raw);
}

/**
 * A closer look at a map: magnified k times, showing the part of the full
 * drawing from (x, y) — in the full drawing's pixels — onwards. The map is
 * drawn again for it, so names that did not fit at full size appear and
 * lines stay fine; saved figures, PDF and Word always show the whole map.
 */
export type MapZoom = { k: number; x: number; y: number };

type Layout = {
  projection: GeoProjection;
  /** A fresh projection of the same kind, before fitting: the start of a zoomed one. */
  build: () => GeoProjection;
  width: number;
  height: number;
  /** The units the map is about (coloured); the rest is drawn around them. */
  members: Set<string> | null;
  /** Physical maps: the plate carrée's standard parallel and centre longitude. */
  plate?: { phi0: number; lon0: number };
};

const layouts = new Map<string, Layout>();

function layout(fig: MapFigure): Layout {
  const key = `${fig.area}|${fig.style === "physical" ? "p" : ""}`;
  const known = layouts.get(key);
  if (known) return known;

  const world = unitsOf(baseOf(fig), "countries");
  const def = MAP_AREAS[fig.area];
  let focus: GeoPermissibleObjects;
  let members: Set<string> | null = null;
  if (fig.area === "world" || (!def && !isCountry(fig.area))) {
    focus = { type: "Sphere" };
  } else if (def) {
    focus = boxPoints(def.bbox!);
    members = new Set(world.filter((u) => u.properties.c === def.continent || def.members?.includes(u.id)).map((u) => u.id));
  } else {
    const country = world.find((u) => u.id === fig.area);
    focus = COUNTRY_VIEW[fig.area] ? boxPoints(COUNTRY_VIEW[fig.area]) : country ? mainland(country.geometry) : { type: "Sphere" };
    members = new Set([fig.area]);
  }

  const world_ = !members;
  let build: () => GeoProjection;
  let plate: Layout["plate"];
  if (world_) {
    build = fig.style === "physical" ? () => plateCarree(0) : () => geoEqualEarth();
    if (fig.style === "physical") plate = { phi0: 0, lon0: 0 };
  } else {
    const [[w, s], [e, n]] = geoBounds(focus);
    const span = (e - w + 360) % 360 || 360;
    const lon0 = w + span / 2;
    const mid = (s + n) / 2;
    if (fig.style === "physical") {
      const p = (plate = { phi0: Math.max(-60, Math.min(60, mid)), lon0 });
      build = () => plateCarree(p.phi0).rotate([-lon0, 0]);
    } else if (Math.abs(mid) < 18 || s * n < 0) {
      build = () => geoMercator().rotate([-lon0, 0]);
    } else {
      build = () => geoConicConformal().rotate([-lon0, 0]).parallels([s + (n - s) / 6, n - (n - s) / 6]);
    }
  }
  const projection = build();

  // Fit the width; the height follows the area's shape, within bounds.
  const pad = world_ ? 4 : 14;
  projection.fitWidth(WIDTH - 2 * pad, focus);
  const [[, y0], [, y1]] = geoPath(projection).bounds(focus);
  let height = Math.round(y1 - y0 + 2 * pad);
  if (height > MAX_HEIGHT || height < MIN_HEIGHT) {
    height = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, height));
  }
  projection.fitExtent(
    [
      [pad, pad],
      [WIDTH - pad, height - pad],
    ],
    focus,
  );
  projection.clipExtent([
    [0, 0],
    [WIDTH, height],
  ]);

  const out = { projection, build, width: WIDTH, height, members, plate };
  layouts.set(key, out);
  return out;
}

const unzoomed = (z: MapZoom | undefined): z is undefined => !z || (z.k <= 1.0001 && Math.abs(z.x) < 0.01 && Math.abs(z.y) < 0.01);

/** The map's projection, magnified and moved for a closer look. */
function projectionOf(fig: MapFigure, zoom?: MapZoom): GeoProjection {
  const l = layout(fig);
  if (unzoomed(zoom)) return l.projection;
  const [tx, ty] = l.projection.translate();
  return l
    .build()
    .scale(l.projection.scale() * zoom.k)
    .translate([(tx - zoom.x) * zoom.k, (ty - zoom.y) * zoom.k])
    .clipExtent([
      [0, 0],
      [l.width, l.height],
    ]);
}

/** A zoom kept inside the map: at least the whole of it, at most 16 times closer. */
export function clampZoom(fig: MapFigure, z: MapZoom): MapZoom {
  const { width, height } = layout(fig);
  const k = Math.max(1, Math.min(16, z.k));
  return { k, x: Math.max(0, Math.min(width - width / k, z.x)), y: Math.max(0, Math.min(height - height / k, z.y)) };
}

// ── Relief ─────────────────────────────────────────────────────

type Tile = { file: string; x: number; y: number; w: number; h: number };

/** The relief tiles a physical map shows, and where: the coarsest level that is still sharp at print size (twice the screen's). */
function reliefTiles(fig: MapFigure, projection: GeoProjection): Tile[] {
  const index = files.get("relief.json") as ReliefIndex | undefined;
  if (!index || !files.has(baseOf(fig))) return [];
  const { width, height, plate } = layout(fig);
  if (!plate) return [];
  const k = projection.scale();
  const cos = Math.cos((plate.phi0 * Math.PI) / 180);
  const [tx, ty] = projection.translate();
  const pxPerDeg = (k * Math.PI) / 180;
  const need = 2 * pxPerDeg * cos;
  const levels = Object.keys(index).map(Number).sort((a, b) => a - b);
  const z = levels.find((l) => index[l].ppd >= need) ?? levels[levels.length - 1];
  const { tile, tiles: have } = index[z];
  const exists = new Set(have);

  // The screen's longitudes and latitudes (the projection is a plain scale of them).
  const lonAt = (x: number) => plate.lon0 + (x - tx) / (pxPerDeg * cos);
  const latAt = (y: number) => (ty - y) / pxPerDeg;
  const cols = Math.round(360 / tile);
  const rows = Math.round(180 / tile);
  const r0 = Math.max(0, Math.floor((90 - latAt(0)) / tile));
  const r1 = Math.min(rows - 1, Math.floor((90 - latAt(height)) / tile));
  const c0 = Math.floor((lonAt(0) + 180) / tile);
  const c1 = Math.floor((lonAt(width) + 180) / tile);
  const out: Tile[] = [];
  for (let row = r0; row <= r1; row++) {
    // Columns past the date line wrap round to the other end of the raster.
    for (let c = c0; c <= c1; c++) {
      const col = ((c % cols) + cols) % cols;
      const name = z === 0 ? "world" : `${col}_${row}`;
      if (!exists.has(name)) continue;
      out.push({
        file: `${z}/${name}.jpg`,
        x: tx + (c * tile - 180 - plate.lon0) * pxPerDeg * cos,
        y: ty - (90 - row * tile) * pxPerDeg,
        w: tile * pxPerDeg * cos,
        // The whole-world level is one image, 360° by 180°.
        h: Math.min(tile, 180) * pxPerDeg,
      });
    }
  }
  return out;
}

// ── Drawing ────────────────────────────────────────────────────

const nameOf = (u: Unit, lang: Lang) => u.properties.n?.[lang] || u.properties.n?.az || u.id;
/** A name as a map prints it: a district by its own name, as atlases do ("Qax", not "Qax rayonu"). */
const mapName = (u: Unit, lang: Lang) => nameOf(u, lang).replace(/ (iqtisadi )?rayonu$/, "");

/** A unit's label spot: the middle of its largest piece on the map. */
function labelSpot(path: ReturnType<typeof geoPath>, u: Unit): { x: number; y: number; area: number } | null {
  let best: { x: number; y: number; area: number } | null = null;
  for (const p of polygonsOf(u.geometry)) {
    const area = path.area(p);
    if (area > 0 && (!best || area > best.area)) {
      const [x, y] = path.centroid(p);
      if (Number.isFinite(x)) best = { x, y, area };
    }
  }
  return best;
}

/** A short stable id for the map's clip path (several maps may share a page). */
function hash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

export function renderMap(fig: MapFigure, zoom?: MapZoom): Rendered | null {
  if (!mapReady(fig)) return null;
  const lang: Lang = fig.lang ?? "az";
  const style = fig.style ?? "political";
  const { width, height, members } = layout(fig);
  const projection = projectionOf(fig, zoom);
  const path = geoPath(projection).digits(1);
  const base = baseOf(fig);
  const world = unitsOf(base, "countries");
  const regionData = regionsOf(fig);
  const regionCountry = regionData ? fig.area : null;
  const regions = regionData ? unitsOf(regionData, "regions") : [];
  const fills = new Map((fig.fills ?? []).map((f) => [f.id, f.fill]));
  const numbered = new Map((fig.numbered ?? []).map((n) => [n.id, n.n]));
  const id = `m${hash(JSON.stringify(fig) + JSON.stringify(zoom ?? null))}`;
  const parts: string[] = [];
  const placer = new LabelPlacer({ x0: 2, y0: 2, x1: width - 2, y1: height - 2 });

  const inArea = (u: Unit) => !members || members.has(u.id);
  const own = (u: Unit, colours: Map<string, number>, focus: boolean): string => {
    const chosen = fills.get(u.id);
    if (chosen) return chosen === "none" ? "#ffffff" : MAP_FILLS[chosen];
    if (!focus) return OUTSIDE[style];
    if (style === "political") return u.id === "AQ" ? "#f4f6f8" : PALETTE[colours.get(u.id) ?? 0];
    return style === "blank" ? "#ffffff" : "none";
  };

  parts.push(`<rect width="${width}" height="${height}" fill="${SEA}"/>`);

  // Land: in a physical map, the relief clipped to the coastline, the countries outside the area washed out over it.
  const worldColours = colouring(base, "countries");
  const drawn = world.map((u) => ({ u, d: path(u) ?? "" })).filter((x) => x.d);
  if (style === "physical") {
    const tilesHere = reliefTiles(fig, projection);
    parts.push(`<clipPath id="${id}-land"><path d="${drawn.map((x) => x.d).join("")}"/></clipPath>`);
    parts.push(`<g clip-path="url(#${id}-land)">`);
    for (const t of tilesHere) {
      const href = tiles.get(t.file) ?? `/maps/relief/${t.file}`;
      // A pixel larger than the tile all round: neighbours overlap, so their soft edges never let the sea show between them.
      parts.push(`<image href="${esc(href)}" x="${r2(t.x - 1)}" y="${r2(t.y - 1)}" width="${r2(t.w + 2)}" height="${r2(t.h + 2)}" preserveAspectRatio="none"/>`);
    }
    parts.push(`</g>`);
  }
  for (const { u, d } of drawn) {
    const focus = inArea(u) && !(regionCountry && u.id === regionCountry);
    const fill = regionCountry && u.id === regionCountry ? "none" : own(u, worldColours, focus);
    const wash = style === "physical" && !inArea(u) && !fills.has(u.id) ? ` fill-opacity="0.55"` : "";
    parts.push(`<path d="${d}" fill="${fill}"${wash} stroke="${BORDER}" stroke-width="0.6" stroke-linejoin="round"/>`);
  }

  // A country's regions, inside its own outline.
  if (regionCountry) {
    const colours = colouring(regionData!, "regions");
    for (const u of regions) {
      const d = path(u);
      if (d) parts.push(`<path d="${d}" fill="${own(u, colours, true)}" stroke="${BORDER}" stroke-width="0.45" stroke-linejoin="round"/>`);
    }
    const country = world.find((u) => u.id === regionCountry);
    if (country) parts.push(`<path d="${path(country) ?? ""}" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`);
  } else if (members && members.size < 30) {
    // The country or countries the map is about stand out by a firmer outline.
    for (const { u, d } of drawn) if (members.has(u.id)) parts.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>`);
  }

  if (fig.lakes || fig.rivers) {
    const topo = files.get("water.json") as Topology;
    if (fig.lakes) {
      for (const u of (feature(topo, topo.objects.lakes as GeometryCollection) as FeatureCollection).features) {
        const d = path(u);
        if (d) parts.push(`<path d="${d}" fill="${SEA}" stroke="${WATER_LINE}" stroke-width="0.5"/>`);
      }
    }
    if (fig.rivers) {
      const d = (feature(topo, topo.objects.rivers as GeometryCollection) as FeatureCollection).features.map((u) => path(u) ?? "").join("");
      if (d) parts.push(`<path d="${d}" fill="none" stroke="${WATER_LINE}" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
  }

  // Numbers on units: the question's own marks, placed first.
  const units_ = regionCountry ? regions : world;
  const badges: string[] = [];
  const badge = (x: number, y: number, n: string) => {
    placer.block({ x0: x - 9, y0: y - 9, x1: x + 9, y1: y + 9 });
    badges.push(
      `<circle cx="${r2(x)}" cy="${r2(y)}" r="8.5" fill="#ffffff" stroke="${INK}" stroke-width="1"/>` +
        `<text x="${r2(x)}" y="${r2(y + 3.8)}" font-family="${FONT}" font-size="10.5" font-weight="bold" text-anchor="middle" fill="${INK}">${esc(n)}</text>`,
    );
  };
  for (const u of units_) {
    const n = numbered.get(u.id);
    if (n === undefined) continue;
    const spot = labelSpot(path, u);
    if (spot) badge(spot.x, spot.y, String(n));
  }

  // Markers: cities and points, their dots kept clear of labels. A point marked with a number (a mountain
  // range, a sea the question asks about) is a numbered circle, like a numbered country.
  const markerLabels: { x: number; y: number; text: string }[] = [];
  for (const m of fig.markers ?? []) {
    const p = projection([m.lon, m.lat]);
    if (!p || p[0] < 0 || p[0] > width || p[1] < 0 || p[1] > height) continue;
    const [x, y] = p;
    if (m.kind === "point" && m.label && /^\d{1,2}$/.test(m.label.trim())) {
      badge(x, y, m.label.trim());
      continue;
    }
    placer.block({ x0: x - 4, y0: y - 4, x1: x + 4, y1: y + 4 });
    if (m.kind === "capital") {
      parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="4" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/><circle cx="${r2(x)}" cy="${r2(y)}" r="1.8" fill="${INK}"/>`);
    } else if (m.kind === "point") {
      parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="3.6" fill="#dc2626" stroke="#ffffff" stroke-width="1"/>`);
    } else {
      parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="2.8" fill="${INK}" stroke="#ffffff" stroke-width="0.8"/>`);
    }
    if (m.label) markerLabels.push({ x, y, text: m.label });
  }
  const labels: string[] = [];
  for (const m of markerLabels) labels.push(placer.place(m.x, m.y, m.text, { size: 11 }));

  // Names: the area's own units, largest first, where they fit; the neighbours' smaller and grey.
  if (fig.names) {
    const named = units_
      .filter((u) => !numbered.has(u.id))
      .map((u) => ({ u, spot: labelSpot(path, u), focus: regionCountry ? true : inArea(u) }))
      .filter((x) => x.spot)
      .sort((a, b) => Number(b.focus) - Number(a.focus) || b.spot!.area - a.spot!.area);
    for (const { u, spot, focus } of named) {
      const text = mapName(u, lang);
      const size = focus ? (regionCountry ? 9 : 10) : 9;
      // Only where the name roughly fits inside the unit.
      if (spot!.area < text.length * size * 0.6 * size * 2.2) continue;
      labels.push(placer.place(spot!.x, spot!.y + size * 0.35, text, { size, fill: focus ? INK : MUTED, spots: near("middle") }));
    }
    if (regionCountry) {
      for (const u of world) {
        if (u.id === regionCountry) continue;
        const spot = labelSpot(path, u);
        if (!spot) continue;
        const text = nameOf(u, lang);
        if (spot.area < text.length * 9 * 0.6 * 9 * 2.2) continue;
        labels.push(placer.place(spot.x, spot.y + 3, text, { size: 9, fill: MUTED, spots: near("middle") }));
      }
    }
  }

  parts.push(...badges, ...labels);
  parts.push(`<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="#cbd5e1"/>`);
  return { svg: svgDocument(width, height, parts.join(""), fig.alt), width, height };
}

// ── For the editor ─────────────────────────────────────────────

/** The units a map is made of (its countries, or its country's regions), named in `lang`, by name. */
export function mapUnits(fig: MapFigure, lang: Lang = fig.lang ?? "az"): { id: string; name: string }[] {
  if (!mapReady(fig)) return [];
  const r = regionsOf(fig);
  const list = r ? unitsOf(r, "regions") : unitsOf(baseOf(fig), "countries");
  const { members } = layout(fig);
  return list
    .filter((u) => r || !members || members.has(u.id) || fig.area === "world")
    .map((u) => ({ id: u.id, name: nameOf(u, lang) }))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

/** The unit under a point of the drawn map (its SVG coordinates), or null. */
export function mapUnitAt(fig: MapFigure, x: number, y: number, zoom?: MapZoom): string | null {
  const ll = mapLonLat(fig, x, y, zoom);
  return ll ? mapUnitAtLonLat(fig, ll[0], ll[1]) : null;
}

/** The unit of a map at a longitude and latitude, or null. */
export function mapUnitAtLonLat(fig: MapFigure, lon: number, lat: number): string | null {
  if (!mapReady(fig)) return null;
  const r = regionsOf(fig);
  const list = r ? unitsOf(r, "regions") : unitsOf(baseOf(fig), "countries");
  return list.find((u) => geoContains(u, [lon, lat]))?.id ?? null;
}

/** A longitude and latitude on the drawn map, or null when the map does not show it. */
export function mapPoint(fig: MapFigure, lon: number, lat: number, zoom?: MapZoom): [number, number] | null {
  if (!mapReady(fig)) return null;
  return projectionOf(fig, zoom)([lon, lat]);
}

/** Each unit's palette colour on a political map, by id. */
export function mapColours(fig: MapFigure): Map<string, number> {
  const r = regionsOf(fig);
  return r ? colouring(r, "regions") : colouring(baseOf(fig), "countries");
}

/** Which units touch which, by id (for checking the colouring). */
export function mapNeighbours(fig: MapFigure): Map<string, string[]> {
  const r = regionsOf(fig);
  const file = r ?? baseOf(fig);
  const topo = files.get(file) as Topology;
  const geoms = (topo.objects[r ? "regions" : "countries"] as GeometryCollection).geometries;
  const near = neighbors(geoms as Parameters<typeof neighbors>[0]);
  return new Map(geoms.map((g, i) => [String(g.id), near[i].map((j) => String(geoms[j].id))]));
}

/** A point of the drawn map as longitude and latitude. */
export function mapLonLat(fig: MapFigure, x: number, y: number, zoom?: MapZoom): [number, number] | null {
  if (!mapReady(fig)) return null;
  const ll = projectionOf(fig, zoom).invert?.([x, y]);
  return ll ? [Math.round(ll[0] * 100) / 100, Math.round(ll[1] * 100) / 100] : null;
}

