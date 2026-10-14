import type { ChartFigure, Rendered } from "./types";
import { figureUid, freeColors, legendKey, lookOf, markerSvg, patternSvg } from "./look";
import { FONT, GRID, INK, LabelPlacer, MUTED, formatNumber, label, niceStep, prettyLabel, r2, svgDocument, textWidth } from "./svg";

/**
 * A chart of a data table — "lung capacity by group", "rainfall by month" —
 * as bars side by side or lines through the values. Series are told apart
 * by more than colour (hatching, marker shapes), so a black-and-white
 * printout still reads.
 */

export const CHART_SIZE = { width: 480, height: 340 };


export function renderChart(fig: ChartFigure, width = CHART_SIZE.width, height = CHART_SIZE.height): Rendered {
  const cats = fig.categories ?? [];
  const series = (fig.series ?? []).filter((s) => s.values?.length);
  const known = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
  const values = series.flatMap((s) => s.values.filter(known));
  const legend = series.length > 1 || !!series[0]?.label;

  // The value axis always holds 0: a bar starts there, and a line read
  // against a cut axis misleads.
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const step = niceStep(hi - lo || 1, 6);
  const vmin = Math.floor(lo / step) * step;
  const vmax = Math.max(Math.ceil(hi / step) * step, vmin + step);
  const ticks: number[] = [];
  for (let v = vmin; v <= vmax + step / 2; v += step) ticks.push(Math.round(v / step) * step);

  // Room for the numbers on the left, the category names below (tilted when they crowd).
  const tickWidth = Math.max(...ticks.map((t) => textWidth(formatNumber(t), 11)));
  const left = 14 + tickWidth + (fig.ylabel ? 4 : 0);
  const slot = (width - left - 16) / Math.max(1, cats.length);
  // Long names wrap onto up to three lines under their slot; only a word too long for any line tilts them all.
  const wrap = (text: string): string[] => {
    const lines: string[] = [];
    for (const word of text.split(/\s+/)) {
      const last = lines[lines.length - 1];
      if (last !== undefined && textWidth(`${last} ${word}`, 11) <= slot - 6) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines;
  };
  const wrapped = cats.map((c) => wrap(prettyLabel(c)));
  const longest = Math.max(0, ...cats.map((c) => textWidth(c, 11)));
  const tilt = wrapped.some((l) => l.length > 3 || l.some((w) => textWidth(w, 11) > slot - 6));
  const rows = tilt ? 1 : Math.max(1, ...wrapped.map((l) => l.length));
  const bottom = height - (tilt ? Math.min(90, 18 + longest * 0.7) : 12 + rows * 13) - (fig.xlabel ? 16 : 0);
  const top = (fig.ylabel ? 30 : 16) + (legend ? 22 : 0);
  const right = width - 16;

  const y = (v: number) => bottom - ((v - vmin) / (vmax - vmin || 1)) * (bottom - top);
  const parts: string[] = [];
  const placer = new LabelPlacer({ x0: 2, y0: 2, x1: width - 2, y1: height - 2 });

  // Grid lines at the ticks, the value axis, and the base line at 0.
  parts.push(`<path d="${ticks.map((t) => `M${left} ${r2(y(t))}H${right}`).join("")}" stroke="${GRID}" stroke-width="1"/>`);
  parts.push(`<path d="M${left} ${top - 6}V${bottom}M${left} ${r2(y(0))}H${right}" stroke="${INK}" stroke-width="1.3" fill="none"/>`);
  for (const t of ticks) parts.push(label(left - 6, y(t) + 4, formatNumber(t), { anchor: "end", size: 11, fill: MUTED }));

  // Each series' look: as chosen, else the first solid and the rest hatched
  // (bars), or solid then dashed with their own markers (lines).
  const line = fig.chart === "line";
  const colors = freeColors(series.map((s) => s.look));
  const looks = series.map((s, i) => lookOf(s.look, i, line ? { color: colors[i] } : { color: colors[i], pattern: i === 0 ? "solid" : (["diagonal", "back", "vertical"] as const)[(i - 1) % 3] }));
  const uid = figureUid(fig);
  if (!line) parts.push(`<defs>${looks.map((lk, i) => patternSvg(`${uid}h${i}`, lk.color, lk.pattern)).join("")}</defs>`);
  const valueLabel = (v: number, cx: number, cy: number) => (fig.show?.values ? label(cx, cy - 6, formatNumber(v), { anchor: "middle", size: 11 }) : "");

  if (line) {
    series.forEach((s, i) => {
      const lk = looks[i];
      // A missing value is a gap in the line, never a straight bridge over it.
      const at = cats.map((_, k) => (known(s.values[k]) ? ([left + slot * (k + 0.5), y(s.values[k] as number)] as const) : null));
      const d = at.map((p, k) => (p ? `${k && at[k - 1] ? "L" : "M"}${r2(p[0])} ${r2(p[1])}` : "")).join("");
      const out: string[] = [];
      if (lk.line !== "none") out.push(`<path d="${d}" fill="none" stroke="${lk.ink}" stroke-width="2.2" stroke-linejoin="round"${lk.dash ? ` stroke-dasharray="${lk.dash}"` : ""}/>`);
      at.forEach((p, k) => {
        if (!p) return;
        out.push(markerSvg(lk.marker === "none" && lk.line === "none" ? "circle" : lk.marker, p[0], p[1], 3.8, lk.ink));
        out.push(`<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r="11" fill="transparent" data-el="point:${i}:${k}"/>`, valueLabel(s.values[k] as number, p[0], p[1] - 2));
      });
      parts.push(`<g data-el="series:${i}">${out.join("")}</g>`);
    });
  } else {
    const group = slot * 0.72;
    const bar = group / Math.max(1, series.length);
    series.forEach((s, i) => {
      cats.forEach((_, k) => {
        const v = s.values[k];
        if (!known(v)) return;
        const x = left + slot * k + (slot - group) / 2 + bar * i;
        const [y0, y1] = [y(Math.max(0, v)), y(Math.min(0, v))];
        parts.push(`<rect x="${r2(x)}" y="${r2(y0)}" width="${r2(bar - 1)}" height="${r2(Math.max(0.5, y1 - y0))}" fill="url(#${uid}h${i})" stroke="${looks[i].ink}" stroke-width="1" data-el="bar:${i}:${k}"/>`);
        parts.push(valueLabel(v, x + (bar - 1) / 2, y0));
      });
    });
  }

  // Category names under their slots.
  cats.forEach((c, k) => {
    const cx = left + slot * (k + 0.5);
    parts.push(
      tilt
        ? `<text x="${r2(cx)}" y="${r2(bottom + 14)}" font-size="11" fill="${INK}" text-anchor="end" transform="rotate(-35 ${r2(cx)} ${r2(bottom + 14)})">${prettyLabel(c).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`
        : wrapped[k].map((line, n) => label(cx, bottom + 16 + n * 13, line, { anchor: "middle", size: 11 })).join(""),
    );
  });

  // Axis names: the value axis above its top, the categories' under them.
  if (fig.ylabel) parts.push(placer.place(left, top - 12, prettyLabel(fig.ylabel), { size: 12, spots: [{ dx: -4, dy: 0, anchor: "start" }] }));
  if (fig.xlabel) parts.push(label((left + right) / 2, height - 6, prettyLabel(fig.xlabel), { anchor: "middle", size: 12 }));

  // A legend across the top when there is more than one series.
  if (legend) {
    let x = left;
    series.forEach((s, i) => {
      const name = prettyLabel(s.label ?? `${i + 1}`);
      const swatch = legendKey(x, 14, looks[i], line ? "line" : "box", line ? undefined : `${uid}h${i}`);
      parts.push(swatch, label(x + 22, 18, name, { size: 12 }));
      x += 22 + textWidth(name, 12) + 16;
    });
  }

  return { svg: svgDocument(width, height, `<g font-family="${FONT}">${parts.join("")}</g>`, fig.alt), width, height };
}
