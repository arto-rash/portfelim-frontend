"use client";

import type { LessonOccurrence } from "@/lib/api";
import { fmtTime, monthMatrix, sameDay } from "@/lib/date";
import { studentBg, studentColor } from "@/lib/color";
import { useI18n } from "@/lib/i18n";

/** Classic month grid; clicking a day opens the DayPopover. */
export function MonthView({
  year,
  month,
  occurrences,
  onDayClick,
}: {
  year: number;
  month: number;
  occurrences: LessonOccurrence[];
  onDayClick: (day: Date) => void;
}) {
  const { lang } = useI18n();
  const weeks = monthMatrix(year, month);
  const today = new Date();
  const weekdayNames = weeks[0].map((d) => d.toLocaleDateString(lang, { weekday: "short" }));

  return (
    <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface shadow-card">
      <div className="hidden grid-cols-7 border-b border-line sm:grid">
        {weekdayNames.map((name) => (
          <div
            key={name}
            className="px-2 py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-ink-muted"
          >
            {name}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-7">
        {weeks.flat().map((day) => {
          const dayOccurrences = occurrences
            .filter((o) => sameDay(new Date(o.starts_at), day))
            .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
          const inMonth = day.getMonth() === month;
          const isToday = sameDay(day, today);

          // On mobile (single column) hide other months' empty padding days.
          if (!inMonth && dayOccurrences.length === 0) {
            return (
              <DayCell
                key={day.toISOString()}
                className="hidden sm:block"
                day={day}
                inMonth={inMonth}
                isToday={isToday}
                occurrences={dayOccurrences}
                onDayClick={onDayClick}
              />
            );
          }
          return (
            <DayCell
              key={day.toISOString()}
              day={day}
              inMonth={inMonth}
              isToday={isToday}
              occurrences={dayOccurrences}
              onDayClick={onDayClick}
            />
          );
        })}
      </div>
    </div>
  );
}

function DayCell({
  day,
  inMonth,
  isToday,
  occurrences,
  onDayClick,
  className = "",
}: {
  day: Date;
  inMonth: boolean;
  isToday: boolean;
  occurrences: LessonOccurrence[];
  onDayClick: (day: Date) => void;
  className?: string;
}) {
  const { lang } = useI18n();
  const shown = occurrences.slice(0, 3);
  const hidden = occurrences.length - shown.length;

  return (
    <button
      onClick={() => onDayClick(day)}
      className={`min-h-24 border-b border-r border-line p-1.5 text-left align-top transition-colors hover:bg-surface-subtle ${
        inMonth ? "bg-surface" : "bg-surface-muted"
      } ${className}`}
    >
      <span className="flex items-center justify-between">
        <span className="text-[10px] font-medium uppercase text-ink-muted sm:hidden">
          {day.toLocaleDateString(lang, { weekday: "short" })}
        </span>
        <span
          className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${
            isToday ? "bg-brand-600 text-white" : inMonth ? "text-ink" : "text-ink-muted"
          }`}
        >
          {day.getDate()}
        </span>
      </span>
      <span className="mt-1 block space-y-0.5">
        {shown.map((occ) => (
          <span
            key={`${occ.lesson_id}-${occ.starts_at}`}
            className="block truncate rounded px-1 py-0.5 text-[10px] font-medium text-ink"
            style={{
              backgroundColor: studentBg(occ.student.id),
              borderLeft: `2px solid ${studentColor(occ.student.id)}`,
            }}
          >
            {fmtTime(new Date(occ.starts_at))} {occ.student.name}
          </span>
        ))}
        {hidden > 0 && <span className="block px-1 text-[10px] font-medium text-brand-600">+{hidden}</span>}
      </span>
    </button>
  );
}
