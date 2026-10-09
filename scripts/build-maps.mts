// Builds the map data for map figures (public/maps) from Natural Earth (public domain).
// Run once, by hand, when the data should change:  npx tsx scripts/build-maps.mts <folder with Natural Earth GeoJSON>
//
// Borders follow Azerbaijan's official position: the Ukraine point-of-view edition (Crimea in Ukraine,
// Kosovo in Serbia, Northern Cyprus in Cyprus, Somaliland in Somalia; Karabakh in Azerbaijan in every
// edition), with Western Sahara merged into Morocco and Taiwan into China. Names in Azerbaijani, Russian
// and English come from Wikidata (CC0) by each feature's Wikidata id.
//
// Files:
//   world.json          every country, simplified for a map of the whole world (and the list of countries);
//   views/{area}.json   for a country (its two-letter code) or a named area (lib/figures/mapAreas.ts): the
//                       countries in and around it, cut to a box a little larger than any frame drawn of it
//                       and simplified for that scale — fine borders without loading the world in detail;
//   regions/{XX}.json   a country's regions (REGION_COUNTRIES);
//   water/{area}.json   a view's rivers and lakes, cut and simplified like its borders, the rivers kept by the
//                       view's scale (a country keeps its main rivers); water.json  the world's major ones;
//   …@4.json            views, regions and water again, simplified for a frame four times closer: loaded
//                       only when a map is zoomed in, so lines stay smooth up close;
//   cities.json         capitals, big cities, region capitals, Azerbaijan's towns;
//   backend/resources/maps/units.json  every area, country and region id with its names.

import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { topology } from "topojson-server";
import { merge, quantize } from "topojson-client";
import { presimplify, simplify, sphericalTriangleArea } from "topojson-simplify";
import { geoArea, geoBounds, geoContains } from "d3-geo";
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Position } from "geojson";
import type { Topology } from "topojson-specification";
import { COUNTRY_VIEW, MAP_AREAS, REGION_COUNTRIES, REGION_GROUPS, boundsOf, mainland, type Box, type Names } from "../lib/figures/mapAreas";

const SRC = process.argv[2];
if (!SRC) throw new Error("usage: npx tsx scripts/build-maps.mts <natural earth geojson folder>");
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), "../public/maps");
for (const dir of ["views", "regions", "water"]) rmSync(path.join(OUT, dir), { recursive: true, force: true });
for (const dir of ["views", "regions", "water"]) mkdirSync(path.join(OUT, dir), { recursive: true });
const read = (f: string) => JSON.parse(readFileSync(path.join(SRC, f), "utf8"));
const write = (f: string, data: unknown) => {
  const text = JSON.stringify(data);
  writeFileSync(path.join(OUT, f), text);
  return text.length;
};

/** Natural Earth's code for each country drawn by its regions. */
const A3: Record<string, string> = {
  AZ: "AZE", TR: "TUR", GE: "GEO", AM: "ARM", IR: "IRN", RU: "RUS", KZ: "KAZ", UA: "UKR", UZ: "UZB", TM: "TKM",
  US: "USA", CN: "CHN", DE: "DEU", FR: "FRA", IT: "ITA", ES: "ESP", JP: "JPN", IN: "IND", BR: "BRA", CA: "CAN", AU: "AUS", EG: "EGY", PK: "PAK",
};
/**
 * How much a view is simplified: the smallest triangle kept, in steradians, for a view `span` degrees
 * across. About a square pixel at twice the 480-pixel figure (print), so nothing drawn looks angular.
 */
const weightFor = (span: number) => 1.2e-9 * span * span;
/** How much closer the detail files (…@4.json) are meant for. */
const DETAIL = 4;

