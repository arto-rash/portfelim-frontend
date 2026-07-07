"use client";

import { CalendarPlus, Repeat } from "lucide-react";
import type { LessonOccurrence } from "@/lib/api";
import { addDays, fmtDate, fmtTime, sameDay } from "@/lib/date";
import { studentColor } from "@/lib/color";
import { useI18n } from "@/lib/i18n";

/** Day-grouped agenda list — the default calendar on phones. */
export function AgendaView({
  rangeStart,
  days,
  occurrences,
  onSelect,
  onCreateAt,
}: {
  rangeStart: Date;
  days: number;
  occurrences: LessonOccurrence[];
  /** Omit both handlers for a read-only calendar (e.g. the student view). */
  onSelect?: (occ: LessonOccurrence) => void;
  onCreateAt?: (day: Date) => void;
}) {
  const { t, lang } = useI18n();
  const today = new Date();
  const dayList = Array.from({ length: days }, (_, i) => addDays(rangeStart, i));

  return (
    <div className="space-y-3">
      {dayList.map((day) => {
        const dayOccurrences = occurrences
          .filter((o) => sameDay(new Date(o.starts_at), day))
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
        const isToday = sameDay(day, today);

        return (
          <div
            key={day.toISOString()}
            className={`rounded-[var(--radius-card)] border bg-surface p-3 shadow-card ${
              isToday ? "border-brand-300" : "border-line"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-sm font-semibold ${isToday ? "text-brand-700" : "text-ink"}`}>
                {fmtDate(day, lang, { weekday: "long", day: "numeric", month: "short" })}
                {isToday && (
                  <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                    {t("today")}
                  </span>
                )}
              </span>
              {onCreateAt && (
                <button
                  onClick={() => onCreateAt(day)}
                  aria-label={t("new_lesson")}
                  className="grid h-7 w-7 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-brand-600"
                >
                  <CalendarPlus size={15} />
                </button>
              )}
            </div>

            {dayOccurrences.length === 0 ? (
              <p className="mt-1.5 text-xs text-ink-muted">–</p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {dayOccurrences.map((occ) => (
                  <button
                    key={`${occ.lesson_id}-${occ.starts_at}`}
                    onClick={onSelect ? () => onSelect(occ) : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-lg border border-line px-2.5 py-2 text-left transition-colors ${
                      onSelect ? "hover:bg-surface-subtle" : "cursor-default"
                    }`}
                  >
                    <span
                      className="h-8 w-1 shrink-0 rounded-full"
                      style={{ backgroundColor: studentColor(occ.student.id) }}
                    />
                    <span className="w-24 shrink-0 text-xs font-semibold text-ink-secondary">
                      {fmtTime(new Date(occ.starts_at))}–{fmtTime(new Date(occ.ends_at))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 truncate text-sm font-medium text-ink">
                        {occ.student.name}
                        {occ.recurs_weekly && <Repeat size={11} className="shrink-0 text-ink-muted" />}
                      </span>
                      <span className="block truncate text-xs text-ink-muted">{occ.title}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
