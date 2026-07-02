"use client";

import { CalendarPlus, Repeat } from "lucide-react";
import type { LessonOccurrence } from "@/lib/api";
import { fmtDate, fmtTime } from "@/lib/date";
import { studentColor } from "@/lib/color";
import { useI18n } from "@/lib/i18n";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

/** Full-day lesson list opened from a month cell. */
export function DayPopover({
  day,
  occurrences,
  onClose,
  onSelect,
  onCreateAt,
}: {
  day: Date | null;
  occurrences: LessonOccurrence[];
  onClose: () => void;
  /** Omit both handlers for a read-only popover (e.g. the student view). */
  onSelect?: (occ: LessonOccurrence) => void;
  onCreateAt?: (day: Date) => void;
}) {
  const { t, lang } = useI18n();

  const dayOccurrences = day
    ? occurrences
        .filter((o) => {
          const d = new Date(o.starts_at);
          return (
            d.getFullYear() === day.getFullYear() &&
            d.getMonth() === day.getMonth() &&
            d.getDate() === day.getDate()
          );
        })
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    : [];

  return (
    <Modal
      open={day !== null}
      onClose={onClose}
      size="sm"
      title={day ? fmtDate(day, lang, { weekday: "long", day: "numeric", month: "long" }) : undefined}
    >
      {dayOccurrences.length === 0 ? (
        <p className="text-sm text-ink-muted">{t("no_lessons_today")}</p>
      ) : (
        <div className="space-y-1.5">
          {dayOccurrences.map((occ) => (
            <button
              key={`${occ.lesson_id}-${occ.starts_at}`}
              onClick={
                onSelect
                  ? () => {
                      onClose();
                      onSelect(occ);
                    }
                  : undefined
              }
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
      {onCreateAt && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-4 w-full"
          iconLeft={<CalendarPlus size={14} />}
          onClick={() => {
            if (day) {
              onClose();
              onCreateAt(day);
            }
          }}
        >
          {t("new_lesson")}
        </Button>
      )}
    </Modal>
  );
}
