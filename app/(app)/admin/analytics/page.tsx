"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BarChart3, Eye, Route, UserCheck, UserPlus, Users } from "lucide-react";
import {
  api,
  type AnalyticsBreakdownRow,
  type AnalyticsDimension,
  type AnalyticsReport,
  type AnalyticsSite,
  type AnalyticsUtmVisit,
  type Paginated,
} from "@/lib/api";
import { addDays, toDateInput } from "@/lib/date";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { publicProfileUrl } from "@/lib/links";
import { RequireAdmin } from "@/components/RequireAdmin";
import { Pagination } from "@/components/Pagination";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chips } from "@/components/ui/Chips";
import { DatePicker } from "@/components/ui/DatePicker";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { StatCard } from "@/components/ui/StatCard";
import { SkeletonPage, SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";
import { BreakdownCard, BreakdownRows } from "@/components/admin/BreakdownCard";
import { TimeSeriesChart } from "@/components/admin/TimeSeriesChart";
import { UtmVisitCard, UtmVisitRows } from "@/components/admin/UtmVisitList";

/**
 * Site analytics: what the visitors of jabish.az and app.jabish.az did, by
 * day, over a chosen period. Cookieless on purpose — see the API's Ingest
 * service — so "unique visitors" is a monthly-salted hash, not a person.
 *
 * The period and site live in the URL: a range worth looking at is a range
 * worth sending to a colleague, and the back button then does what it should.
 */

type Preset = "today" | "7d" | "30d" | "month" | "prev_month" | "custom";

const PRESETS: Exclude<Preset, "custom">[] = ["today", "7d", "30d", "month", "prev_month"];
const PRESET_LABEL: Record<Preset, MessageKey> = {
  today: "admin_analytics_range_today",
  "7d": "admin_analytics_range_7d",
  "30d": "admin_analytics_range_30d",
  month: "admin_analytics_range_month",
  prev_month: "admin_analytics_range_prev_month",
  custom: "admin_analytics_range_custom",
};

const SITES: AnalyticsSite[] = ["all", "landing", "app"];

const DIMENSIONS: { id: AnalyticsDimension; key: MessageKey }[] = [
  { id: "pages", key: "admin_analytics_top_pages" },
  { id: "entry_pages", key: "admin_analytics_entry_pages" },
  { id: "referrers", key: "admin_analytics_referrers" },
  { id: "teachers", key: "admin_analytics_top_teachers" },
  { id: "countries", key: "admin_analytics_countries" },
  { id: "cities", key: "admin_analytics_cities" },
  { id: "devices", key: "admin_analytics_devices" },
  { id: "browsers", key: "admin_analytics_browsers" },
  { id: "os", key: "admin_analytics_os" },
  { id: "languages", key: "admin_analytics_languages" },
  { id: "utm_sources", key: "admin_analytics_utm_sources" },
  { id: "utm_campaigns", key: "admin_analytics_utm_campaigns" },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function presetRange(preset: Exclude<Preset, "custom">): { from: string; to: string } {
  const today = new Date();
  const to = toDateInput(today);

  switch (preset) {
    case "today":
      return { from: to, to };
    case "7d":
      return { from: toDateInput(addDays(today, -6)), to };
    case "30d":
      return { from: toDateInput(addDays(today, -29)), to };
    case "month":
      return { from: toDateInput(new Date(today.getFullYear(), today.getMonth(), 1)), to };
    case "prev_month": {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const last = new Date(today.getFullYear(), today.getMonth(), 0);
      return { from: toDateInput(first), to: toDateInput(last) };
    }
  }
}

/** "1:05" — language-neutral, unlike "1m 5s". */
function duration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function AdminAnalytics() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();

  const state = useMemo(() => {
    const siteParam = searchParams.get("site");
    const site: AnalyticsSite = siteParam === "landing" || siteParam === "app" ? siteParam : "all";
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    if (from && to && ISO.test(from) && ISO.test(to) && from <= to) {
      return { site, preset: "custom" as Preset, from, to };
    }
    const rangeParam = searchParams.get("range");
    const preset = (PRESETS as string[]).includes(rangeParam ?? "")
      ? (rangeParam as Exclude<Preset, "custom">)
      : "30d";
    return { site, preset: preset as Preset, ...presetRange(preset) };
  }, [searchParams]);

  const { site, preset, from, to } = state;

  const navigate = useCallback(
    (patch: { site?: AnalyticsSite; preset?: Preset; from?: string; to?: string }) => {
      const next = new URLSearchParams();
      const nextSite = patch.site ?? site;
      if (nextSite !== "all") next.set("site", nextSite);

      const nextPreset = patch.preset ?? preset;
      if (nextPreset === "custom") {
        next.set("from", patch.from ?? from);
        next.set("to", patch.to ?? to);
      } else if (nextPreset !== "30d") {
        next.set("range", nextPreset);
      }

      const qs = next.toString();
      router.replace(`/admin/analytics${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [router, site, preset, from, to],
  );

  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;

    // Kicked off in a microtask so the effect body never sets state itself.
    queueMicrotask(async () => {
      if (!alive) return;
      setLoading(true);
      setError(false);
      try {
        const next = await api.adminAnalytics({ from, to, site });
        if (alive) setReport(next);
      } catch {
        if (alive) setError(true);
      } finally {
        if (alive) setLoading(false);
      }
    });

    return () => {
      alive = false;
    };
  }, [from, to, site, attempt]);

  // ---- "View all" modal -------------------------------------------------
  const [modal, setModal] = useState<{ dimension: AnalyticsDimension; page: number } | null>(null);
  const [modalRows, setModalRows] = useState<Paginated<AnalyticsBreakdownRow> | null>(null);

  useEffect(() => {
    if (!modal) return;
    let alive = true;

    queueMicrotask(async () => {
      if (!alive) return;
      setModalRows(null);
      try {
        const rows = await api.adminAnalyticsBreakdown({ ...modal, from, to, site });
        if (alive) setModalRows(rows);
      } catch {
        if (alive) setModalRows({ data: [], current_page: 1, last_page: 1, per_page: 25, total: 0 });
      }
    });

    return () => {
      alive = false;
    };
  }, [modal, from, to, site]);

  // ---- "View all" for UTM visits -----------------------------------------
  const [utmPage, setUtmPage] = useState<number | null>(null);
  const [utmRows, setUtmRows] = useState<Paginated<AnalyticsUtmVisit> | null>(null);

  useEffect(() => {
    if (utmPage === null) return;
    let alive = true;

    queueMicrotask(async () => {
      if (!alive) return;
      setUtmRows(null);
      try {
        const rows = await api.adminAnalyticsUtmVisits({ page: utmPage, from, to, site });
        if (alive) setUtmRows(rows);
      } catch {
        if (alive) setUtmRows({ data: [], current_page: 1, last_page: 1, per_page: 25, total: 0 });
      }
    });

    return () => {
      alive = false;
    };
  }, [utmPage, from, to, site]);

  // ---- Labels ----------------------------------------------------------
  const regionNames = useMemo(() => {
    try {
      // ICU has no Azerbaijani region names on most engines; English reads fine there.
      return new Intl.DisplayNames([lang === "az" ? "en" : lang], { type: "region" });
    } catch {
      return null;
    }
  }, [lang]);

  const formatters: Partial<Record<AnalyticsDimension, (key: string) => string>> = {
    countries: (key) => {
      try {
        return regionNames?.of(key) ?? key;
      } catch {
        return key;
      }
    },
    devices: (key) =>
      key === "desktop"
        ? t("admin_analytics_device_desktop")
        : key === "mobile"
          ? t("admin_analytics_device_mobile")
          : key === "tablet"
            ? t("admin_analytics_device_tablet")
            : t("admin_analytics_other"),
    browsers: (key) => (key === "Other" ? t("admin_analytics_other") : key),
    os: (key) => (key === "Other" ? t("admin_analytics_other") : key),
  };

  const rowsProps = (dimension: AnalyticsDimension) => ({
    formatKey: formatters[dimension],
    linkFor:
      dimension === "teachers" ? (row: AnalyticsBreakdownRow) => publicProfileUrl(row.key) : undefined,
    extra:
      dimension === "teachers"
        ? {
            label: t("admin_analytics_col_contacts"),
            value: (row: AnalyticsBreakdownRow) => row.contact_reveals ?? 0,
          }
        : undefined,
    columns: { views: t("admin_analytics_col_views"), visitors: t("admin_analytics_col_visitors") },
    emptyLabel: t("admin_analytics_none"),
  });

  const utmProps = {
    lang,
    formatCountry: (code: string) => formatters.countries!(code),
    formatDevice: (device: string) => formatters.devices!(device),
    labels: {
      pages: (n: number) => t("admin_analytics_pages_n").replace("{n}", String(n)),
      signedIn: t("admin_analytics_signed_in"),
      empty: t("admin_analytics_none"),
    },
  };

  function delta(current: number, previous: number): string | undefined {
    if (previous === 0) return undefined;
    const pct = Math.round(((current - previous) / previous) * 100);
    return `${pct >= 0 ? "+" : ""}${pct}% ${t("admin_analytics_vs_previous")}`;
  }

  const summary = report?.summary;
  const previous = report?.previous;
  const nothingYet = !!report && !loading && summary!.pageviews === 0 && previous!.pageviews === 0;
  const modalTitle = modal ? t(DIMENSIONS.find((d) => d.id === modal.dimension)!.key) : "";

  return (
    <FadeIn className="mx-auto max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("admin_analytics_title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("admin_analytics_sub")}</p>
        </div>
        {summary && (
          <div className="flex items-center gap-2 text-xs text-ink-muted" title={t("admin_analytics_live_hint")}>
            <Badge tone="success">
              <span className="relative mr-1 inline-flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              {t("admin_analytics_live")}: {summary.live_visitors}
            </Badge>
          </div>
        )}
      </div>

      {/* Controls */}
      <Card className="mt-5">
        <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              {t("admin_analytics_site")}
            </div>
            <Chips
              size="sm"
              options={SITES.map((s) => ({
                id: s,
                label: s === "all" ? t("admin_analytics_site_all") : s === "landing" ? "jabish.az" : "app.jabish.az",
              }))}
              value={site}
              onChange={(next) => navigate({ site: next })}
            />
          </div>
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              {t("admin_analytics_range")}
            </div>
            <Chips
              size="sm"
              options={[...PRESETS, "custom" as const].map((p) => ({ id: p, label: t(PRESET_LABEL[p]) }))}
              value={preset}
              onChange={(next) => navigate({ preset: next })}
            />
          </div>
        </div>
        {preset === "custom" && (
          <div className="mt-4 grid max-w-md gap-3 sm:grid-cols-2">
            <Field label={t("admin_analytics_from")}>
              <DatePicker value={from} max={to} onChange={(iso) => iso && navigate({ from: iso })} />
            </Field>
            <Field label={t("admin_analytics_to")}>
              <DatePicker value={to} min={from} max={toDateInput(new Date())} onChange={(iso) => iso && navigate({ to: iso })} />
            </Field>
          </div>
        )}
      </Card>

      {error ? (
        <div className="mt-10 text-center">
          <p className="text-sm text-danger">{t("admin_analytics_error")}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => setAttempt((n) => n + 1)}>
            {t("admin_analytics_retry")}
          </Button>
        </div>
      ) : nothingYet ? (
        <div className="mt-6">
          <EmptyState icon={BarChart3} title={t("admin_analytics_empty_title")} description={t("admin_analytics_empty_text")} />
        </div>
      ) : (
        <div className={`transition-opacity ${loading && report ? "opacity-60" : ""}`} aria-busy={loading}>
          {/* Before the ingest secret was set, visitors were keyed on Vercel's
              egress address and no location was kept — say so rather than
              letting old numbers pass for exact ones. */}
          {report?.accurate_since && report.range.from < report.accurate_since && (
            <p className="mt-5 text-xs text-ink-muted">
              {t("admin_analytics_accurate_since").replace(
                "{date}",
                new Date(`${report.accurate_since}T00:00:00`).toLocaleDateString(lang),
              )}
            </p>
          )}
          {/* Headline numbers */}
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard
              icon={Eye}
              label={t("admin_analytics_pageviews")}
              value={summary?.pageviews ?? 0}
              hint={summary && previous ? delta(summary.pageviews, previous.pageviews) : undefined}
              loading={!report}
            />
            <StatCard
              icon={Route}
              label={t("admin_analytics_visits")}
              value={summary?.visits ?? 0}
              hint={summary && previous ? delta(summary.visits, previous.visits) : undefined}
              loading={!report}
            />
            <StatCard
              icon={Users}
              label={t("admin_analytics_visitors")}
              value={summary?.visitors ?? 0}
              hint={summary && previous ? delta(summary.visitors, previous.visitors) : undefined}
              loading={!report}
              tone="success"
            />
            <StatCard
              icon={UserCheck}
              label={t("admin_analytics_users")}
              value={summary?.users ?? 0}
              hint={summary && previous ? delta(summary.users, previous.users) : undefined}
              loading={!report}
            />
            <StatCard
              icon={UserPlus}
              label={t("admin_analytics_signups")}
              value={summary?.signups ?? 0}
              hint={summary && previous ? delta(summary.signups, previous.signups) : undefined}
              loading={!report}
              tone="premium"
            />
          </div>

          {/* Engagement */}
          <div className="mt-3 grid grid-cols-3 gap-3">
            {(
              [
                ["admin_analytics_views_per_visit", summary ? String(summary.views_per_visit) : "–"],
                ["admin_analytics_bounce_rate", summary ? `${summary.bounce_rate}%` : "–"],
                ["admin_analytics_avg_duration", summary ? duration(summary.avg_visit_seconds) : "–"],
              ] as [MessageKey, string][]
            ).map(([key, value]) => (
              <Card key={key} padding="md">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{t(key)}</div>
                <div className="mt-1 font-display text-xl font-bold text-ink">{value}</div>
              </Card>
            ))}
          </div>

          {/* Chart */}
          <Card className="mt-5">
            <h2 className="text-sm font-semibold text-ink">
              {t(report?.granularity === "hour" ? "admin_analytics_chart_title_hourly" : "admin_analytics_chart_title")}
            </h2>
            <div className="mt-3">
              <TimeSeriesChart
                data={report?.series ?? []}
                lang={lang}
                labels={{ pageviews: t("admin_analytics_pageviews"), visitors: t("admin_analytics_visitors") }}
                loading={!report}
                emptyLabel={t("admin_analytics_none")}
              />
            </div>
            {report && report.series.length > 0 && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-xs font-medium text-brand-600 hover:underline">
                  {t("admin_analytics_chart_table")}
                </summary>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="text-left text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                      <tr>
                        <th className="py-1 pr-3">
                          {t(report.granularity === "hour" ? "admin_analytics_hour" : "admin_analytics_day")}
                        </th>
                        <th className="py-1 pr-3 text-right">{t("admin_analytics_pageviews")}</th>
                        <th className="py-1 pr-3 text-right">{t("admin_analytics_visits")}</th>
                        <th className="py-1 pr-3 text-right">{t("admin_analytics_visitors")}</th>
                        <th className="py-1 pr-3 text-right">{t("admin_analytics_users")}</th>
                        <th className="py-1 text-right">{t("admin_analytics_signups")}</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums text-ink">
                      {report.series.map((d) => (
                        <tr key={`${d.day}-${d.hour ?? ""}`} className="border-t border-line">
                          <td className="py-1 pr-3">{d.hour ?? d.day}</td>
                          <td className="py-1 pr-3 text-right">{d.pageviews}</td>
                          <td className="py-1 pr-3 text-right">{d.visits}</td>
                          <td className="py-1 pr-3 text-right">{d.visitors}</td>
                          <td className="py-1 pr-3 text-right">{d.users}</td>
                          <td className="py-1 text-right">{d.signups}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </Card>

          {/* Breakdowns */}
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {DIMENSIONS.map(({ id, key }) => (
              <BreakdownCard
                key={id}
                title={t(key)}
                rows={report?.breakdowns[id] ?? []}
                loading={!report}
                viewAllLabel={t("admin_analytics_view_all")}
                onViewAll={() => setModal({ dimension: id, page: 1 })}
                {...rowsProps(id)}
              />
            ))}
          </div>

          {/* Tagged visits, one by one — when each came in */}
          <div className="mt-5">
            <UtmVisitCard
              title={t("admin_analytics_utm_visits")}
              hint={t("admin_analytics_utm_visits_hint")}
              visits={report?.utm_visits ?? []}
              loading={!report}
              viewAllLabel={t("admin_analytics_view_all")}
              onViewAll={() => setUtmPage(1)}
              {...utmProps}
            />
          </div>
        </div>
      )}

      <div className="mt-8 border-t border-line pt-4 text-xs text-ink-muted">
        <p>{t("admin_analytics_visitors_note")}</p>
        <p className="mt-1">
          <a
            href="https://jabish.az/?jb_ignore=1"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-600 hover:underline"
          >
            {t("admin_analytics_exclude_me")}
          </a>{" "}
          {t("admin_analytics_exclude_hint")}
        </p>
      </div>

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modalTitle} size="lg">
        {!modalRows ? (
          <SkeletonRows rows={8} />
        ) : (
          <>
            {modal && <BreakdownRows rows={modalRows.data} {...rowsProps(modal.dimension)} />}
            {modalRows.last_page > 1 && modal && (
              <Pagination
                page={modalRows.current_page}
                lastPage={modalRows.last_page}
                onChange={(page) => setModal({ ...modal, page })}
              />
            )}
          </>
        )}
      </Modal>

      <Modal open={utmPage !== null} onClose={() => setUtmPage(null)} title={t("admin_analytics_utm_visits")} size="lg">
        {!utmRows ? (
          <SkeletonRows rows={8} />
        ) : (
          <>
            <UtmVisitRows visits={utmRows.data} {...utmProps} />
            {utmRows.last_page > 1 && (
              <Pagination page={utmRows.current_page} lastPage={utmRows.last_page} onChange={(page) => setUtmPage(page)} />
            )}
          </>
        )}
      </Modal>
    </FadeIn>
  );
}

export default function AdminAnalyticsPage() {
  return (
    <RequireAdmin>
      <Suspense fallback={<SkeletonPage />}>
        <AdminAnalytics />
      </Suspense>
    </RequireAdmin>
  );
}
