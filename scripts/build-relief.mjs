// Cuts the relief behind physical maps into JPEG tiles (public/maps/relief) from Natural Earth's
// cross-blended hypsometric tints with shaded relief (public domain, 1:10m, 60 px per degree).
// Run once, by hand:  node scripts/build-relief.mjs <folder with HYP_HR_SR_OB_DR.tif and ne_10m_admin_0_countries_ukr.geojson>
//
// Three levels, each in equirectangular (longitude, latitude) degrees:
//   0: the whole world, one image, 2400×1200;
//   1: 20 px a degree, 12° tiles;
//   2: 60 px a degree, 4° tiles.
// Physical maps show the relief only on land (the sea is drawn flat), so the sea in each tile is filled
// with one colour, which keeps the files small, and tiles with no land are not written at all.
// public/maps/relief.json lists which tiles exist.

import { writeFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { Resvg } from "@resvg/resvg-js";
import { geoEquirectangular, geoPath } from "d3-geo";

const SRC = process.argv[2];
if (!SRC) throw new Error("usage: node scripts/build-relief.mjs <folder with HYP_HR_SR_OB_DR.tif>");
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "public/maps/relief");
rmSync(OUT, { recursive: true, force: true });

/** The sea's colour on physical maps (lib/figures/map.ts SEA). */
const SEA = { r: 0xdf, g: 0xec, b: 0xf7 };
const QUALITY = 74;
// Tiles are 240 pixels, a whole number of JPEG's 16-pixel blocks: a part-block at an edge is coded
// against padding and its tone drifts, which shows as a seam once the tile is enlarged.
const LEVELS = [
  { z: 0, ppd: 2400 / 360, tile: 360 },
  { z: 1, ppd: 20, tile: 12 },
  { z: 2, ppd: 60, tile: 4 },
];

// Land at full detail, so the relief reaches every coastline a map draws, however closely it looks.
// d3 wants outer rings clockwise; Natural Earth has them the other way.
const signed = (ring) => {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return a / 2;
};
const rewound = (rings) => rings.map((r, i) => (signed(r) > 0 === (i === 0) ? r.slice().reverse() : r));
const land = [];
for (const f of JSON.parse(readFileSync(path.join(SRC, "ne_10m_admin_0_countries_ukr.geojson"), "utf8")).features) {
  const g = f.geometry;
  for (const rings of g.type === "Polygon" ? [g.coordinates] : g.coordinates) {
    const xs = rings[0].map((p) => p[0]);
    const ys = rings[0].map((p) => p[1]);
    land.push({ geometry: { type: "Polygon", coordinates: rewound(rings) }, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  }
}
/** The land in a box of longitudes and latitudes. */
const landIn = (w, s, e, n) => ({ type: "MultiPolygon", coordinates: land.filter(({ box }) => box[0] <= e && box[2] >= w && box[1] <= n && box[3] >= s).map((l) => l.geometry.coordinates) });

const TIF = path.join(SRC, "HYP_HR_SR_OB_DR.tif");
const open = () => sharp(TIF, { limitInputPixels: false }).removeAlpha();
const { width: FULL_W } = await open().metadata();

const index = {};
for (const { z, ppd, tile } of LEVELS) {
  const W = Math.round(360 * ppd);
  const H = Math.round(180 * ppd);
  // The full raster is read a band of tiles at a time (all of it would not fit in memory); smaller levels are resized whole.
  const small = W === FULL_W ? null : await open().resize(W, H, { kernel: "lanczos3" }).raw().toBuffer();
  const px = Math.round(tile * ppd);
  const cols = Math.round(360 / tile);
  const rows = Math.round(180 / tile);
  mkdirSync(path.join(OUT, String(z)), { recursive: true });
  const have = [];
  for (let row = 0; row < rows; row++) {
    const bandH = Math.min(px, H - row * px);
    const band = small ? small.subarray(row * px * W * 3, (row * px + bandH) * W * 3) : await open().extract({ left: 0, top: row * px, width: W, height: bandH }).raw().toBuffer();
    for (let col = 0; col < cols; col++) {
      const tw = Math.min(px, W - col * px);
      const th = Math.min(px, H - row * px);
      // Land, a pixel wider than drawn, so no seam shows where the map's own coastline cuts it.
      const scale = (ppd * 180) / Math.PI;
      const projection = geoEquirectangular().scale(scale).translate([180 * ppd - col * px, 90 * ppd - row * px]).clipExtent([[-4, -4], [tw + 4, th + 4]]);
      const margin = 4 / ppd;
      const west = -180 + (col * px) / ppd;
      const north = 90 - (row * px) / ppd;
      const here = landIn(west - margin, north - th / ppd - margin, west + tw / ppd + margin, north + margin);
      if (!here.coordinates.length) continue;
      const d = geoPath(projection)(here) ?? "";
      if (!d) continue;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tw}" height="${th}"><path d="${d}" fill="#fff" stroke="#fff" stroke-width="3"/></svg>`;
      // .pixels copies the image on every read: read it once.
      const mask = new Resvg(svg, { background: "rgba(0,0,0,0)" }).render().pixels;
      const alpha = Buffer.alloc(tw * th);
      let any = false;
      for (let i = 0; i < tw * th; i++) {
        alpha[i] = mask[i * 4 + 3];
        if (alpha[i]) any = true;
      }
      if (!any) continue;
      const rgb = Buffer.alloc(tw * th * 3);
      for (let y = 0; y < th; y++) band.copy(rgb, y * tw * 3, (y * W + col * px) * 3, (y * W + col * px + tw) * 3);
      const file = z === 0 ? path.join(OUT, "0", "world.jpg") : path.join(OUT, String(z), `${col}_${row}.jpg`);
      // sharp flattens before it joins channels within one pipeline: join first, then flatten in a second.
      const rgba = await sharp(rgb, { raw: { width: tw, height: th, channels: 3 } })
        .joinChannel(alpha, { raw: { width: tw, height: th, channels: 1 } })
        .raw()
        .toBuffer();
      await sharp(rgba, { raw: { width: tw, height: th, channels: 4 } })
        .flatten({ background: SEA })
        .jpeg({ quality: QUALITY, mozjpeg: true })
        .toFile(file);
      have.push(z === 0 ? "world" : `${col}_${row}`);
    }
    process.stdout.write(`\rlevel ${z}: row ${row + 1}/${rows}`);
  }
  process.stdout.write("\n");
  index[z] = { ppd, tile, tiles: have };
}

writeFileSync(path.join(ROOT, "public/maps/relief.json"), JSON.stringify(index));
console.log("done");
