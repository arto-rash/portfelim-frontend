"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderUp,
  Gift,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { api, type FoundingSpots, type RecentSet, type TeacherOverview } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { BuyCreditsButton } from "@/components/BuyCreditsButton";
import { RetryButton } from "@/components/RetryButton";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

/** The three AI creators — the heart of the product, front and center. */
const CREATORS: {
  href: string;
  icon: LucideIcon;
  titleKey: MessageKey;
  subKey: MessageKey;
  chip: string;
}[] = [
  // One hue per creator so the row reads as three distinct doors, not one
  // repeated card. Hover still floods brand — the action color stays shared.
  { href: "/new", icon: FileText, titleKey: "nav_new_exam", subKey: "dash_test_sub", chip: "bg-brand-50 text-brand-600" },
  { href: "/new?purpose=homework", icon: ClipboardCheck, titleKey: "new_homework", subKey: "dash_hw_sub", chip: "bg-teal-50 text-teal-600" },
  { href: "/materials/new", icon: FolderUp, titleKey: "new_material", subKey: "dash_res_sub", chip: "bg-amber-50 text-amber-600" },
];

function CreateCard({ href, icon: Icon, titleKey, subKey, chip }: (typeof CREATORS)[number]) {
  const { t } = useI18n();
  return (
    <Link
      href={href}
      className="group relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift"
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-brand-50 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
      <span className={`grid h-11 w-11 place-items-center rounded-xl transition-colors group-hover:bg-brand-600 group-hover:text-white ${chip}`}>
        <Icon size={20} />
      </span>
      <div className="mt-3 flex items-center gap-1 font-display text-base font-bold text-ink">
        {t(titleKey)}
        <ChevronRight size={15} className="text-ink-muted transition-transform group-hover:translate-x-0.5" />
      </div>
      <p className="mt-1 text-sm text-ink-secondary">{t(subKey)}</p>
    </Link>
  );
}

function itemHref(item: RecentSet, listHref: string): string {
  return item.variant_count > 1 || item.processing ? listHref : `/sets/${item.id}`;
}

