"use client";

import { useEffect, useState } from "react";
import { CalendarDays, ClipboardCheck, Repeat } from "lucide-react";
import { api } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { fmtTime } from "@/lib/date";

type Overview = Awaited<ReturnType<typeof api.studentOverview>>;

function StudentDashboard() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [overview, setOverview] = useState<Overview | null>(null);

  useEffect(() => {
    api.studentOverview().then(setOverview);
  }, []);

  if (!overview) {
    return <SkeletonRows />;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">{t("student_home_title")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("student_home_sub")}</p>

      {/* Upcoming lessons */}
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <CalendarDays size={15} /> {t("upcoming_lessons")}
        </h2>
        {overview.lessons.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            {t("no_upcoming_lessons")}{" "}
            <span className="font-medium text-slate-700">{user?.email}</span>
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {overview.lessons.map((lesson, i) => {
              const start = new Date(lesson.starts_at);
              return (
                <li
                  key={`${lesson.starts_at}-${i}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                      {lesson.title}
                      {lesson.recurs_weekly && <Repeat size={12} className="text-slate-400" />}
                    </div>
                    <div className="text-xs text-slate-500">
                      {t("with_teacher")} {lesson.teacher}
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <div className="font-medium text-slate-800">
                      {start.toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "short" })}
                    </div>
                    <div className="text-xs text-slate-500">
                      {fmtTime(start)} – {fmtTime(new Date(lesson.ends_at))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Quiz history */}
      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <ClipboardCheck size={15} /> {t("quiz_history")}
        </h2>
        {overview.submissions.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">{t("no_quiz_history")}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {overview.submissions.map((sub) => (
              <li
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2.5"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {sub.quiz_title ?? t("quiz_removed")}
                  </div>
                  <div className="text-xs text-slate-400">
                    {new Date(sub.submitted_at).toLocaleString()}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                    sub.max_score > 0 && sub.score / sub.max_score >= 0.5
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {sub.score} / {sub.max_score}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function StudentPage() {
  return (
    <RequireRole roles={["student"]}>
      <StudentDashboard />
    </RequireRole>
  );
}
