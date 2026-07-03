"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Repeat } from "lucide-react";
import type { LessonOccurrence } from "@/lib/api";
import { addDays, fmtDate, sameDay } from "@/lib/date";
import { studentBg, studentColor } from "@/lib/color";
import { useI18n } from "@/lib/i18n";

/** Rendered window: full day, 00:00–24:00 (scrolls; opens near 07:00). */
const START_HOUR = 0;
const END_HOUR = 24;
const PX_PER_HOUR = 56;
const PX_PER_MIN = PX_PER_HOUR / 60;
const GRID_HEIGHT = (END_HOUR - START_HOUR) * PX_PER_HOUR;

type Positioned = {
  occ: LessonOccurrence;
  top: number;
  height: number;
  /** Overlap column (0 or 1); 2+ overlaps stack with a small offset. */
  col: number;
  cols: number;
};

function minutesIntoDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** Greedy 2-column layout for overlapping lessons within one day. */
function layoutDay(occurrences: LessonOccurrence[]): Positioned[] {
  const sorted = [...occurrences].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  );

  const placed: (Positioned & { start: number; end: number })[] = [];

  for (const occ of sorted) {
    const start = minutesIntoDay(new Date(occ.starts_at));
    const rawEnd = minutesIntoDay(new Date(occ.ends_at));
    const end = rawEnd > start ? rawEnd : start + 30; // guard odd data

    const clampedStart = Math.max(start, START_HOUR * 60);
    const clampedEnd = Math.min(end, END_HOUR * 60);
    if (clampedEnd <= START_HOUR * 60 || clampedStart >= END_HOUR * 60) continue;

    const overlapping = placed.filter((p) => p.start < end && p.end > start);
    const usedCols = new Set(overlapping.map((p) => p.col));
    let col = 0;
    while (usedCols.has(col)) col++;

    const entry = {
      occ,
      start,
      end,
      top: (clampedStart - START_HOUR * 60) * PX_PER_MIN,
      height: Math.max((clampedEnd - clampedStart) * PX_PER_MIN, 22),
      col: Math.min(col, 2),
      cols: 1,
    };
    placed.push(entry);

    // Everyone in this overlap cluster shares the max column count.
    const cluster = [entry, ...overlapping];
    const cols = Math.min(Math.max(...cluster.map((p) => p.col)) + 1, 2);
    for (const p of cluster) p.cols = Math.max(p.cols, cols);
  }

  return placed;
}

function NowLine() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const minutes = minutesIntoDay(now);
  if (minutes < START_HOUR * 60 || minutes > END_HOUR * 60) return null;

  return (
    <div
      className="pointer-events-none absolute inset-x-0 z-10"
      style={{ top: (minutes - START_HOUR * 60) * PX_PER_MIN }}
    >
      <div className="relative border-t-2 border-red-500">
        <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-red-500" />
      </div>
    </div>
  );
}

/**
 * Week view as an hour grid: absolutely-positioned lesson blocks, side-by-side
 * overlaps, a current-time line, and click-to-create on empty slots (30-min
 * snap). Hidden below `sm` — the agenda view takes over there.
 */
