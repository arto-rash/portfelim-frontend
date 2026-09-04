"use client";

import { ExternalLink } from "lucide-react";
import type { AnalyticsBreakdownRow } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * One dimension of the traffic — pages, referrers, countries… — as a ranked
 * list with a proportional bar behind each row. Same idiom as the revenue
 * report's by-day bars, so the console keeps one visual language for "how
 * much of the total is this".
 */
export function BreakdownRows({
  rows,
  formatKey,
  linkFor,
  extra,
  columns,
  emptyLabel,
}: {
  rows: AnalyticsBreakdownRow[];
  /** Turns a raw key (country code, device slug) into a readable label. */
  formatKey?: (key: string) => string;
  /** Rows become links when this returns a URL (teacher profiles). */
  linkFor?: (row: AnalyticsBreakdownRow) => string | null;
  /** A third numeric column, e.g. contact reveals for teachers. */
  extra?: { label: string; value: (row: AnalyticsBreakdownRow) => number };
  columns: { views: string; visitors: string };
  emptyLabel: string;
}) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-ink-muted">{emptyLabel}</p>;

  const max = Math.max(1, ...rows.map((r) => r.pageviews));
  const cols = extra ? "grid-cols-[1fr_auto_auto_auto]" : "grid-cols-[1fr_auto_auto]";
  // Wide enough that the longest header in any of the three languages sits on
  // one line; the third column, where present, gives some of that back to the
  // label. break-words is the safety net if a translation grows.
  const numeric = `${extra ? "w-16" : "w-20"} shrink-0 text-right`;

  return (
    <div>
      <div className={`grid ${cols} items-end gap-x-2 px-1 pb-1.5 text-[10px] font-semibold uppercase leading-tight text-ink-muted`}>
        <span />
        <span className={`${numeric} break-words`}>{columns.views}</span>
        <span className={`${numeric} break-words`}>{columns.visitors}</span>
        {extra && <span className={`${numeric} break-words`}>{extra.label}</span>}
      </div>
      <ul className="space-y-1">
        {rows.map((row) => {
          const label = row.label ?? (formatKey ? formatKey(row.key) : row.key);
          const href = linkFor?.(row) ?? null;

          return (
            <li key={row.key} className={`relative grid ${cols} items-center gap-x-2 rounded-md px-1 py-1 text-sm`}>
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 rounded-md bg-brand-50"
                style={{ width: `${Math.max(2, (row.pageviews / max) * 100)}%` }}
              />
              <span className="relative min-w-0 truncate text-ink" title={label}>
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1 hover:text-brand-700 hover:underline"
                  >
                    <span className="truncate">{label}</span>
                    <ExternalLink size={11} className="shrink-0 text-ink-muted" />
                  </a>
                ) : (
                  label
                )}
              </span>
              <span className={`relative ${numeric} font-medium tabular-nums text-ink`}>{row.pageviews}</span>
              <span className={`relative ${numeric} tabular-nums text-ink-secondary`}>{row.visitors}</span>
              {extra && (
                <span className={`relative ${numeric} tabular-nums text-ink-secondary`}>{extra.value(row)}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function BreakdownCard({
  title,
  loading = false,
  onViewAll,
  viewAllLabel,
  ...rowsProps
}: {
  title: string;
  loading?: boolean;
  onViewAll?: () => void;
  viewAllLabel: string;
} & Parameters<typeof BreakdownRows>[0]) {
  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {onViewAll && rowsProps.rows.length > 0 && (
          <button type="button" onClick={onViewAll} className="text-xs font-medium text-brand-600 hover:underline">
            {viewAllLabel}
          </button>
        )}
      </div>
      <div className="mt-3">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : (
          <BreakdownRows {...rowsProps} />
        )}
      </div>
    </Card>
  );
}
