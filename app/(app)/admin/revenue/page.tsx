"use client";

import { useCallback, useEffect, useState } from "react";
import { Crown, Sparkles, TrendingUp, Wallet } from "lucide-react";
import { api, type RevenueReport } from "@/lib/api";
import { dayToDate, fmtBakuDateTime, fmtDate } from "@/lib/date";
import { useI18n } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Field, Select } from "@/components/ui/Field";
import { StatCard } from "@/components/ui/StatCard";
import { Pagination } from "@/components/Pagination";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";
import { DatePicker } from "@/components/ui/DatePicker";

function AdminRevenue() {
  const { t, lang } = useI18n();
  const [report, setReport] = useState<RevenueReport | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setReport(
      await api.adminRevenue({ from: from || undefined, to: to || undefined, kind: kind || undefined, page }),
    );
  }, [from, to, kind, page]);

  useEffect(() => {
    load();
  }, [load]);

  const maxDay = report ? Math.max(1, ...report.by_day.map((d) => d.total_azn)) : 1;

  return (
    <FadeIn className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("admin_revenue_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("admin_revenue_sub")}</p>

      {/* Summary */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <StatCard
          icon={Wallet}
          label={t("admin_revenue_total")}
          value={report ? `${report.summary.total_azn} AZN` : "–"}
          loading={!report}
          tone="success"
        />
        <StatCard
          icon={TrendingUp}
          label={t("admin_revenue_count")}
          value={report?.summary.count ?? 0}
          loading={!report}
        />
      </div>

      {/* Filters */}
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Field label={t("admin_revenue_from")}>
          <DatePicker
            value={from}
            onChange={(iso) => {
              setPage(1);
              setFrom(iso);
            }}
          />
        </Field>
        <Field label={t("admin_revenue_to")}>
          <DatePicker
            value={to}
            onChange={(iso) => {
              setPage(1);
              setTo(iso);
            }}
          />
        </Field>
        <Field label={t("admin_revenue_kind")}>
          <Select
            value={kind}
            onChange={(e) => {
              setPage(1);
              setKind(e.target.value);
            }}
          >
            <option value="">{t("admin_revenue_all")}</option>
            <option value="credits">{t("admin_revenue_credits")}</option>
            <option value="premium">{t("premium_badge")}</option>
          </Select>
        </Field>
      </div>

      {/* Per-day mini bar chart */}
      {report && report.by_day.length > 0 && (
        <Card className="mt-5">
          <h2 className="text-sm font-semibold text-ink">{t("admin_revenue_by_day")}</h2>
          <div className="mt-3 space-y-1.5">
            {report.by_day.slice(0, 10).map((d) => (
              <div key={d.day} className="flex items-center gap-3 text-xs">
                <span className="w-20 shrink-0 text-ink-muted">
                  {fmtDate(dayToDate(d.day), lang, { day: "numeric", month: "short" })}
                </span>
                <div className="h-4 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-success"
                    style={{ width: `${Math.max(4, (d.total_azn / maxDay) * 100)}%` }}
                  />
                </div>
                <span className="w-16 shrink-0 text-right font-medium text-ink">{d.total_azn} AZN</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Transactions table */}
      {!report ? (
        <div className="mt-5">
          <SkeletonRows rows={6} />
        </div>
      ) : report.purchases.data.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink-muted">{t("admin_revenue_none")}</p>
      ) : (
        <>
          <div className="mt-5 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-card">
            <div className="hidden bg-surface-subtle px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted sm:grid sm:grid-cols-[1fr_auto_auto_auto] sm:gap-4">
              <span>{t("admin_revenue_customer")}</span>
              <span>{t("admin_revenue_kind")}</span>
              <span className="text-right">{t("admin_revenue_when")}</span>
              <span className="text-right">{t("admin_revenue_amount")}</span>
            </div>
            {report.purchases.data.map((row, i) => (
              <div
                key={row.id}
                className={`grid grid-cols-2 gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center ${
                  i > 0 ? "border-t border-line" : ""
                }`}
              >
                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <div className="truncate text-sm font-medium text-ink">{row.user?.name ?? "–"}</div>
                  <div className="truncate text-xs text-ink-muted">{row.description}</div>
                </div>
                <Badge tone={row.kind === "premium" ? "premium" : "brand"} size="sm">
                  {row.kind === "premium" ? (
                    <Crown size={10} />
                  ) : (
                    <Sparkles size={10} />
                  )}
                  {row.kind === "premium" ? t("premium_badge") : t("admin_revenue_credits")}
                </Badge>
                <span className="text-xs text-ink-muted sm:text-right">
                  {fmtBakuDateTime(row.created_at, lang)}
                </span>
                <span className="text-right text-sm font-bold text-success">+{row.amount_azn} AZN</span>
              </div>
            ))}
          </div>
          <Pagination
            page={report.purchases.current_page}
            lastPage={report.purchases.last_page}
            onChange={setPage}
          />
        </>
      )}
    </FadeIn>
  );
}

export default function AdminRevenuePage() {
  return (
    <RequireAdmin>
      <AdminRevenue />
    </RequireAdmin>
  );
}
