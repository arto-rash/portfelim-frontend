import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { FeatureCollection, Geometry } from "geojson";
import { clampZoom, loadMap, loadMapZoom, mapColours, mapNeighbours, mapPoint, mapUnitAt, mapUnitAtLonLat, mapUnits, mapViewZoom, mapZoomView, renderMap, setMapSource } from "./map";
import type { MapFigure } from "./types";

const MAPS = path.join(import.meta.dirname, "../../public/maps");
setMapSource({
  json: async (f) => JSON.parse(readFileSync(path.join(MAPS, f), "utf8")),
  tile: async (f) => `data:image/jpeg;base64,${readFileSync(path.join(MAPS, "relief", f)).toString("base64")}`,
});

const map = (area: string, extra: Partial<MapFigure> = {}): MapFigure => ({ v: 1, kind: "map", area, ...extra });
async function owner(area: string, lon: number, lat: number) {
  const fig = map(area);
  await loadMap(fig);
  return mapUnitAtLonLat(fig, lon, lat);
}

test("borders follow Azerbaijan's official position", async () => {
  for (const area of ["world", "europe", "caucasus"]) {
    assert.equal(await owner(area, 46.75, 39.82), "AZ", `Xankəndi on the ${area} map`);
    assert.equal(await owner(area, 46.76, 39.76), "AZ", `Şuşa on the ${area} map`);
  }
  assert.equal(await owner("world", 34.1, 44.95), "UA"); // Crimea
  assert.equal(await owner("europe", 33.53, 44.6), "UA"); // Sevastopol
  assert.equal(await owner("europe", 33.36, 35.19), "CY"); // North Nicosia
  assert.equal(await owner("europe", 21.16, 42.66), "RS"); // Pristina
  assert.equal(await owner("world", -13.2, 27.15), "MA"); // Laayoune
  assert.equal(await owner("asia", 121.0, 23.8), "CN"); // Taiwan
  assert.equal(await owner("caucasus", 41.0, 43.0), "GE"); // Sukhumi
  assert.equal(await owner("caucasus", 43.96, 42.23), "GE"); // Tskhinvali
});

test("Karabakh's districts are Azerbaijan's regions, and Crimea is Ukraine's", async () => {
  const az = map("AZ", { detail: "regions" });
  await loadMap(az);
  assert.equal(mapUnitAtLonLat(az, 46.66, 39.69), "AZ-SUS");
  assert.equal(mapUnitAtLonLat(az, 46.4, 39.66), "AZ-LAC");
  assert.equal(mapUnitAtLonLat(az, 49.87, 40.41), "AZ-BA");
  const ua = map("UA", { detail: "regions" });
  await loadMap(ua);
  assert.match(mapUnitAtLonLat(ua, 34.1, 44.95) ?? "", /^UA-43/);
});

test("every region has its own id and an Azerbaijani name", async () => {
  const az = map("AZ", { detail: "regions" });
  await loadMap(az);
  const units = mapUnits(az);
  assert.equal(units.length, 78);
  assert.equal(new Set(units.map((u) => u.id)).size, 78);
  assert.equal(new Set(units.map((u) => u.name)).size, 78);
  for (const name of ["Laçın rayonu", "Lənkəran rayonu", "Lənkəran", "Şəki rayonu", "Şəki", "Şuşa rayonu", "Xankəndi", "Naxçıvan"]) assert.ok(units.some((u) => u.name === name), name);
});

test("no two neighbours share a colour on a political map", async () => {
  for (const fig of [map("world"), map("europe"), map("AZ", { detail: "regions" }), map("RU", { detail: "regions" }), map("US", { detail: "regions" })]) {
    await loadMap(fig);
    const colours = mapColours(fig);
    for (const [id, near] of mapNeighbours(fig)) for (const n of near) if (n !== id) assert.notEqual(colours.get(id), colours.get(n), `${fig.area}: ${id} and ${n}`);
  }
});

test("a click on the drawn map finds the place under it", async () => {
  const az = map("AZ", { detail: "regions" });
  await loadMap(az);
  const [x, y] = mapPoint(az, 47.18, 41.2)!;
  assert.equal(mapUnitAt(az, x, y), "AZ-SA");
});

