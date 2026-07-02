"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { api, type LessonOccurrence } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { MonthView } from "@/components/calendar/MonthView";
import { WeekTimeGrid } from "@/components/calendar/WeekTimeGrid";
import { AgendaView } from "@/components/calendar/AgendaView";
import { DayPopover } from "@/components/calendar/DayPopover";
import { Skeleton } from "@/components/ui/Skeleton";
import { addDays, startOfWeek } from "@/lib/date";
import { useI18n } from "@/lib/i18n";

type View = "week" | "month" | "agenda";

// Read-only calendar: same views as the teacher, but the student only sees
// their lessons (coloured/labelled by teacher) — no create/edit affordances.
function StudentCalendar() {
  const { t, lang } = useI18n();

  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [occurrences, setOccurrences] = useState<LessonOccurrence[] | null>(null);
  const [popoverDay, setPopoverDay] = useState<Date | null>(null);

  const range = useMemo(() => {
    if (view === "month") {
      const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
      const from = startOfWeek(first);
      return { from, to: addDays(from, 42) };
    }
    const from = startOfWeek(anchor);
    return { from, to: addDays(from, 7) };
  }, [view, anchor]);

  const load = useCallback(async () => {
    setOccurrences(await api.studentLessons(range.from.toISOString(), range.to.toISOString()));
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  function shift(direction: 1 | -1) {
    setAnchor((a) =>
      view === "month"
        ? new Date(a.getFullYear(), a.getMonth() + direction, 1)
        : addDays(a, direction * 7),
    );
  }

  const heading =
    view === "month"
      ? anchor.toLocaleDateString(lang, { month: "long", year: "numeric" })
      : `${range.from.toLocaleDateString(lang, { day: "numeric", month: "short" })} – ${addDays(range.to, -1).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("calendar_title")}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t("student_calendar_sub")}</p>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button
            onClick={() => shift(-1)}
            aria-label="Previous"
            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-ink-secondary transition-colors hover:bg-surface-subtle"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            onClick={() => setAnchor(new Date())}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink-secondary transition-colors hover:bg-surface-subtle"
          >
            {t("today")}
          </button>
          <button
            onClick={() => shift(1)}
            aria-label="Next"
            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-ink-secondary transition-colors hover:bg-surface-subtle"
          >
            <ChevronRight size={15} />
          </button>
          <span className="ml-2 font-display text-sm font-bold text-ink">{heading}</span>
        </div>
        <div className="flex rounded-[--radius-control] border border-line bg-surface p-0.5 text-sm shadow-card">
          {(["week", "month", "agenda"] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`rounded-lg px-3 py-1 transition-colors ${
                view === v ? "bg-brand-600 font-medium text-white" : "text-ink-secondary hover:text-ink"
              }`}
            >
              {v === "week" ? t("view_week") : v === "month" ? t("view_month") : t("view_agenda")}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        {occurrences === null ? (
          <Skeleton className="h-96" />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${view}-${range.from.toISOString()}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              {view === "week" && (
                <>
                  <div className="hidden sm:block">
                    <WeekTimeGrid weekStart={range.from} occurrences={occurrences} />
                  </div>
                  <div className="sm:hidden">
                    <AgendaView rangeStart={range.from} days={7} occurrences={occurrences} />
                  </div>
                </>
              )}
              {view === "month" && (
                <MonthView
                  year={anchor.getFullYear()}
                  month={anchor.getMonth()}
                  occurrences={occurrences}
                  onDayClick={setPopoverDay}
                />
              )}
              {view === "agenda" && (
                <AgendaView rangeStart={range.from} days={7} occurrences={occurrences} />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {occurrences !== null && occurrences.length === 0 && (
        <div className="mt-6 rounded-[--radius-card] border border-dashed border-line-strong bg-surface p-6 text-center text-sm text-ink-muted">
          {t("no_upcoming_lessons")}
        </div>
      )}

      <DayPopover day={popoverDay} occurrences={occurrences ?? []} onClose={() => setPopoverDay(null)} />
    </div>
  );
}

export default function StudentCalendarPage() {
  return (
    <RequireRole roles={["student"]}>
      <StudentCalendar />
    </RequireRole>
  );
}