// ── Wikidata names ───────────────────────────────────────────
const CACHE = path.join(SRC, "wikidata-labels.json");
const labels: Record<string, Partial<Names>> = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
async function fetchLabels(ids: (string | undefined)[]) {
  const todo = [...new Set(ids.filter((id): id is string => !!id && /^Q\d+$/.test(id) && !labels[id]))];
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch.join("|")}&props=labels&languages=az|ru|en&format=json`;
    const r = await fetch(url, { headers: { "User-Agent": "Jabish map builder (rashid.artoghrul@gmail.com)" } });
    const j = (await r.json()) as { entities?: Record<string, { labels?: Record<string, { value: string }> }> };
    for (const [id, e] of Object.entries(j.entities ?? {})) {
      labels[id] = { az: e.labels?.az?.value, ru: e.labels?.ru?.value, en: e.labels?.en?.value };
    }
    process.stdout.write(`\rwikidata ${Math.min(i + 50, todo.length)}/${todo.length}`);
  }
  if (todo.length) process.stdout.write("\n");
  writeFileSync(CACHE, JSON.stringify(labels));
}
/** Names for a feature: Wikidata's, else what Natural Earth has. Azerbaijani falls back to English. */
const names = (wd: string | undefined, en: string, ru?: string): Names => {
  const l = (wd && labels[wd]) || {};
  const e = l.en ?? en;
  return { az: l.az ?? e, ru: l.ru ?? ru ?? e, en: e };
};

// ── Geometry ─────────────────────────────────────────────────
/** d3 wants outer rings clockwise (longitude east, latitude north) and holes the other way; Natural Earth has them reversed. */
const signed = (ring: Position[]) => {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return a / 2;
};
const rewindRings = (rings: Position[][]) => rings.map((r, i) => (signed(r) > 0 === (i === 0) ? r.slice().reverse() : r));
function rewind(g: Geometry): Geometry {
  if (g.type === "Polygon") return { type: "Polygon", coordinates: rewindRings(g.coordinates) };
  if (g.type === "MultiPolygon") return { type: "MultiPolygon", coordinates: g.coordinates.map(rewindRings) };
  return g;
}

/** A ring cut to a box (Sutherland–Hodgman); stretches along the box's edges are off the drawn frame. */
function clipRing(ring: Position[], [w, s, e, n]: Box): Position[] {
  const edges: [(p: Position) => boolean, (a: Position, b: Position) => Position][] = [
    [(p) => p[0] >= w, (a, b) => [w, a[1] + ((b[1] - a[1]) * (w - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= e, (a, b) => [e, a[1] + ((b[1] - a[1]) * (e - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= s, (a, b) => [a[0] + ((b[0] - a[0]) * (s - a[1])) / (b[1] - a[1]), s]],
    [(p) => p[1] <= n, (a, b) => [a[0] + ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]), n]],
  ];
  let out = ring.slice(0, -1);
  for (const [inside, cross] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[(i + input.length - 1) % input.length];
      const b = input[i];
      if (inside(b)) {
        if (!inside(a)) out.push(cross(a, b));
        out.push(b);
      } else if (inside(a)) out.push(cross(a, b));
    }
    if (!out.length) return [];
  }
  return out.length >= 3 ? [...out, out[0]] : [];
}

/** A line cut to a box: the runs inside it, each with a point beyond the edge so it leaves the frame. */
function clipLine(line: Position[], [w, s, e, n]: Box): Position[][] {
  const shift = e > 180 && Math.max(...line.map((p) => p[0])) < w;
  const pts = shift ? line.map(([x, y]) => [x + 360, y]) : line;
  const inside = (p: Position | undefined) => !!p && p[0] >= w && p[0] <= e && p[1] >= s && p[1] <= n;
  const out: Position[][] = [];
  let run: Position[] = [];
  pts.forEach((p, i) => {
    if (inside(p) || inside(pts[i - 1]) || inside(pts[i + 1])) run.push(p);
    else {
      if (run.length > 1) out.push(run);
      run = [];
    }
  });
  if (run.length > 1) out.push(run);
  return out;
}

/** A geometry cut to a box; rings lying wholly west of it move a turn east when the box crosses the date line. */
function clip(g: Geometry, box: Box): MultiPolygon | null {
  const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  const out: Position[][][] = [];
  for (const rings of polys) {
    const cut = rings
      .map((r) => {
        const shift = box[2] > 180 && Math.max(...r.map((p) => p[0])) < box[0];
        return clipRing(shift ? r.map(([x, y]) => [x + 360, y]) : r, box);
      });
    if (cut[0]?.length) out.push(cut.filter((r) => r.length));
  }
  return out.length ? { type: "MultiPolygon", coordinates: out } : null;
}

/**
 * Features as a topology simplified for a frame `span` degrees across, `closer` times magnified (the detail
 * files), written on a grid of about a tenth of a printed pixel (small numbers: a third of the size).
 */
function simplified(objects: Record<string, FeatureCollection>, span: number, closer = 1): Topology {
  const topo = presimplify(topology(objects, 1e5) as never, sphericalTriangleArea);
  return quantize(simplify(topo, weightFor(span / closer)) as never, 1e4 * closer) as Topology;
}

// ── Countries ───────────────────────────────────────────────
const countries = read("ne_10m_admin_0_countries_ukr.geojson") as FeatureCollection<Geometry, Record<string, string>>;
const MERGE_INTO: Record<string, string> = { SAH: "MAR", TWN: "CHN" };
const iso2 = (p: Record<string, string>) => (p.ISO_A2 && p.ISO_A2 !== "-99" ? p.ISO_A2 : p.ISO_A2_EH && p.ISO_A2_EH !== "-99" ? p.ISO_A2_EH : p.ADM0_A3);
for (const f of countries.features) {
  f.geometry = rewind(f.geometry);
  f.properties.__group = MERGE_INTO[f.properties.ADM0_A3] ?? f.properties.ADM0_A3;
}
await fetchLabels(countries.features.map((f) => f.properties.WIKIDATAID));

// Merge each group (a country and what joins it) into one geometry through a topology.
const raw = topology({ c: countries }) as Topology;
const rawGeoms = (raw.objects.c as { geometries: unknown[] }).geometries;
const groups = new Map<string, unknown[]>();
rawGeoms.forEach((g, i) => {
  const p = countries.features[i].properties;
  if (!groups.has(p.__group)) groups.set(p.__group, []);
  groups.get(p.__group)!.push(g);
});
type Country = Feature<MultiPolygon, { n: Names; c: string; a3: string }> & { id: string };
const merged: Country[] = [];
const usedIds = new Set<string>();
// Sovereign countries claim their two-letter code first; a territory sharing it keeps its three-letter one.
const typeOf = (g: string) => countries.features.find((f) => f.properties.ADM0_A3 === g)?.properties.TYPE ?? "";
const order = [...groups.keys()].sort((a, b) => Number(!/Sovereign|Country/.test(typeOf(a))) - Number(!/Sovereign|Country/.test(typeOf(b))));
for (const group of order) {
  const main = countries.features.find((f) => f.properties.ADM0_A3 === group) ?? countries.features.find((f) => f.properties.__group === group)!;
  const p = main.properties;
  let id = iso2(p);
  if (usedIds.has(id)) id = p.ADM0_A3;
  usedIds.add(id);
  merged.push({
    type: "Feature",
    id,
    properties: { n: names(p.WIKIDATAID, p.NAME_EN ?? p.NAME, p.NAME_RU), c: p.CONTINENT, a3: p.ADM0_A3 },
    geometry: merge(raw as never, groups.get(group) as never) as MultiPolygon,
  });
}
const inverted = merged.filter((f) => geoArea(f) > 2 * Math.PI).map((f) => f.id);
if (inverted.length) throw new Error(`inverted: ${inverted}`);

const world = simplified({ countries: { type: "FeatureCollection", features: merged } }, 360);
console.log("world.json", (write("world.json", world) / 1024).toFixed(0), "KB,", merged.length, "countries");

/** The box a view's frames may show: the area, widened to the frame's shape (480 wide, 220–540 high), with room to spare. */
function frameBox([w, s, e, n]: Box): Box {
  const cos = Math.max(0.25, Math.cos((((s + n) / 2) * Math.PI) / 180));
  const halfLon = Math.max((e - w) / 2, (n - s) / 2 / cos / 0.85);
  const halfLat = Math.max((n - s) / 2, ((e - w) / 2) * cos * 0.5);
  const cx = (w + e) / 2;
  const cy = (s + n) / 2;
  return [cx - halfLon * 1.3 - 1.5, Math.max(-89.9, cy - halfLat * 1.3 - 1.5), cx + halfLon * 1.3 + 1.5, Math.min(89.9, cy + halfLat * 1.3 + 1.5)];
}
const spanOf = ([w, s, e, n]: Box) => Math.max((e - w) * Math.max(0.25, Math.cos((((s + n) / 2) * Math.PI) / 180)), n - s);

const views: [string, Box][] = [
  ...Object.entries(MAP_AREAS).filter(([, a]) => a.bbox).map(([k, a]) => [k, a.bbox!] as [string, Box]),
  ...merged.filter((c) => c.id !== "AQ").map((c) => [c.id, COUNTRY_VIEW[c.id] ?? boundsOf(mainland(c.geometry))] as [string, Box]),
];
let total = 0;
let detailTotal = 0;
const spans: Record<string, number> = {};
const frames: Record<string, Box> = {};
for (const [name, focus] of views) {
  const box = (frames[name] = frameBox(focus));
  spans[name] = spanOf(box);
  const features = merged.flatMap((c) => {
    const g = clip(c.geometry, box);
    return g ? [{ ...c, geometry: g }] : [];
  });
  total += write(`views/${name}.json`, simplified({ countries: { type: "FeatureCollection", features } }, spans[name]));
  detailTotal += write(`views/${name}@${DETAIL}.json`, simplified({ countries: { type: "FeatureCollection", features } }, spans[name], DETAIL));
}
console.log("views:", views.length, "files,", (total / 1024 / 1024).toFixed(1), "MB; closer:", (detailTotal / 1024 / 1024).toFixed(1), "MB");

// ── Regions (admin-1) ─────────────────────────────────────────
/**
 * Hand corrections, by type|ISO code|Natural Earth name: names, and ids by ISO 3166-2. Natural Earth
 * labels Laçın district as a second "Lankaran" under Lənkəran's code (AZ-LAN, at 46.4°E 39.7°N), gives
 * the Lənkəran, Şəki and Yevlax districts their cities' codes and leaves them without Wikidata ids.
 */
const OVERRIDES: Record<string, { n?: Names; id?: string }> = {
  "District|AZ-LAN|Lankaran": { id: "AZ-LAC", n: { az: "Laçın rayonu", ru: "Лачинский район", en: "Lachin District" } },
  "District|AZ-LA|Lankaran": { id: "AZ-LAN", n: { az: "Lənkəran rayonu", ru: "Ленкоранский район", en: "Lankaran District" } },
  "Municipality|AZ-LA|Lankaran": { id: "AZ-LA", n: { az: "Lənkəran", ru: "Ленкорань", en: "Lankaran" } },
  "District|AZ-SA|Şəki": { id: "AZ-SAK", n: { az: "Şəki rayonu", ru: "Шекинский район", en: "Shaki District" } },
  "Municipality|AZ-SA|Şəki": { id: "AZ-SA", n: { az: "Şəki", ru: "Шеки", en: "Shaki" } },
  "District|AZ-YEV|Yevlakh Rayon": { id: "AZ-YEV" },
  "Municipality|AZ-YEV|Yevlakh": { id: "AZ-YE" },
  "District|AZ-SUS|Şuşa": { n: { az: "Şuşa rayonu", ru: "Шушинский район", en: "Shusha District" } },
  "Municipality|AZ-X01~|Şuşa": { n: { az: "Şuşa", ru: "Шуша", en: "Shusha" } },
  // Elsewhere a region and its namesake city or neighbour share one Wikidata id.
  "Region|UA-32|Kiev": { n: { az: "Kiyev vilayəti", ru: "Киевская область", en: "Kyiv Oblast" } },
  "Territory|RU-ALT|Altay": { n: { az: "Altay diyarı", ru: "Алтайский край", en: "Altai Krai" } },
  "Federal District|US-DC|District of Columbia": { n: { az: "Kolumbiya dairəsi", ru: "Округ Колумбия", en: "District of Columbia" } },
};

const admin1 = read("ne_10m_admin_1_states_provinces.geojson") as FeatureCollection<Geometry, Record<string, string>>;
const owner1 = (p: Record<string, string>) => {
  // Crimea and Sevastopol are Ukraine's; Western Sahara joins Morocco, Taiwan China.
  if (p.adm0_a3 === "RUS" && /Crimea|Sevastopol/.test(p.name_en ?? p.name ?? "")) return "UKR";
  return MERGE_INTO[p.adm0_a3] ?? p.adm0_a3;
};
await fetchLabels(admin1.features.map((f) => f.properties.wikidataid));
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Every unit's id and names, for the backend (FigureSpec checks ids; the AI's place names are matched to them). */
const unitList: { areas: Record<string, Names>; countries: Record<string, Names>; regions: Record<string, Record<string, Names>> } = {
  areas: Object.fromEntries(Object.entries(MAP_AREAS).map(([k, a]) => [k, a.n])),
  countries: Object.fromEntries(merged.filter((c) => c.id !== "AQ").map((c) => [c.id, c.properties.n])),
  regions: {},
};
for (const code of REGION_COUNTRIES) {
  const a3 = A3[code];
  // Nameless specks (a Russian islet) have nothing to ask about.
  const own = admin1.features.filter((f) => owner1(f.properties) === a3 && (f.properties.name || f.properties.name_en));
  const isoOf = (p: Record<string, string>) => (p.iso_3166_2 && p.iso_3166_2 !== "-99" && !p.iso_3166_2.endsWith("~") ? p.iso_3166_2 : null);
  const isoCount: Record<string, number> = {};
  for (const f of own) {
    const iso = isoOf(f.properties);
    if (iso) isoCount[iso] = (isoCount[iso] ?? 0) + 1;
  }
  const feats = own.map((f) => {
    const p = f.properties;
    const fix = OVERRIDES[`${p.type_en}|${p.iso_3166_2}|${p.name}`];
    const n = fix?.n ?? names(p.wikidataid, p.name_en ?? p.name, p.name_ru);
    const iso = isoOf(p);
    // Saved figures name regions by id, so it must not change when the data is rebuilt: the ISO code, with the name where codes repeat or are missing.
    const id = fix?.id ?? (iso && isoCount[iso] === 1 ? iso : `${iso ?? code}:${slug(n.en ?? p.name ?? p.adm1_code)}`);
    return { type: "Feature" as const, id, properties: { n, t: p.type_en ?? "" }, geometry: rewind(f.geometry) };
  });
  const ids = new Set<string>();
  for (const f of feats) {
    if (ids.has(f.id)) throw new Error(`duplicate region id ${f.id}`);
    ids.add(f.id);
  }
  const bad = feats.filter((f) => geoArea(f) > 2 * Math.PI).map((f) => f.id);
  if (bad.length) throw new Error(`inverted regions: ${bad}`);
  unitList.regions[code] = Object.fromEntries(feats.map((f) => [f.id, f.properties.n]));

  // Groups of regions (Azerbaijan's economic regions), each its members dissolved into one.
  const groups = REGION_GROUPS[code];
  if (groups) {
    const all = topology({ r: { type: "FeatureCollection", features: feats } } as never) as Topology;
    const geoms = (all.objects.r as { geometries: { id?: string | number }[] }).geometries;
    const covered = groups.flatMap((g) => g.members);
    const missing = feats.map((f) => f.id).filter((id) => !covered.includes(id));
    const unknown = covered.filter((id) => !ids.has(id));
    if (missing.length || unknown.length || new Set(covered).size !== covered.length) throw new Error(`${code} groups: missing ${missing}, unknown ${unknown}`);
    const grouped = groups.map((g) => ({
      type: "Feature" as const,
      id: g.id,
      properties: { n: g.n, t: "Group" },
      geometry: merge(all as never, geoms.filter((x) => g.members.includes(String(x.id))) as never) as MultiPolygon,
    }));
    unitList.regions[`${code}-economic`] = Object.fromEntries(grouped.map((f) => [f.id, f.properties.n]));
    const gsize = write(`regions/${code}-economic.json`, simplified({ regions: { type: "FeatureCollection", features: grouped } }, spans[code]));
    write(`regions/${code}-economic@${DETAIL}.json`, simplified({ regions: { type: "FeatureCollection", features: grouped } }, spans[code], DETAIL));
    console.log(`regions/${code}-economic.json`, (gsize / 1024).toFixed(0), "KB,", grouped.length, "groups");
  }
  const size = write(`regions/${code}.json`, simplified({ regions: { type: "FeatureCollection", features: feats } }, spans[code]));
  const dsize = write(`regions/${code}@${DETAIL}.json`, simplified({ regions: { type: "FeatureCollection", features: feats } }, spans[code], DETAIL));
  console.log(`regions/${code}.json`, (size / 1024).toFixed(0), "KB,", feats.length, "regions; closer", (dsize / 1024).toFixed(0), "KB");
}

const BACKEND = path.join(path.dirname(new URL(import.meta.url).pathname), "../../backend/resources/maps");
mkdirSync(BACKEND, { recursive: true });
writeFileSync(path.join(BACKEND, "units.json"), JSON.stringify(unitList));
console.log("backend units.json", (JSON.stringify(unitList).length / 1024).toFixed(0), "KB");

// ── Rivers, lakes, cities ─────────────────────────────────────
type WaterProps = Record<string, string & number>;
const rivers50 = read("ne_50m_rivers_lake_centerlines.geojson") as FeatureCollection<Geometry, WaterProps>;
const lakes50 = read("ne_50m_lakes.geojson") as FeatureCollection<Geometry, WaterProps>;
const rivers10 = read("ne_10m_rivers_lake_centerlines.geojson") as FeatureCollection<Geometry, WaterProps>;
const lakes10 = read("ne_10m_lakes.geojson") as FeatureCollection<Geometry, WaterProps>;
const places = read("ne_10m_populated_places.geojson") as FeatureCollection<Geometry, Record<string, string & number>>;
const regionA3 = new Set(Object.values(A3));
const keptPlaces = places.features.filter((f) => {
  const p = f.properties;
  return p.FEATURECLA === "Admin-0 capital" || p.POP_MAX >= 1_000_000 || (p.FEATURECLA === "Admin-1 capital" && regionA3.has(p.ADM0_A3));
});
/**
 * Azerbaijan's towns, which Natural Earth has few of: every rayon's centre and every city, from
 * Wikidata (each region's "capital", P36, and its coordinates, P625).
 */
const CLAIMS = path.join(SRC, "wikidata-claims.json");
const claims: Record<string, { capital?: string; at?: [number, number] }> = existsSync(CLAIMS) ? JSON.parse(readFileSync(CLAIMS, "utf8")) : {};
type Claim = { mainsnak?: { datavalue?: { value?: { id?: string; latitude?: number; longitude?: number } } } };
async function fetchClaims(ids: string[]) {
  const todo = [...new Set(ids.filter((id) => /^Q\d+$/.test(id) && !claims[id]))];
  for (let i = 0; i < todo.length; i += 50) {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${todo.slice(i, i + 50).join("|")}&props=claims&format=json`;
    const j = (await (await fetch(url, { headers: { "User-Agent": "Jabish map builder (rashid.artoghrul@gmail.com)" } })).json()) as { entities?: Record<string, { claims?: Record<string, Claim[]> }> };
    for (const [id, e] of Object.entries(j.entities ?? {})) {
      const cap = e.claims?.P36?.[0]?.mainsnak?.datavalue?.value?.id;
      const c = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
      claims[id] = { capital: cap, at: c?.longitude !== undefined ? [c.longitude, c.latitude!] : undefined };
    }
  }
  writeFileSync(CLAIMS, JSON.stringify(claims));
}
const azRegions = admin1.features.filter((f) => owner1(f.properties) === "AZE" && f.properties.wikidataid);
await fetchClaims(azRegions.map((f) => f.properties.wikidataid));
/** Places put right by hand: another Wikidata item, or the country they are in. */
const PLACE_FIX: Record<string, { wd?: string; country?: string }> = {
  Q31583: { country: "AM" }, // Kapan: Natural Earth lists Syunik's capital under Azerbaijan, a little east of where it is
  Q1888054: { country: "AZ" }, // Heydərabad, Sədərək's centre: Wikidata's point lies on the border
  Q388960: { wd: "Q158903" }, // Şuşa: Natural Earth's city links the district; the town is Q158903
};
// A city (a municipality) is its own place; a rayon's is its capital.
const azTowns = [
  ...new Set([
    // Xankəndi, whose region in Natural Earth carries no Wikidata id.
    "Q129352",
    ...azRegions.map((f) => {
      const id = f.properties.type_en === "Municipality" ? f.properties.wikidataid : (claims[f.properties.wikidataid]?.capital ?? "");
      return PLACE_FIX[id]?.wd ?? id;
    }),
  ]),
].filter(Boolean);
await fetchClaims(azTowns);
await fetchLabels(azTowns);
await fetchLabels([...rivers50.features, ...lakes50.features, ...lakes10.features].map((f) => f.properties.wikidataid).concat(keptPlaces.map((f) => f.properties.WIKIDATAID)));

