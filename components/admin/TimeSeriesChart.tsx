"use client";

import { useEffect, useRef, useState } from "react";
import { fmtDate } from "@/lib/date";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Traffic by day — or by hour, for a single day — as an area (page views) and a dashed line (visitors), drawn
 * by hand in SVG. Two series on one axis is the whole requirement; a charting
 * library would be far more code shipped than code written.
 *
 * Reads like the rest of the console: recessive gridlines, ink-toned text,
 * one crosshair that finds the day under the pointer and lists both values.
 */

/** `hour` ("14:00") is set when the range is one day and the points are its hours. */
export type SeriesPoint = { day: string; hour?: string; pageviews: number; visitors: number };

/** Violet for views, teal for visitors — validated as a colour-blind-safe pair. */
const VIEWS_COLOR = "var(--brand-500)";
const VIEWS_FILL = "var(--brand-100)";
const VISITORS_COLOR = "#0d9488";

const HEIGHT = 260;
const PAD = { top: 12, right: 12, bottom: 28, left: 40 };

/** 1 / 2 / 5 × 10ⁿ ceiling so the top gridline lands on a round number. */
function niceCeil(value: number): number {
  if (value <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const unit = value / exp;
  const step = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10;

  return step * exp;
}

function dayDate(day: string): Date {
  // A bare date parses as UTC midnight; pinning the time keeps it local.
  return new Date(`${day}T00:00:00`);
}

export function TimeSeriesChart({
  data,
  lang,
  labels,
  loading = false,
  emptyLabel,
}: {
  data: SeriesPoint[];
  lang: string;
  labels: { pageviews: string; visitors: string };
  loading?: boolean;
  emptyLabel: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  // Measured from the wrapper. The svg itself is width:100%, so it can never
  // push its container wider than the screen and fool the measurement.
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 0) setWidth(w);
    });
    observer.observe(el);

    return () => observer.disconnect();
    // The wrapper only exists once loading is over: observe it then.
  }, [loading]);

  // On a phone the chosen day stays until a tap outside the chart.
  useEffect(() => {
    if (hover === null) return;
    const away = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && wrap.current && !wrap.current.contains(e.target as Node)) setHover(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [hover]);

  if (loading) return <Skeleton className="h-[260px] w-full rounded-xl" />;

  const n = data.length;
  const hourly = data[0]?.hour !== undefined;
  // Hours: "14:00" on the axis, "14:00–15:00" in the tooltip.
  const axisLabel = (p: SeriesPoint) => (hourly ? p.hour! : fmtDate(dayDate(p.day), lang, { day: "numeric", month: "short" }));
  const tipLabel = (p: SeriesPoint) =>
    hourly
      ? `${p.hour}–${String((Number(p.hour!.slice(0, 2)) + 1) % 24).padStart(2, "0")}:00`
      : fmtDate(dayDate(p.day), lang, { weekday: "short", day: "numeric", month: "short" });
  const innerW = Math.max(1, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const maxValue = Math.max(0, ...data.map((d) => Math.max(d.pageviews, d.visitors)));
  const yMax = niceCeil(maxValue);
  const empty = maxValue === 0;

  const x = (i: number) => PAD.left + (n > 1 ? (i * innerW) / (n - 1) : innerW / 2);
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const baseline = PAD.top + innerH;

  const line = (pick: (p: SeriesPoint) => number) =>
    data.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(pick(p)).toFixed(1)}`).join(" ");
  const area = n > 0 ? `${line((p) => p.pageviews)} L${x(n - 1).toFixed(1)},${baseline} L${x(0).toFixed(1)},${baseline} Z` : "";

  const gridSteps = 4;
  // Fewer labels on a narrow screen, so they never touch.
  const labelEvery = Math.max(1, Math.ceil(n / (width < 480 ? 5 : 8)));
  // Every labelEvery-th day, plus the last one — but only when it is far
  // enough from the previous label to not sit on top of it.
  const labelled = new Set<number>();
  for (let i = 0; i < n; i += labelEvery) labelled.add(i);
  if (n > 1 && n - 1 - Math.max(...labelled) >= labelEvery * 0.8) labelled.add(n - 1);

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    if (n === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = n > 1 ? Math.round(((px - PAD.left) / innerW) * (n - 1)) : 0;
    setHover(Math.min(n - 1, Math.max(0, i)));
  }

  const point = hover !== null ? data[hover] : null;
  // The tooltip flips to the left of the crosshair near the right edge.
  const tipLeft = hover !== null ? x(hover) : 0;
  const tipRight = tipLeft > width * 0.65;

  return (
    <div ref={wrap} className="relative w-full min-w-0">
      <svg
        width="100%"
        height={HEIGHT}
        viewBox={`0 0 ${Math.max(width, 1)} ${HEIGHT}`}
        role="img"
        aria-label={`${labels.pageviews}, ${labels.visitors}`}
        className="block overflow-visible"
        // A finger drags sideways along the chart (the page still scrolls up
        // and down), and the value it lands on stays after the finger lifts —
        // a phone has no hover. A mouse clears it on leaving, as before; a
        // tap elsewhere clears it on a phone.
        style={{ touchAction: "pan-y" }}
        onPointerDown={onMove}
        onPointerMove={onMove}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setHover(null);
        }}
      >
        {/* Gridlines and y labels */}
        {Array.from({ length: gridSteps + 1 }, (_, k) => {
          const v = (yMax / gridSteps) * k;
          const yy = y(v);
          return (
            <g key={k}>
              <line x1={PAD.left} x2={width - PAD.right} y1={yy} y2={yy} stroke="var(--border)" strokeWidth={1} />
              <text x={PAD.left - 8} y={yy + 3} textAnchor="end" fontSize={10} fill="var(--ink-muted)">
                {Number.isInteger(v) ? v : v.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* x labels, thinned so they never collide */}
        {data.map((p, i) =>
          labelled.has(i) ? (
            <text
              key={`${p.day}-${p.hour ?? ""}`}
              x={x(i)}
              y={HEIGHT - 8}
              textAnchor={i === 0 && n > 1 ? "start" : i === n - 1 && n > 1 ? "end" : "middle"}
              fontSize={10}
              fill="var(--ink-muted)"
            >
              {axisLabel(p)}
            </text>
          ) : null,
        )}

        {!empty && (
          <>
            <path d={area} fill={VIEWS_FILL} opacity={0.6} />
            <path d={line((p) => p.pageviews)} fill="none" stroke={VIEWS_COLOR} strokeWidth={2} strokeLinejoin="round" />
            <path
              d={line((p) => p.visitors)}
              fill="none"
              stroke={VISITORS_COLOR}
              strokeWidth={2}
              strokeDasharray="5 4"
              strokeLinejoin="round"
            />
          </>
        )}

        {n === 1 && !empty && (
          <>
            <circle cx={x(0)} cy={y(data[0].pageviews)} r={4} fill={VIEWS_COLOR} />
            <circle cx={x(0)} cy={y(data[0].visitors)} r={4} fill={VISITORS_COLOR} />
          </>
        )}

        {point && !empty && (
          <g pointerEvents="none">
            <line x1={x(hover!)} x2={x(hover!)} y1={PAD.top} y2={baseline} stroke="var(--border-strong)" strokeWidth={1} />
            <circle cx={x(hover!)} cy={y(point.pageviews)} r={4.5} fill={VIEWS_COLOR} stroke="var(--surface)" strokeWidth={2} />
            <circle cx={x(hover!)} cy={y(point.visitors)} r={4.5} fill={VISITORS_COLOR} stroke="var(--surface)" strokeWidth={2} />
          </g>
        )}
      </svg>

      {empty && (
        <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-ink-muted">
          {emptyLabel}
        </p>
      )}

      {point && !empty && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lift"
          style={tipRight ? { right: width - tipLeft + 10 } : { left: tipLeft + 10 }}
        >
          <div className="font-medium text-ink">
            {tipLabel(point)}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="inline-block h-0.5 w-3 rounded" style={{ background: VIEWS_COLOR }} />
            <span className="font-display text-sm font-bold text-ink">{point.pageviews}</span>
            <span className="text-ink-secondary">{labels.pageviews}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="inline-block h-0.5 w-3 rounded border-t-2 border-dashed" style={{ borderColor: VISITORS_COLOR }} />
            <span className="font-display text-sm font-bold text-ink">{point.visitors}</span>
            <span className="text-ink-secondary">{labels.visitors}</span>
          </div>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 rounded" style={{ background: VIEWS_COLOR }} />
          {labels.pageviews}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: VISITORS_COLOR }} />
          {labels.visitors}
        </span>
      </div>
    </div>
  );
}