/** A recent-work column (exams or homework) — balanced, equal-height. */
function RecentColumn({
  icon: Icon,
  titleKey,
  total,
  items,
  loading,
  listHref,
  newHref,
  emptyKey,
  onRetried,
}: {
  icon: LucideIcon;
  titleKey: MessageKey;
  total: number;
  items: RecentSet[];
  loading: boolean;
  listHref: string;
  newHref: string;
  emptyKey: MessageKey;
  onRetried?: () => void;
}) {
  const { t } = useI18n();
  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Icon size={15} className="text-brand-600" /> {t(titleKey)}
          {total > 0 && (
            <span className="rounded-full bg-surface-subtle px-1.5 py-0.5 text-xs font-medium text-ink-muted">
              {total}
            </span>
          )}
        </h2>
        <Link href={listHref} className="text-xs font-medium text-brand-600 hover:underline">
          {t("view_all")} <ChevronRight size={13} className="inline align-[-0.15em]" />
        </Link>
      </div>

      {loading ? (
        <Skeleton className="mt-3 h-24" />
      ) : items.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">
          {t(emptyKey)}{" "}
          <Link href={newHref} className="font-medium text-brand-600 hover:underline">
            {t("create_first")}
          </Link>
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {items.map((item) => (
            <Link
              key={item.id}
              href={itemHref(item, listHref)}
              className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line px-3 py-2.5 transition-colors hover:bg-surface-subtle"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-ink">{item.title}</div>
                <div className="text-xs text-ink-muted">
                  {item.language}
                  {item.variant_count > 1 ? ` · ${item.variant_count} ${t("variants")}` : ""}
                </div>
              </div>
              {item.processing ? (
                <Badge tone="warning" className="animate-pulse">
                  {t("preparing")}
                </Badge>
              ) : item.failed ? (
                item.variant_count === 1 ? (
                  <span className="flex shrink-0 items-center gap-2">
                    <Badge tone="danger">{t("failed_status")}</Badge>
                    <RetryButton id={item.id} onDone={onRetried} />
                  </span>
                ) : (
                  <Badge tone="danger">{t("failed_status")}</Badge>
                )
              ) : (
                <ChevronRight size={15} className="shrink-0 text-ink-muted" />
              )}
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}

function TeacherHome() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [overview, setOverview] = useState<TeacherOverview | null>(null);
  const [spots, setSpots] = useState<FoundingSpots | null>(null);

  const loadOverview = useCallback(() => {
    api.teacherOverview().then(setOverview).catch(() => {});
  }, []);

  useEffect(() => {
    loadOverview();
    api.foundingSpots().then(setSpots).catch(() => {});
  }, [loadOverview]);

  const foundingNo = user?.founding_member_no ?? null;

  const firstName = user?.name.split(" ")[0] ?? "";
  const toGrade = overview?.quizzes.ungraded_submissions ?? 0;

  return (
    <FadeIn className="mx-auto max-w-5xl px-4 py-8">
      {/* Greeting + credits */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {t("greeting")}, <span className="mark-swipe">{firstName}</span> 👋
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{t("home_sub")}</p>
        </div>
        {FEATURES.credits && (
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 shadow-card">
            <Sparkles size={15} className="text-premium" />
            <span className="text-sm font-semibold tabular-nums text-ink">
              {overview?.credits ?? user?.credits ?? 0}
            </span>
            <span className="text-sm text-ink-muted">{t("credits")}</span>
            <BuyCreditsButton compact />
          </div>
        )}
      </div>

      {/* Founding teacher (Teachers' Day 2026): the gift, said once, quietly. */}
      {foundingNo && (
        <p className="mt-4 rounded-[var(--radius-card)] border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-ink">
          🎉 {t("founding_badge").replace("{n}", String(foundingNo))}
        </p>
      )}

      {/* Unfinished setup, first thing under the greeting. Shown until the
          profile is actually published, which is also what holds a founding
          spot — so while spots remain it says exactly that. Disappears on its
          own once published, in the wizard or in the profile editor. */}
      {overview && !overview.profile.is_public && (
        <Link
          href="/profile/public"
          className="mt-4 flex items-center gap-3 rounded-[var(--radius-card)] border border-amber-200 bg-amber-50 px-4 py-3 transition-shadow hover:shadow-card"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-700">
            <UserRound size={18} />
          </span>
          <span className="text-sm text-ink">
            <span className="font-semibold">{t("profile_public_off")}.</span>{" "}
            {spots && spots.left > 0 && !foundingNo
              ? t("founding_hold_spot").replace("{left}", String(spots.left))
              : t("ob_nudge")}
          </span>
          <span className="ml-auto hidden shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white sm:inline">
            {t("publish")}
          </span>
          <ChevronRight size={16} className="shrink-0 text-amber-700 sm:hidden" />
        </Link>
      )}

      {/* The three AI creators */}
      <h2 className="mt-8 text-xs font-semibold uppercase tracking-widest text-ink-muted">
        {t("dash_create_title")}
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {CREATORS.map((c) => (
          <CreateCard key={c.href} {...c} />
        ))}
      </div>

      {/* Needs attention — only when there's something to grade */}
      {toGrade > 0 && (
        <Link
          href="/quizzes"
          className="mt-4 flex items-center gap-3 rounded-[var(--radius-card)] border border-warning/30 bg-warning-bg px-4 py-3 transition-shadow hover:shadow-card"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-warning/15 text-warning">
            <ClipboardList size={18} />
          </span>
          <span className="text-sm text-ink">
            <span className="font-semibold">{toGrade}</span> {t("dash_needs_grading")}
          </span>
          <ChevronRight size={16} className="ml-auto shrink-0 text-warning" />
        </Link>
      )}

      {/* Recent work — two balanced columns */}
      <div className="mt-6 grid items-stretch gap-4 md:grid-cols-2">
        <RecentColumn
          icon={FileText}
          titleKey="recent_exams"
          total={overview?.exams.total ?? 0}
          items={overview?.exams.recent ?? []}
          loading={!overview}
          listHref="/exams"
          newHref="/new"
          emptyKey="no_exams"
          onRetried={loadOverview}
        />
        <RecentColumn
          icon={ClipboardCheck}
          titleKey="recent_homework"
          total={overview?.homework.total ?? 0}
          items={overview?.homework.recent ?? []}
          loading={!overview}
          listHref="/homework"
          newHref="/new?purpose=homework"
          emptyKey="no_homework"
          onRetried={loadOverview}
        />
      </div>

      {/* Invite — slim, secondary */}
      {FEATURES.referrals && (
        <Link
          href="/invite"
          className="mt-4 flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3.5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <Gift size={17} />
          </span>
          <span className="text-sm font-medium text-ink">{t("invite_title")}</span>
          <ChevronRight size={16} className="ml-auto shrink-0 text-ink-muted" />
        </Link>
      )}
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
