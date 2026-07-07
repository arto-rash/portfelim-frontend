"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ClipboardCheck, FileText, GraduationCap, Repeat } from "lucide-react";
import { api, type StudentAssignment, type StudentClass, type StudentMaterial } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { AssignmentRow } from "@/components/student/AssignmentRow";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { StatCard } from "@/components/ui/StatCard";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { fmtDate, fmtTime } from "@/lib/date";

type Overview = Awaited<ReturnType<typeof api.studentOverview>>;

function SectionHead({ icon: Icon, title, href, linkLabel }: {
  icon: typeof FileText;
  title: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
        <Icon size={16} className="text-brand-600" /> {title}
      </h2>
      <Link href={href} className="text-xs font-medium text-brand-600 hover:underline">
        {linkLabel} →
      </Link>
    </div>
  );
}

function StudentDashboard() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [overview, setOverview] = useState<Overview | null>(null);
  const [assignments, setAssignments] = useState<StudentAssignment[] | null>(null);
  const [classes, setClasses] = useState<StudentClass[] | null>(null);
  const [materials, setMaterials] = useState<StudentMaterial[] | null>(null);

  // Old class-invite links point at /student?join=CODE - forward them.
  useEffect(() => {
    const join = searchParams.get("join");
    if (join) router.replace(`/student/classes?join=${join}`);
  }, [searchParams, router]);

  useEffect(() => {
    api.studentOverview().then(setOverview).catch(() => setOverview(null));
    api.studentAssignments().then(setAssignments).catch(() => setAssignments([]));
    api.studentClasses().then(setClasses).catch(() => setClasses([]));
    api.studentMaterials().then(setMaterials).catch(() => setMaterials([]));
  }, []);

  if (!overview || !assignments || !classes || !materials) {
    return <SkeletonRows />;
  }

  const active = assignments.filter((a) => a.status === "open" || a.status === "upcoming");
  const results = assignments.filter((a) => a.submission_id !== null).slice(0, 3);
  const nextLesson = overview.lessons[0] ?? null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
        {t("student_hi")}, {user?.name?.split(" ")[0]}
      </h1>
      <p className="mt-1 text-sm text-ink-muted">{t("student_home_sub")}</p>

      {/* Quick numbers, each one a door into its section. */}
      <div className="mt-5 grid grid-cols-3 gap-3">
        <StatCard
          icon={ClipboardCheck}
          label={t("stat_open_assignments")}
          value={active.length}
          href="/student/assignments"
          tone={active.length > 0 ? "warning" : "default"}
        />
        <StatCard icon={GraduationCap} label={t("nav_classes")} value={classes.length} href="/student/classes" />
        <StatCard icon={FileText} label={t("student_materials_title")} value={materials.length} href="/student/materials" />
      </div>

      {/* What needs doing now. */}
      {active.length > 0 && (
        <section className="mt-8">
          <SectionHead
            icon={ClipboardCheck}
            title={t("stat_open_assignments")}
            href="/student/assignments"
            linkLabel={t("view_all")}
          />
          <div className="mt-3 space-y-2">
            {active.slice(0, 4).map((a) => (
              <AssignmentRow key={a.id} a={a} />
            ))}
          </div>
        </section>
      )}

      {/* Next lessons. */}
      <section className="mt-8">
        <SectionHead
          icon={CalendarDays}
          title={t("upcoming_lessons")}
          href="/student/calendar"
          linkLabel={t("nav_calendar")}
        />
        {overview.lessons.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">
            {t("no_upcoming_lessons")} <span className="font-medium text-ink-secondary">{user?.email}</span>
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {overview.lessons.slice(0, 3).map((lesson, i) => {
              const start = new Date(lesson.starts_at);
              return (
                <li
                  key={`${lesson.starts_at}-${i}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      {lesson.title}
                      {lesson.recurs_weekly && <Repeat size={12} className="text-ink-muted" />}
                    </div>
                    <div className="text-xs text-ink-muted">
                      {t("with_teacher")} {lesson.teacher}
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <div className="font-medium text-ink">
                      {fmtDate(start, lang, { weekday: "short", day: "numeric", month: "short" })}
                    </div>
                    <div className="text-xs text-ink-muted">
                      {fmtTime(start)} – {fmtTime(new Date(lesson.ends_at))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {nextLesson === null && classes.length === 0 && (
          <p className="mt-2 text-xs text-ink-muted">{t("join_class_hint")}</p>
        )}
      </section>

      {/* Latest results. */}
      {results.length > 0 && (
        <section className="mt-8">
          <SectionHead
            icon={ClipboardCheck}
            title={t("recent_results")}
            href="/student/assignments"
            linkLabel={t("view_all")}
          />
          <ul className="mt-3 space-y-2">
            {results.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/student/results/${a.submission_id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3 transition-shadow hover:shadow-card"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-ink">{a.title}</div>
                    <div className="text-xs text-ink-muted">
                      {a.classroom} · {a.submitted_at ? new Date(a.submitted_at).toLocaleDateString() : ""}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                      (a.total ?? 0) / (a.total_max || 1) >= 0.5
                        ? "bg-success-bg text-success"
                        : "bg-warning-bg text-warning"
                    }`}
                  >
                    {a.total} / {a.total_max}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Fresh materials. */}
      {materials.length > 0 && (
        <section className="mt-8">
          <SectionHead
            icon={FileText}
            title={t("new_materials")}
            href="/student/materials"
            linkLabel={t("view_all")}
          />
          <ul className="mt-3 space-y-2">
            {materials.slice(0, 3).map((m) => (
              <li key={m.id}>
                <Link
                  href={`/student/materials/${m.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3 transition-shadow hover:shadow-card"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-ink">{m.title}</div>
                    <div className="text-xs text-ink-muted">
                      {m.classrooms.join(", ")} · {t("with_teacher")} {m.teacher}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-brand-600">{t("open_btn")} →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function StudentPage() {
  return (
    <RequireRole roles={["student"]}>
      <Suspense fallback={<SkeletonRows />}>
        <StudentDashboard />
      </Suspense>
    </RequireRole>
  );
}
