import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadMap, mapColours, mapNeighbours, mapPoint, mapUnitAt, mapUnitAtLonLat, mapUnits, renderMap, setMapSource } from "./map";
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
