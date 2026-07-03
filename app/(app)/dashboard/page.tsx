"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  ClipboardCheck,
  Eye,
  FileText,
  Send,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { api, type TeacherOverview } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { BuyCreditsButton } from "@/components/BuyCreditsButton";
import { GoPremiumCard } from "@/components/premium/GoPremiumCard";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Skeleton, SkeletonCard } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";
import { statusBadgeClasses } from "@/lib/jobs";
import { fmtTime } from "@/lib/date";
import { studentColor } from "@/lib/color";

function TeacherHome() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [overview, setOverview] = useState<TeacherOverview | null>(null);

  useEffect(() => {
    api.teacherOverview().then(setOverview).catch(() => {});
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("greeting_morning") : hour < 18 ? t("greeting_day") : t("greeting_evening");
  const firstName = user?.name.split(" ")[0] ?? "";

  const statusLabel = {
    pending: t("app_status_pending"),
    reviewed: t("app_status_reviewed"),
    accepted: t("app_status_accepted"),
    rejected: t("app_status_rejected"),
  } as const;

  return (
    <FadeIn className="mx-auto max-w-5xl px-4 py-8">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {greeting}, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{t("home_sub")}</p>
        </div>
      </div>

      {/* Stat bento */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          icon={CalendarDays}
          label={t("stat_today_lessons")}
          value={overview?.today_lessons.length ?? 0}
          hint={overview ? `${overview.week_lessons_count} ${t("stat_this_week")}` : undefined}
          href="/calendar"
          loading={!overview}
        />
        <StatCard
          icon={FileText}
          label={t("stat_exams")}
          value={overview?.exams.total ?? 0}
          hint={
            overview && overview.exams.processing > 0
              ? `${overview.exams.processing} ${t("preparing").toLowerCase()}…`
              : undefined
          }
          href="/exams"
          loading={!overview}
          tone={overview && overview.exams.processing > 0 ? "warning" : "default"}
        />
        <StatCard
          icon={ClipboardCheck}
          label={t("stat_to_grade")}
          value={overview?.quizzes.ungraded_submissions ?? 0}
          href="/quizzes"
          loading={!overview}
          tone={overview && overview.quizzes.ungraded_submissions > 0 ? "warning" : "default"}
        />
        <StatCard
          icon={Send}
          label={t("stat_applications")}
          value={overview?.applications.pending ?? 0}
          hint={overview ? `${overview.applications.total} ${t("stat_total")}` : undefined}
          href="/applications"
          loading={!overview}
        />
        <StatCard
          icon={Sparkles}
          label={t("credits")}
          value={overview?.credits ?? user?.credits ?? 0}
          loading={!overview}
          tone="premium"
          action={<BuyCreditsButton compact />}
        />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Today's schedule */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <CalendarDays size={15} className="text-brand-600" /> {t("today_schedule")}
              </h2>
              <Link href="/calendar" className="text-xs font-medium text-brand-600 hover:underline">
                {t("view_all")} <ChevronRight size={14} className="inline align-[-0.2em]" />
              </Link>
            </div>
            {!overview ? (
              <Skeleton className="mt-3 h-14" />
            ) : overview.today_lessons.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">{t("no_lessons_today")}</p>
            ) : (
              <div className="mt-3 space-y-2">
                {overview.today_lessons.map((occ, i) => (
                  <Link
                    key={`${occ.lesson_id}-${i}`}
                    href="/calendar"
                    className="flex items-center gap-3 rounded-[var(--radius-control)] border border-line px-3 py-2.5 transition-colors hover:bg-surface-subtle"
                  >
                    <span
                      className="h-8 w-1 shrink-0 rounded-full"
                      style={{ backgroundColor: studentColor(occ.student.id) }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-ink">{occ.title}</div>
                      <div className="truncate text-xs text-ink-muted">{occ.student.name}</div>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-ink-secondary">
                      {fmtTime(new Date(occ.starts_at))}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Recent exams */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <FileText size={15} className="text-brand-600" /> {t("recent_exams")}
              </h2>
              <Link href="/exams" className="text-xs font-medium text-brand-600 hover:underline">
                {t("view_all")} <ChevronRight size={14} className="inline align-[-0.2em]" />
              </Link>
            </div>
            {!overview ? (
              <Skeleton className="mt-3 h-20" />
            ) : overview.exams.recent.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">
                {t("no_exams")}{" "}
                <Link href="/new" className="font-medium text-brand-600 hover:underline">
                  {t("create_first")}
                </Link>
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {overview.exams.recent.map((exam) => (
                  <Link
                    key={exam.id}
                    href={exam.variant_count > 1 || exam.processing ? "/exams" : `/sets/${exam.id}`}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line px-3 py-2.5 transition-colors hover:bg-surface-subtle"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-ink">{exam.title}</div>
                      <div className="text-xs text-ink-muted">
                        {exam.language}
                        {exam.variant_count > 1 ? ` · ${exam.variant_count} ${t("variants")}` : ""}
                      </div>
                    </div>
                    {exam.processing ? (
                      <Badge tone="warning" className="animate-pulse">
                        {t("preparing")}
                      </Badge>
                    ) : exam.failed ? (
                      <Badge tone="danger">{t("failed_status")}</Badge>
                    ) : null}
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {/* Recent applications */}
          {overview && overview.applications.recent.length > 0 && (
            <Card>
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Send size={15} className="text-brand-600" /> {t("my_applications")}
                </h2>
                <Link href="/applications" className="text-xs font-medium text-brand-600 hover:underline">
                  {t("view_all")} <ChevronRight size={14} className="inline align-[-0.2em]" />
                </Link>
              </div>
              <div className="mt-3 space-y-2">
                {overview.applications.recent.map((app) => (
                  <Link
                    key={app.id}
                    href={app.job ? `/jobs/${app.job.id}` : "/applications"}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line px-3 py-2.5 transition-colors hover:bg-surface-subtle"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-ink">
                        {app.job?.title ?? t("job_deleted")}
                      </div>
                      <div className="truncate text-xs text-ink-muted">{app.job?.organization}</div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClasses(app.status)}`}>
                      {statusLabel[app.status]}
                    </span>
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Right rail */}
        <div className="space-y-5">
          {!overview ? (
            <SkeletonCard />
          ) : (
            <GoPremiumCard
              premium={overview.premium}
              onActivated={(state) => setOverview({ ...overview, premium: state })}
            />
          )}

          {overview && !overview.profile.is_public && (
            <Card>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Eye size={15} className="text-brand-600" /> {t("profile_nudge_title")}
              </h3>
              <p className="mt-2 text-sm text-ink-secondary">{t("profile_nudge_text")}</p>
              <Link
                href="/profile/public"
                className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline"
              >
                {t("edit_public_profile")} <ChevronRight size={14} className="inline align-[-0.2em]" />
              </Link>
            </Card>
          )}
        </div>
      </div>
    </FadeIn>
  );
}

export default function DashboardPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <TeacherHome />
    </RequireRole>
  );
}
