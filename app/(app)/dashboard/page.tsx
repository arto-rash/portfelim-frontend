"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ChevronRight,
  ClipboardCheck,
  FileText,
  FolderUp,
  Gift,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { api, type TeacherOverview } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { BuyCreditsButton } from "@/components/BuyCreditsButton";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Skeleton } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

/** The three AI creators — the heart of the product, front and center. */
const CREATORS: { href: string; icon: LucideIcon; titleKey: MessageKey; subKey: MessageKey }[] = [
  { href: "/new", icon: FileText, titleKey: "nav_new_exam", subKey: "dash_test_sub" },
  { href: "/new?purpose=homework", icon: ClipboardCheck, titleKey: "new_homework", subKey: "dash_hw_sub" },
  { href: "/materials/new", icon: FolderUp, titleKey: "new_material", subKey: "dash_res_sub" },
];

function TeacherHome() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [overview, setOverview] = useState<TeacherOverview | null>(null);

  useEffect(() => {
    api.teacherOverview().then(setOverview).catch(() => {});
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("greeting_morning") : hour < 18 ? t("greeting_day") : t("greeting_evening");
  const firstName = user?.name.split(" ")[0] ?? "";

  return (
    <FadeIn className="mx-auto max-w-5xl px-4 py-8">
      {/* Greeting + credits, one calm row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {greeting}, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{t("home_sub")}</p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 shadow-card">
          <Sparkles size={15} className="text-premium" />
          <span className="text-sm font-semibold tabular-nums text-ink">
            {overview?.credits ?? user?.credits ?? 0}
          </span>
          <span className="text-sm text-ink-muted">{t("credits")}</span>
          <BuyCreditsButton compact />
        </div>
      </div>

      {/* The three AI creators */}
      <h2 className="mt-8 text-xs font-semibold uppercase tracking-widest text-ink-muted">
        {t("dash_create_title")}
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {CREATORS.map(({ href, icon: Icon, titleKey, subKey }) => (
          <Link
            key={href}
            href={href}
            className="group relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift"
          >
            <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-brand-50 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
              <Icon size={20} />
            </span>
            <div className="mt-3 flex items-center gap-1 font-display text-base font-bold text-ink">
              {t(titleKey)}
              <ChevronRight size={15} className="text-ink-muted transition-transform group-hover:translate-x-0.5" />
            </div>
            <p className="mt-1 text-sm text-ink-secondary">{t(subKey)}</p>
          </Link>
        ))}
      </div>

      {/* Work in progress: stats + recent */}
      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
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
              <Skeleton className="mt-3 h-24" />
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
        </div>

        {/* Right rail: what needs attention */}
        <div className="space-y-3">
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
          {FEATURES.referrals && (
            <Link
              href="/invite"
              className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Gift size={17} />
              </span>
              <span className="text-sm font-medium text-ink">{t("invite_title")}</span>
            </Link>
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