/** Rivers Natural Earth's 10m edition names in English only: Azerbaijan's own by hand. */
const RIVER_NAMES: Record<string, Names> = {
  Kura: { az: "Kür", ru: "Кура", en: "Kura" },
  Aras: { az: "Araz", ru: "Аракс", en: "Aras" },
  Samur: { az: "Samur", ru: "Самур", en: "Samur" },
};
/** A river or lake for the map: its names and a river's rank (0 the greatest; drawn wider). */
const waterFeature = (f: Feature<Geometry, WaterProps>, river: boolean): Feature => {
  const p = f.properties;
  const en = p.name_en ?? p.name ?? "";
  const n = RIVER_NAMES[en] ?? names(p.wikidataid, en, p.name_ru);
  return { type: "Feature", properties: river ? { n, r: p.scalerank ?? 9 } : { n }, geometry: river ? f.geometry : rewind(f.geometry) };
};
/** The least important river a view of `span` degrees still shows: the world's greatest, a country's main ones. */
const riverRank = (span: number) => Math.min(10, 4 + Math.floor(Math.log2(360 / span)));
const waterTopo = (riverList: Feature[], lakeList: Feature[], span: number, closer = 1) =>
  simplified({ rivers: { type: "FeatureCollection", features: riverList }, lakes: { type: "FeatureCollection", features: lakeList } }, span, closer);