test("a blank map shows its numbers and never a name", async () => {
  const fig = map("AZ", { detail: "regions", style: "blank", numbered: [{ id: "AZ-SUS", n: 1 }, { id: "AZ-QAB", n: 2 }, { id: "AZ-LAC", n: 3 }] });
  await loadMap(fig);
  const { svg } = renderMap(fig)!;
  for (const n of ["1", "2", "3"]) assert.ok(svg.includes(`text-anchor="middle" fill="#1f2937">${n}</text>`), n);
  assert.ok(!svg.includes("Şuşa") && !svg.includes("Laçın"));
});

test("a physical map lays the relief under the land, the world as one image of the right shape", async () => {
  const fig = map("world", { style: "physical" });
  await loadMap(fig);
  const { svg } = renderMap(fig)!;
  const images = [...svg.matchAll(/<image href="data:image\/jpeg;base64,[^"]+" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)];
  assert.ok(images.length >= 1);
  for (const m of images) assert.ok(Math.abs(Number(m[3]) / Number(m[4]) - 2) < 0.01);
  const az = map("AZ", { style: "physical" });
  await loadMap(az);
  assert.ok((renderMap(az)!.svg.match(/<image /g) ?? []).length >= 2);
});

test("every country and area has its own map", async () => {
  for (const area of ["europe", "asia", "africa", "north_america", "south_america", "oceania", "caucasus", "central_asia", "middle_east", "AZ", "TR", "RU", "US", "FR", "JP", "CL", "NZ", "FJ"]) {
    const fig = map(area, { names: true });
    await loadMap(fig);
    const r = renderMap(fig);
    assert.ok(r && r.height >= 220 && r.height <= 540, area);
    assert.ok(r!.svg.includes('stroke="#1f2937"') || area.length > 2, `${area} outlined`);
  }
});

test("a closer look draws the map again: more names, the same places under the pointer", async () => {
  const fig = map("AZ", { detail: "regions", names: true });
  await loadMap(fig);
  const names = (svg: string) => (svg.match(/<text/g) ?? []).length;
  const whole = renderMap(fig)!;
  // Four times closer, on Absheron (around Baku).
  const [bx, by] = mapPoint(fig, 49.87, 40.41)!;
  const zoom = { k: 4, x: bx - whole.width / 8, y: by - whole.height / 8 };
  const close = renderMap(fig, zoom)!;
  assert.equal(close.width, whole.width);
  assert.ok(names(close.svg) > 3, "names inside the closer view");
  const [zx, zy] = mapPoint(fig, 49.87, 40.41, zoom)!;
  assert.ok(Math.abs(zx - whole.width / 2) < 1 && Math.abs(zy - whole.height / 2) < 1, "Baku sits in the middle");
  assert.equal(mapUnitAt(fig, zx, zy, zoom), mapUnitAtLonLat(fig, 49.87, 40.41));
  // Small rayons too small to name on the whole map get their names closer up.
  const sumgayit = /Sumqayıt/;
  assert.ok(!sumgayit.test(whole.svg) && sumgayit.test(close.svg), "Sumqayıt named only up close");
  const t0 = performance.now();
  for (let i = 0; i < 5; i++) renderMap(fig, { ...zoom, k: 4 + i * 0.1 });
  console.log(`zoomed redraw ${((performance.now() - t0) / 5).toFixed(1)} ms`);
});

test("a country's water has its own main rivers and lakes, drawn smoothly", () => {
  const topo = JSON.parse(readFileSync(path.join(MAPS, "water/AZ.json"), "utf8")) as Topology;
  const of = (object: string) => (feature(topo, topo.objects[object] as GeometryCollection) as FeatureCollection).features;
  const rivers = of("rivers").map((f) => (f.properties as { n: { az: string; en: string } }).n);
  for (const [az, en] of [["Kür", "Kura"], ["Araz", "Aras"]]) assert.ok(rivers.some((n) => n.az === az && n.en === en), en);
  const lake = (en: RegExp) => of("lakes").find((f) => en.test((f.properties as { n: { en: string } }).n.en));
  for (const name of [/Mingachevir|Mingəçevir|Mingevir/, /Sevan/]) assert.ok(lake(name), String(name));
  // Lake Sevan was a five-point outline in the old world-wide file.
  const points = (g: Geometry) => (g.type === "Polygon" ? g.coordinates.flat().length : g.type === "MultiPolygon" ? g.coordinates.flat(2).length : 0);
  assert.ok(points(lake(/Sevan/)!.geometry) >= 25, `Sevan: ${points(lake(/Sevan/)!.geometry)} points`);
});

test("without borders only the land's outline is drawn, and the colours still touch", async () => {
  for (const fig of [map("europe", { borders: false }), map("AZ", { detail: "regions", borders: false }), map("caucasus", { style: "blank", borders: false })]) {
    await loadMap(fig);
    const { svg } = renderMap(fig)!;
    assert.ok(!/stroke="#6b7280" stroke-width="0\.(6|45)"/.test(svg), `${fig.area}: no borders`);
    assert.ok(!svg.includes('stroke="#1f2937" stroke-width="1.'), `${fig.area}: no outline of the area`);
    assert.ok(svg.includes('stroke="#6b7280" stroke-width="0.7"'), `${fig.area}: the coast`);
  }
  const withBorders = renderMap(map("europe"))!.svg;
  assert.ok(withBorders.includes('stroke="#6b7280" stroke-width="0.6"'));
});

test("zoomed in, the map is drawn from its detail files once they are in", async () => {
  const fig = map("caucasus", { lakes: true, rivers: true });
  await loadMap(fig);
  const whole = renderMap(fig)!;
  const [x, y] = mapPoint(fig, 45.3, 40.3)!;
  const zoom = { k: 4, x: x - whole.width / 8, y: y - whole.height / 8 };
  const plain = renderMap(fig, zoom)!.svg;
  await loadMapZoom(fig, zoom);
  const fine = renderMap(fig, zoom)!.svg;
  const vertices = (svg: string) => (svg.match(/[LM]/g) ?? []).length;
  assert.ok(vertices(fine) > vertices(plain) * 1.5, `${vertices(plain)} → ${vertices(fine)} points`);
  // The whole map still draws from the plain files.
  assert.equal(renderMap(fig)!.svg, whole.svg);
});

test("zoomed out, a country's map shows the world around it, named where there is room", async () => {
  const fig = map("AZ", { names: true });
  await loadMap(fig);
  const whole = renderMap(fig)!;
  assert.ok(!whole.svg.includes("Ukrayna") && !whole.svg.includes("clip-rule"), "the whole map stays as it was");
  // As far out as it goes: about a continent across, Azerbaijan still in the middle of it.
  const out = clampZoom(fig, { k: 0.01, x: -5000, y: -5000 });
  assert.equal(out.k, 1 / 8);
  const [cx, cy] = mapPoint(fig, 47.5, 40.2, out)!;
  assert.ok(cx > 0 && cx < whole.width && cy > 0 && cy < whole.height, "Azerbaijan in view");
  await loadMapZoom(fig, out);
  const far = renderMap(fig, out)!.svg;
  for (const name of ["Ukrayna", "Suriya", "Rusiya"]) assert.ok(far.includes(`>${name}</text>`), name);
  // A neighbour far outside the area is found under the pointer on a map by countries; on one by regions, nothing is.
  const [ux, uy] = mapPoint(fig, 31, 49, out)!;
  assert.equal(mapUnitAt(fig, ux, uy, out), "UA");
  const regions = map("AZ", { detail: "regions" });
  await loadMap(regions);
  assert.equal(mapUnitAt(regions, ux, uy, out), null);
  // The world map itself does not zoom out.
  await loadMap(map("world"));
  assert.equal(clampZoom(map("world"), { k: 0.2, x: 0, y: 0 }).k, 1);
});

test("a whole map whose frame shows more than its data draws the world there, not the data's cut edge", async () => {
  // Europe's conic frame reaches past 58° E at its top corners: Russia stopped there in a straight line, open sea beyond.
  const europe = map("europe");
  await loadMap(europe);
  assert.ok(renderMap(europe)!.svg.includes("clip-rule"), "the world drawn around the area's data");
  const az = map("AZ");
  await loadMap(az);
  assert.ok(!renderMap(az)!.svg.includes("clip-rule"), "a frame inside its data draws nothing more");
});

test("a saved view round-trips and is where every drawing of the map starts", async () => {
  const fig = map("AZ", { detail: "regions", names: true });
  await loadMap(fig);
  assert.equal(mapZoomView(fig, { k: 1, x: 0, y: 0 }), undefined, "the whole map saves no view");
  assert.equal(mapZoomView(fig, { k: 1.005, x: 0.3, y: -0.2 }), undefined, "nor a hair off it");
  const zoom = clampZoom(fig, { k: 0.4, x: -300, y: -200 });
  const view = mapZoomView(fig, zoom)!;
  assert.deepEqual(Object.keys(view).sort(), ["k", "lat", "lon"]);
  assert.equal(view.k, 0.4);
  assert.ok(Number.isInteger(view.lon * 1000) || Math.abs(view.lon * 1000 - Math.round(view.lon * 1000)) < 1e-6, "rounded");
  const saved = { ...fig, view };
  await loadMap(saved);
  const again = mapViewZoom(saved);
  assert.ok(Math.abs(again.k - zoom.k) < 1e-9 && Math.abs(again.x - zoom.x) < 0.5 && Math.abs(again.y - zoom.y) < 0.5, "the same view back");
  assert.deepEqual(mapZoomView(saved, again), view, "and the same view saved again");
  assert.equal(renderMap(saved)!.svg, renderMap(saved, again)!.svg, "drawn the same with or without the zoom");
  assert.notEqual(renderMap(saved)!.svg, renderMap(fig)!.svg);
});

test("capitals: every one in the frame, a country's own, named where they fit, none when off", async () => {
  const circles = (svg: string) => (svg.match(/<circle /g) ?? []).length;
  const texts = (svg: string) =>
    [...svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)" [^>]*font-size="9" text-anchor="(\w+)" fill="#[0-9a-f]+">([^<]*)<\/text>/g)].map((m) => ({ x: +m[1], y: +m[2], anchor: m[3], text: m[4] }));
  const capitals = async (fig: MapFigure) => {
    await loadMap(fig);
    const on = renderMap(fig)!.svg;
    const off = renderMap({ ...fig, capitals: undefined })!.svg;
    return { svg: on, marks: (circles(on) - circles(off)) / 2, off };
  };

  const world = await capitals(map("world", { capitals: "dots" }));
  assert.ok(world.marks > 150, `world: ${world.marks} capitals`);
  assert.equal(texts(world.svg).length, 0, "dots only: no names");
  assert.ok(!world.off.includes('r="1.17"'), "off: no capitals");

  const europe = await capitals(map("europe", { capitals: "names" }));
  assert.ok(europe.marks > 30 && europe.marks < 80, `europe: ${europe.marks} capitals`);
  const names = texts(europe.svg).map((t) => t.text);
  for (const city of ["Paris", "Berlin", "Madrid"]) assert.ok(names.includes(city), `${city} named`);
  // Names that do not fit are left out, never drawn over one another.
  const boxes = texts(europe.svg).map(({ x, y, anchor, text }) => {
    const w = [...text].length * 9 * 0.6;
    const x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
    return { x0, x1: x0 + w, y0: y - 9 * 0.85, y1: y + 9 * 0.25, text };
  });
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1)) assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `${a.text} overlaps ${b.text}`);
  // Closer up, more of them are named.
  const close = renderMap(map("europe", { capitals: "names" }), { k: 3, x: 160, y: 120 })!.svg;
  assert.ok(texts(close).length > 0);

  const az = await capitals(map("AZ", { detail: "regions", capitals: "names" }));
  assert.equal(az.marks, 1, "a country's map: its own capital");
  assert.ok(texts(az.svg).some((t) => t.text === "Bakı"));
  // Baku the region and Baku the capital: named once.
  const azNamed = renderMap(map("AZ", { detail: "regions", capitals: "names", names: true }))!.svg;
  assert.equal((azNamed.match(/fill="#[0-9a-f]+">Bakı<\/text>/g) ?? []).length, 1);
  assert.ok(texts((await capitals(map("AZ", { capitals: "names", lang: "en" }))).svg).some((t) => t.text === "Baku"));

  // A capital the teacher marked is not marked twice.
  const marked = await capitals(map("AZ", { capitals: "names", markers: [{ lon: 49.86, lat: 40.4, label: "Bakı", kind: "capital" }] }));
  assert.equal(marked.marks, 0);
});
