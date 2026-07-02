"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { api, type LessonOccurrence, type RosterStudent } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { LessonModal } from "@/components/calendar/LessonModal";
import { MonthView } from "@/components/calendar/MonthView";
import { WeekTimeGrid } from "@/components/calendar/WeekTimeGrid";
import { AgendaView } from "@/components/calendar/AgendaView";
import { DayPopover } from "@/components/calendar/DayPopover";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { addDays, startOfWeek } from "@/lib/date";
import { useI18n } from "@/lib/i18n";

type View = "week" | "month" | "agenda";

function Calendar() {
  const { t, lang } = useI18n();

  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [occurrences, setOccurrences] = useState<LessonOccurrence[] | null>(null);
  const [students, setStudents] = useState<RosterStudent[]>([]);
  const [popoverDay, setPopoverDay] = useState<Date | null>(null);
  const [modal, setModal] = useState<{
    open: boolean;
    editing: LessonOccurrence | null;
    defaultStart?: Date;
  }>({ open: false, editing: null });

  // Visible range (month view includes padding weeks; agenda = same as week).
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
    setOccurrences(await api.lessons(range.from.toISOString(), range.to.toISOString()));
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.roster().then(setStudents);
  }, []);

  function shift(direction: 1 | -1) {
    setAnchor((a) =>
      view === "month"
        ? new Date(a.getFullYear(), a.getMonth() + direction, 1)
        : addDays(a, direction * 7),
    );
  }

  function createAt(start: Date) {
    // Day-only clicks (month/agenda) default to 15:00.
    if (start.getHours() === 0 && start.getMinutes() === 0) {
      start = new Date(start);
      start.setHours(15, 0, 0, 0);
    }
    setModal({ open: true, editing: null, defaultStart: start });
  }

  const heading =
    view === "month"
      ? anchor.toLocaleDateString(lang, { month: "long", year: "numeric" })
      : `${range.from.toLocaleDateString(lang, { day: "numeric", month: "short" })} – ${addDays(range.to, -1).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("calendar_title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("calendar_sub")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" href="/roster" iconLeft={<Users size={14} />}>
            {t("manage_students")}
          </Button>
          <Button size="sm" iconLeft={<Plus size={14} />} onClick={() => setModal({ open: true, editing: null })}>
            {t("new_lesson")}
          </Button>
        </div>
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
                  {/* Hour grid on ≥sm; agenda list is friendlier on phones. */}
                  <div className="hidden sm:block">
                    <WeekTimeGrid
                      weekStart={range.from}
                      occurrences={occurrences}
                      onSelect={(occ) => setModal({ open: true, editing: occ })}
                      onCreateAt={createAt}
                    />
                  </div>
                  <div className="sm:hidden">
                    <AgendaView
                      rangeStart={range.from}
                      days={7}
                      occurrences={occurrences}
                      onSelect={(occ) => setModal({ open: true, editing: occ })}
                      onCreateAt={createAt}
                    />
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
                <AgendaView
                  rangeStart={range.from}
                  days={7}
                  occurrences={occurrences}
                  onSelect={(occ) => setModal({ open: true, editing: occ })}
                  onCreateAt={createAt}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {students.length === 0 && occurrences !== null && (
        <div className="mt-6 rounded-[--radius-card] border border-dashed border-line-strong bg-surface p-6 text-center text-sm text-ink-muted">
          {t("calendar_no_students")}{" "}
          <Link href="/roster" className="font-medium text-brand-600 hover:underline">
            {t("manage_students")}
          </Link>
        </div>
      )}

      <DayPopover
        day={popoverDay}
        occurrences={occurrences ?? []}
        onClose={() => setPopoverDay(null)}
        onSelect={(occ) => setModal({ open: true, editing: occ })}
        onCreateAt={createAt}
      />

      {modal.open && (
        <LessonModal
          students={students}
          editing={modal.editing}
          defaultStart={modal.defaultStart}
          onClose={() => setModal({ open: false, editing: null })}
          onSaved={async () => {
            setModal({ open: false, editing: null });
            await load();
          }}
        />
      )}
    </div>
  );
}

export default function CalendarPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Calendar />
    </RequireRole>
  );
}