// The world map: the major rivers and lakes of the 50m edition.
const worldWater = waterTopo(
  rivers50.features.filter((f) => (f.properties.scalerank ?? 9) <= 5).map((f) => waterFeature(f, true)),
  lakes50.features.map((f) => waterFeature(f, false)),
  360,
);
console.log("water.json", (write("water.json", worldWater) / 1024).toFixed(0), "KB");

// Every view: the 10m edition, cut to its box, simplified like its borders.
const riversAll = rivers10.features.map((f) => waterFeature(f, true));
const lakesAll = lakes10.features.map((f) => waterFeature(f, false));
let waterTotal = 0;
let waterDetail = 0;
for (const [name] of views) {
  const box = frames[name];
  const rank = riverRank(spans[name]);
  const riverList = riversAll.flatMap((f) => {
    if ((f.properties as { r: number }).r > rank) return [];
    const g = f.geometry;
    const lines = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [];
    const cut = lines.flatMap((l) => clipLine(l, box));
    return cut.length ? [{ ...f, geometry: { type: "MultiLineString", coordinates: cut } as Geometry }] : [];
  });
  const lakeList = lakesAll.flatMap((f, i) => {
    if ((lakes10.features[i].properties.scalerank ?? 9) > rank) return [];
    const g = clip(f.geometry, box);
    return g ? [{ ...f, geometry: g }] : [];
  });
  // A lake a few pixels across is a speck, not a lake.
  const visible = (closer: number) => lakeList.filter((f) => geoArea(f) > 30 * weightFor(spans[name] / closer));
  waterTotal += write(`water/${name}.json`, waterTopo(riverList, visible(1), spans[name]));
  waterDetail += write(`water/${name}@${DETAIL}.json`, waterTopo(riverList, visible(DETAIL), spans[name], DETAIL));
}
console.log("water:", views.length, "files,", (waterTotal / 1024 / 1024).toFixed(1), "MB; closer:", (waterDetail / 1024 / 1024).toFixed(1), "MB");
console.log("spans", JSON.stringify(Object.fromEntries(["AZ", "caucasus", "europe", "RU", "asia"].map((k) => [k, Math.round(spans[k]), riverRank(spans[k])]))));

