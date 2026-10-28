"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Briefcase,
  Crown,
  FileText,
  FolderOpen,
  GraduationCap,
  Send,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  Wallet,
  ChevronRight,
  ClipboardCheck,
  Inbox,
  Layers,
  ListChecks,
  Newspaper,
  Wand2,
} from "lucide-react";
import { api, avatarSrc, type AdminOverview } from "@/lib/api";
import { fmtBakuDate } from "@/lib/date";
import { useI18n } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Avatar } from "@/components/ui/Avatar";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

const ROLE_TONE = {
  teacher: "brand",
  staff: "info",
  student: "success",
} as const;

function AdminDashboard() {
  const { t, lang } = useI18n();
  const [data, setData] = useState<AdminOverview | null>(null);

  useEffect(() => {
    api.adminOverview().then(setData).catch(() => {});
  }, []);

  return (
    <FadeIn className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-white">
          <ShieldCheck size={16} />
        </span>
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("admin_home_title")}</h1>
          <p className="text-sm text-ink-muted">{t("admin_home_sub")}</p>
        </div>
      </div>

      {/* Revenue banner */}
      <Link
        href="/admin/revenue"
        className="mt-6 flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-success/25 bg-success-bg p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift"
      >
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-success">
            <Wallet size={15} /> {t("admin_revenue_total")}
          </div>
          <div className="mt-1 font-display text-3xl font-bold text-ink">
            {data ? `${data.revenue.total_azn} AZN` : "–"}
          </div>
        </div>
        <div className="text-right text-sm">
          <div className="text-ink-muted">{t("admin_revenue_this_month")}</div>
          <div className="font-display text-lg font-bold text-ink">
            {data ? `${data.revenue.this_month_azn} AZN` : "–"}
          </div>
        </div>
      </Link>

      {/* Primary metrics */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={Users} label={t("admin_stat_users")} value={data?.users.total ?? 0} hint={data ? `+${data.users.new_this_week} ${t("stat_this_week")}` : undefined} loading={!data} />
        <StatCard
          icon={FileText}
          label={t("admin_stat_exams")}
          value={data?.content.exams ?? 0}
          hint={
            data
              ? [
                  t("admin_n_variants").replace("{n}", String(data.content.exam_variants)),
                  t("admin_n_this_week").replace("{n}", String(data.content.exams_7d)),
                ].join(" · ")
              : undefined
          }
          loading={!data}
        />
        <StatCard icon={Briefcase} label={t("admin_stat_open_jobs")} value={data?.jobs.open ?? 0} hint={data ? `${data.jobs.total} ${t("stat_total")}` : undefined} loading={!data} />
        <StatCard icon={Crown} label={t("admin_stat_premium")} value={data?.premium.active ?? 0} hint={data ? `${data.premium.mrr_azn} AZN/${t("premium_per_month")}` : undefined} tone="premium" loading={!data} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* User breakdown */}
          <Card>
            <h2 className="text-sm font-semibold text-ink">{t("admin_users_by_role")}</h2>
            {!data ? (
              <div className="mt-3 grid grid-cols-3 gap-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-3 gap-3">
                <RoleTile
                  icon={GraduationCap}
                  label={t("role_teacher")}
                  value={data.users.teachers}
                  sub={t("admin_teachers_public").replace("{n}", String(data.content.public_profiles))}
                />
                <RoleTile icon={Briefcase} label={t("role_staff")} value={data.users.staff} />
                <RoleTile icon={UserRound} label={t("role_student")} value={data.users.students} />
              </div>
            )}
            <Link href="/admin/users" className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">
              {t("admin_manage_users")} <ChevronRight size={14} className="inline align-[-0.2em]" />
            </Link>
          </Card>

          {/* Content + engagement */}
          <Card>
            <h2 className="text-sm font-semibold text-ink">{t("admin_platform_activity")}</h2>
            {/* Exams count as exams (variant groups), with what's inside them;
                shared tests, class homework and their answers apart. */}
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
              <MiniStat icon={FileText} label={t("admin_stat_exams")} value={data?.content.exams} />
              <MiniStat icon={Layers} label={t("admin_stat_variants")} value={data?.content.exam_variants} />
              <MiniStat icon={ListChecks} label={t("admin_stat_questions")} value={data?.content.questions} />
              <MiniStat icon={Wand2} label={t("admin_stat_refined")} value={data?.content.refined} />
              <MiniStat icon={Sparkles} label={t("admin_stat_shared_tests")} value={data?.content.shared_tests} />
              <MiniStat icon={ClipboardCheck} label={t("nav_homework")} value={data?.content.homework} />
              <MiniStat icon={Inbox} label={t("admin_stat_submissions")} value={data?.content.submissions} />
              <MiniStat icon={FolderOpen} label={t("nav_materials")} value={data?.content.materials} />
              <MiniStat icon={UserRound} label={t("admin_public_profiles")} value={data?.content.public_profiles} />
              <MiniStat icon={Send} label={t("admin_applications")} value={data?.jobs.applications} />
            </div>
          </Card>
        </div>

        {/* Recent signups */}
        <Card>
          <h2 className="text-sm font-semibold text-ink">{t("admin_recent_signups")}</h2>
          {!data ? (
            <div className="mt-3 space-y-2">
              <SkeletonCard />
            </div>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {data.recent_users.map((u) => (
                <li key={u.id} className="flex items-center gap-2.5">
                  <Avatar name={u.name} src={avatarSrc(u.avatar_slug)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-ink">{u.name}</div>
                    <div className="truncate text-xs text-ink-muted">
                      {fmtBakuDate(u.created_at, lang)}
                    </div>
                  </div>
                  <Badge tone={ROLE_TONE[u.role] ?? "neutral"} size="sm">
                    {t(`role_${u.role}` as "role_teacher")}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Quick actions */}
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <QuickLink href="/admin/analytics" icon={BarChart3} label={t("nav_admin_analytics")} />
        <QuickLink href="/admin/users" icon={Users} label={t("nav_admin_users")} />
        <QuickLink href="/admin/jobs" icon={Briefcase} label={t("nav_admin_jobs")} />
        <QuickLink href="/admin/resources" icon={FolderOpen} label={t("nav_admin_resources")} />
        <QuickLink href="/admin/blog" icon={Newspaper} label={t("nav_admin_blog")} />
      </div>
    </FadeIn>
  );
}

function RoleTile({ icon: Icon, label, value, sub }: { icon: typeof Users; label: string; value: number; sub?: string }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-line bg-surface-muted p-3 text-center">
      <Icon size={16} className="mx-auto text-ink-muted" />
      <div className="mt-1 font-display text-xl font-bold text-ink">{value}</div>
      <div className="text-[11px] text-ink-muted">{label}</div>
      {sub && <div className="mt-1 text-xs font-semibold text-emerald-700">{sub}</div>}
    </div>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: typeof Users; label: string; value?: number }) {
  return (
    <div className="flex items-center gap-2">
      <Icon size={15} className="text-ink-muted" />
      <div>
        <div className="font-display text-base font-bold text-ink">{value ?? "–"}</div>
        <div className="text-[11px] text-ink-muted">{label}</div>
      </div>
    </div>
  );
}

function QuickLink({ href, icon: Icon, label }: { href: string; icon: typeof Users; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm font-medium text-ink shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift"
    >
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
        <Icon size={16} />
      </span>
      {label}
    </Link>
  );
}

export default function AdminPage() {
  return (
    <RequireAdmin>
      <AdminDashboard />
    </RequireAdmin>
  );
}
