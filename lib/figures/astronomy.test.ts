import { test } from "node:test";
import assert from "node:assert/strict";
import { solarFacts } from "./solar";
import { moonFacts } from "./moon";
import { clock, earthFacts } from "./earth";
import { skyFacts } from "./sky";
import { eccentricAnomaly, keplerFacts } from "./kepler";
import { litShare, longitude } from "./astro";
import { renderFigure } from "./render";
import type { Figure } from "./types";

const close = (a: number | null | undefined, b: number, eps = 1e-6) => assert.ok(a != null && Math.abs(a - b) < eps * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test("the planet marked, the Moon's phase and how much of it is lit", () => {
  assert.equal(solarFacts({ v: 1, kind: "solar", view: "orbits", mark: 4 }).name, "Mars");
  assert.equal(solarFacts({ v: 1, kind: "solar", view: "orbits", mark: 5, lang: "ru" }).name, "Юпитер");
  assert.equal(solarFacts({ v: 1, kind: "solar", view: "orbits", mark: 9 }).name, null);
  assert.equal(moonFacts({ v: 1, kind: "moon", setup: "phases", mark: 5 }).phase, "Tam ay");
  assert.equal(moonFacts({ v: 1, kind: "moon", setup: "phases", mark: 3, lang: "en" }).phase, "First quarter");
  close(litShare(90), 0.5);
  close(litShare(180), 1);
  assert.equal(moonFacts({ v: 1, kind: "moon", setup: "eclipse", eclipse: "lunar" }).eclipse, "lunar");
});

test("day length from cos H = −tg φ·tg δ, polar day and night, the equinox's twelve hours", () => {
  close(earthFacts({ v: 1, kind: "earth", setup: "daynight", date: "june", lat: 40, unknown: "day" }).value, 14.8446, 1e-4);
  close(earthFacts({ v: 1, kind: "earth", setup: "daynight", date: "december", lat: 40, unknown: "night" }).value, 14.8446, 1e-4);
  close(earthFacts({ v: 1, kind: "earth", setup: "daynight", date: "equinox", lat: 55, unknown: "day" }).value, 12);
  close(earthFacts({ v: 1, kind: "earth", setup: "daynight", date: "june", lat: 70, unknown: "day" }).value, 24);
  close(earthFacts({ v: 1, kind: "earth", setup: "daynight", date: "june", lat: -70, unknown: "day" }).value, 0);
  close(earthFacts({ v: 1, kind: "earth", setup: "daynight", date: "june", lat: 0, unknown: "day" }).value, 12);
});

test("time zones: 15° an hour, or each zone's whole hours", () => {
  const local = earthFacts({ v: 1, kind: "earth", setup: "zones", lonA: 50, lonB: 0, time: 15, unknown: "time" });
  close(local.value, 11 + 2 / 3);
  const zone = earthFacts({ v: 1, kind: "earth", setup: "zones", lonA: 50, lonB: 0, time: 15, rule: "zone", unknown: "dt" });
  close(zone.value, -3);
  close(earthFacts({ v: 1, kind: "earth", setup: "zones", lonA: 30, lonB: 135, time: 22, unknown: "time" }).value, 5);
  assert.equal(clock(11 + 2 / 3), "11:40");
  assert.equal(clock(-1), "23:00");
  assert.equal(longitude(-75, "az"), "75° q.u.");
  assert.equal(longitude(0, "ru"), "0°");
});

test("star trails turn 15° an hour; a star culminates at h = 90° − φ + δ", () => {
  close(skyFacts({ v: 1, kind: "sky", setup: "trails", hours: 4, unknown: "angle" }).value, 60);
  close(skyFacts({ v: 1, kind: "sky", setup: "sphere", lat: 40, dec: 20, unknown: "h" }).value, 70);
  // North of the zenith when δ > φ; circumpolar when φ + δ > 90°.
  const north = skyFacts({ v: 1, kind: "sky", setup: "sphere", lat: 40, dec: 60, unknown: "h" }) as { value: number; circumpolar: boolean };
  close(north.value, 70);
  assert.equal(north.circumpolar, true);
  close(skyFacts({ v: 1, kind: "sky", setup: "sphere", lat: 41, dec: 0, unknown: "pole" }).value, 41);
});

test("Kepler: a and e from the distances, T² ∝ a³, equal areas in equal times", () => {
  const o = keplerFacts({ v: 1, kind: "kepler", setup: "orbit", rp: 1, ra: 3, unknown: "e" }) as { a: number; e: number; value: number };
  close(o.a, 2);
  close(o.value, 0.5);
  close(keplerFacts({ v: 1, kind: "kepler", setup: "third", a1: 1, t1: 1, a2: 4, unknown: "T2" }).value, 8);
  close(keplerFacts({ v: 1, kind: "kepler", setup: "third", a1: 1, t1: 1, t2: 8, unknown: "a2" }).value, 4);
  close(keplerFacts({ v: 1, kind: "kepler", setup: "areas", e: 0.6, unknown: "ratio" }).value, 4);
  // A focal sector's area is ab/2 · (ΔE − e·Δ sin E) = ab/2 · ΔM: the same ΔM, the same area.
  const e = 0.6, area = (M1: number, M2: number) => {
    const E1 = eccentricAnomaly(M1, e), E2 = eccentricAnomaly(M2, e);
    return E2 - E1 - e * (Math.sin(E2) - Math.sin(E1));
  };
  const d = (20 * Math.PI) / 180;
  close(area(-d, d), area(Math.PI - d, Math.PI + d), 1e-9);
  close(area(-d, d), 2 * d, 1e-9);
});

test("every astronomy drawing renders in every language", () => {
  const figures: Figure[] = [
    { v: 1, kind: "solar", view: "orbits", mark: 3 }, { v: 1, kind: "solar", view: "sizes", labels: "numbers" },
    { v: 1, kind: "moon", setup: "phases", mark: 2 }, { v: 1, kind: "moon", setup: "eclipse", eclipse: "solar" }, { v: 1, kind: "moon", setup: "eclipse", eclipse: "lunar", ask: true },
    { v: 1, kind: "earth", setup: "seasons", mark: 1 }, { v: 1, kind: "earth", setup: "daynight", date: "december", lat: -30 }, { v: 1, kind: "earth", setup: "zones", lonA: -75, lonB: 140, time: 8.5, unknown: "time" },
    { v: 1, kind: "sky", setup: "dipper", turn: 200, ask: true }, { v: 1, kind: "sky", setup: "trails", hours: 30 }, { v: 1, kind: "sky", setup: "sphere", lat: 90, dec: -10 },
    { v: 1, kind: "kepler", setup: "orbit", rp: 147, ra: 152, unit: "mkm" }, { v: 1, kind: "kepler", setup: "areas", e: 0 }, { v: 1, kind: "kepler", setup: "third", a2: 0.39 },
  ];
  for (const lang of ["az", "ru", "en"] as const) {
    for (const f of figures) {
      const r = renderFigure({ ...f, lang } as Figure);
      assert.ok(r && r.svg.startsWith("<svg") && !r.svg.includes("NaN") && !r.svg.includes("undefined"), `${f.kind} ${lang}`);
    }
  }
});