/** The country a point lies in, by the borders drawn (not Natural Earth's own field: it puts Kapan in Azerbaijan). */
const boxes = merged.map((m) => ({ m, b: geoBounds(m) }));
const countryAt = (lon: number, lat: number) =>
  boxes.find(({ m, b: [[w, s], [e, n]] }) => lat >= s && lat <= n && (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e) && geoContains(m, [lon, lat]))?.m.id;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const seen = new Set<string>();
const cities = [
  ...keptPlaces.map((f) => {
    const p = f.properties;
    seen.add(p.WIKIDATAID);
    return { wd: p.WIKIDATAID, n: names(p.WIKIDATAID, p.NAME_EN ?? p.NAME), x: r3(p.LONGITUDE), y: r3(p.LATITUDE), cap: p.FEATURECLA === "Admin-0 capital" ? 1 : 0, home: iso2(p as never) };
  }),
  ...azTowns
    .filter((id) => !seen.has(id) && claims[id]?.at && labels[id]?.en)
    .map((id) => ({ wd: id, n: names(id, labels[id]!.en!), x: r3(claims[id].at![0]), y: r3(claims[id].at![1]), cap: 0, home: "AZ" })),
].flatMap(({ wd, home, ...c }) => {
  // On a coast the point may fall just in the sea: then the country it is listed under.
  const country = PLACE_FIX[wd]?.country ?? countryAt(c.x, c.y) ?? (usedIds.has(home) ? home : undefined);
  if (!country) console.log("no country for", wd, c.n.en);
  return country ? [{ ...c, c: country }] : [];
});
write("cities.json", cities);
console.log("cities.json", cities.length, "places");
