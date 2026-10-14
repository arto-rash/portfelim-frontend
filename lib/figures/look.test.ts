import { test } from "node:test";
import assert from "node:assert/strict";
import { MARKERS, dashOf, freeColors, lookOf, markerSvg } from "./look";
import { renderStats } from "./stats";
import { renderChart } from "./chart";
import type { ChartFigure, StatsFigure } from "./types";

const S = (x: Partial<StatsFigure>): StatsFigure => ({ v: 1, kind: "stats", plot: "scatter", ...x });

test("every marker draws, and an element's look wins over its place's default", () => {
  for (const m of MARKERS) assert.equal(markerSvg(m, 10, 10, 4, "#000") === "", m === "none", m);
  assert.equal(lookOf(undefined, 1).color, "red");
  assert.equal(lookOf({ color: "teal" }, 1).color, "teal");
  assert.equal(dashOf("dotted"), "2 4");
  assert.deepEqual(freeColors([{ color: "red" }, undefined, undefined]), ["red", "blue", "green"], "a hand-picked red is not reused");
});

test("a scatter's groups: markers, a joining line, a legend, and tap targets", () => {
  const svg = renderStats(S({ series: [{ label: "9A", points: [[1, 2], [2, 3], [3, 5]], look: { marker: "triangle", line: "dashed", color: "red" } }, { label: "9B", points: [[1, 4], [2, 1]] }] }))!.svg;
  assert.ok(svg.includes('stroke-dasharray="7 5"'), "joined with a dashed line");
  assert.ok(svg.includes('data-el="point:1:1"') && svg.includes('data-el="series:0"'));
  assert.ok(svg.includes(">9A<") && svg.includes(">9B<"), "a legend for the groups");
  // Plain dots stay unjoined.
  assert.ok(!renderStats(S({ xy: [[1, 2], [2, 3]] }))!.svg.includes("stroke-dasharray"));
});

test("the scatter's lowest tick is never below its x axis", () => {
  const svg = renderStats(S({ xy: [[1, 2], [2, 3], [3, 5], [4, 4], [5, 6]] }))!.svg;
  const axis = Number(/<path d="M\d+(?:\.\d+)? (\d+(?:\.\d+)?)H/.exec(svg.slice(svg.indexOf("stroke-width=\"1.3\"") - 80))?.[1] ?? NaN);
  const gridYs = [...svg.matchAll(/M\d+(?:\.\d+)? (\d+(?:\.\d+)?)H/g)].map((m) => Number(m[1]));
  assert.ok(Math.max(...gridYs) <= 340 - 30 + 0.01, "no grid line under the bottom of the plot");
  void axis;
});

test("a chart series' look: pattern for bars, marker and dash for lines; values on demand", () => {
  const C = (x: Partial<ChartFigure>): ChartFigure => ({ v: 1, kind: "chart", chart: "bar", categories: ["A", "B"], series: [{ values: [3, 5], look: { color: "orange", pattern: "dots" } }], ...x });
  const bar = renderChart(C({ show: { values: true } })).svg;
  assert.ok(bar.includes('fill="#ffedd5"') && bar.includes('data-el="bar:0:1"'));
  assert.ok(bar.includes(">5<"), "the value over its bar");
  const line = renderChart(C({ chart: "line", series: [{ values: [3, 5], look: { marker: "star", line: "dotted" } }] })).svg;
  assert.ok(line.includes('stroke-dasharray="2 4"') && line.includes('data-el="point:0:0"'));
  // Two charts on one page never share a pattern id.
  assert.notEqual(/id="(f[a-z0-9]+)h0"/.exec(bar)?.[1], /id="(f[a-z0-9]+)h0"/.exec(renderChart(C({ categories: ["X", "Y"] })).svg)?.[1]);
});