export function WeekTimeGrid({
  weekStart,
  occurrences,
  onSelect,
  onCreateAt,
}: {
  weekStart: Date;
  occurrences: LessonOccurrence[];
  /** Omit both handlers for a read-only calendar (e.g. the student view). */
  onSelect?: (occ: LessonOccurrence) => void;
  onCreateAt?: (start: Date) => void;
}) {
  const { lang } = useI18n();
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const today = new Date();
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

  // The grid spans the full day; open scrolled to ~07:00 instead of midnight.
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 7 * PX_PER_HOUR;
  }, [weekStart]);

  function slotClick(day: Date, e: React.MouseEvent<HTMLDivElement>) {
    // Only empty-grid clicks create; block clicks stop propagation.
    const rect = e.currentTarget.getBoundingClientRect();
    const minutes = (e.clientY - rect.top) / PX_PER_MIN + START_HOUR * 60;
    const snapped = Math.round(minutes / 30) * 30;
    const start = new Date(day);
    start.setHours(Math.floor(snapped / 60), snapped % 60, 0, 0);
    onCreateAt?.(start);
  }

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-card">
      {/* Day headers */}
      <div className="grid border-b border-line" style={{ gridTemplateColumns: "3.5rem repeat(7, 1fr)" }}>
        <div />
        {days.map((day) => {
          const isToday = sameDay(day, today);
          return (
            <div key={day.toISOString()} className="border-l border-line py-2 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                {fmtDate(day, lang, { weekday: "short" })}
              </div>
              <div
                className={`mx-auto mt-0.5 grid h-7 w-7 place-items-center rounded-full text-sm font-bold ${
                  isToday ? "bg-brand-600 text-white" : "text-ink"
                }`}
              >
                {day.getDate()}
              </div>
            </div>
          );
        })}
      </div>

      {/* Grid body */}
      <div
        ref={scrollRef}
        className="grid max-h-[34rem] overflow-y-auto"
        style={{ gridTemplateColumns: "3.5rem repeat(7, 1fr)" }}
      >
        {/* Hour labels */}
        <div className="relative" style={{ height: GRID_HEIGHT }}>
          {hours.map((hour) => (
            <div
              key={hour}
              className="absolute right-1.5 -translate-y-1/2 text-[10px] font-medium text-ink-muted"
              style={{ top: (hour - START_HOUR) * PX_PER_HOUR }}
            >
              {hour > 0 ? `${String(hour).padStart(2, "0")}:00` : ""}
            </div>
          ))}
        </div>

        {/* Day columns */}
        {days.map((day) => {
          const isToday = sameDay(day, today);
          const dayOccurrences = occurrences.filter((o) => sameDay(new Date(o.starts_at), day));
          const blocks = layoutDay(dayOccurrences);

          return (
            <div
              key={day.toISOString()}
              className={`relative border-l border-line ${onCreateAt ? "cursor-pointer" : ""} ${isToday ? "bg-brand-50/30" : ""}`}
              style={{ height: GRID_HEIGHT }}
              onClick={onCreateAt ? (e) => slotClick(day, e) : undefined}
            >
              {/* Hour + half-hour lines */}
              {hours.map((hour) => (
                <div key={hour}>
                  <div
                    className="absolute inset-x-0 border-t border-line"
                    style={{ top: (hour - START_HOUR) * PX_PER_HOUR }}
                  />
                  <div
                    className="absolute inset-x-0 border-t border-line/40"
                    style={{ top: (hour - START_HOUR) * PX_PER_HOUR + PX_PER_HOUR / 2 }}
                  />
                </div>
              ))}

              {isToday && <NowLine />}

              {blocks.map(({ occ, top, height, col, cols }) => {
                const width = cols > 1 ? 50 : 100;
                const left = col === 0 ? 0 : 50;
                return (
                  <button
                    key={`${occ.lesson_id}-${occ.starts_at}`}
                    onClick={
                      onSelect
                        ? (e) => {
                            e.stopPropagation();
                            onSelect(occ);
                          }
                        : undefined
                    }
                    className={`absolute z-[5] overflow-hidden rounded-md px-1.5 py-1 text-left transition-transform ${
                      onSelect ? "hover:scale-[1.02] hover:shadow-lift" : "cursor-default"
                    }`}
                    style={{
                      top,
                      height,
                      left: `${left}%`,
                      width: `calc(${width}% - 3px)`,
                      marginLeft: col > 0 ? 1 : 2,
                      backgroundColor: studentBg(occ.student.id),
                      borderLeft: `3px solid ${studentColor(occ.student.id)}`,
                    }}
                  >
                    <span className="flex items-center gap-1 text-[10px] font-semibold leading-tight text-ink">
                      {new Date(occ.starts_at).toLocaleTimeString(lang, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {occ.recurs_weekly && <Repeat size={9} className="shrink-0 opacity-60" />}
                    </span>
                    {height > 34 && (
                      <>
                        <span className="block truncate text-[11px] font-medium leading-tight text-ink">
                          {occ.student.name}
                        </span>
                        {height > 52 && (
                          <span className="block truncate text-[10px] leading-tight text-ink-secondary">
                            {occ.title}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
