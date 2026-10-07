"use client";

import { UserCheck } from "lucide-react";
import type { AnalyticsUtmVisit } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Visits that came in through a tagged link, one row each and newest first:
 * when (Baku time, like the rest of the report), from which source, where
 * they landed and how far they went. The breakdown cards say how many; this
 * says when — enough to line a spike up with the post or story behind it.
 */
export function UtmVisitRows({
  visits,
  lang,
  formatCountry,
  formatDevice,
  labels,
}: {
  visits: AnalyticsUtmVisit[];
  lang: string;
  formatCountry: (code: string) => string;
  formatDevice: (device: string) => string;
  labels: { pages: (n: number) => string; signedIn: string; empty: string };
}) {
  if (visits.length === 0) return <p className="py-6 text-center text-sm text-ink-muted">{labels.empty}</p>;

  // Numeric, like the rest of the console: Chrome spells the Azerbaijani
  // short month as "M10", which reads as a bug.
  const when = new Intl.DateTimeFormat(lang, {
    timeZone: "Asia/Baku",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <ul className="divide-y divide-line">
      {visits.map((v) => {
        const tag = [v.source, v.medium, v.campaign].filter(Boolean).join(" · ");
        const place = [v.city, v.country ? formatCountry(v.country) : null].filter(Boolean).join(", ");
        const where = [v.site === "app" ? `app${v.landing}` : v.landing, place, v.device ? formatDevice(v.device) : null]
          .filter(Boolean)
          .join(" · ");

        return (
          <li key={`${v.at}-${v.source}-${v.landing}`} className="flex items-start gap-3 py-2 text-sm">
            <time dateTime={v.at} className="w-28 shrink-0 tabular-nums text-ink-secondary">
              {when.format(new Date(v.at))}
            </time>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-ink" title={tag}>
                {tag}
              </div>
              <div className="truncate text-xs text-ink-muted" title={where}>
                {where}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-0.5 text-xs">
              <span className="tabular-nums text-ink">{labels.pages(v.views)}</span>
              {v.signed_in && (
                <span className="inline-flex items-center gap-1 text-success">
                  <UserCheck size={12} />
                  {labels.signedIn}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function UtmVisitCard({
  title,
  hint,
  loading = false,
  onViewAll,
  viewAllLabel,
  ...rowsProps
}: {
  title: string;
  hint: string;
  loading?: boolean;
  onViewAll?: () => void;
  viewAllLabel: string;
} & Parameters<typeof UtmVisitRows>[0]) {
  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>
        </div>
        {onViewAll && rowsProps.visits.length > 0 && (
          <button type="button" onClick={onViewAll} className="shrink-0 text-xs font-medium text-brand-600 hover:underline">
            {viewAllLabel}
          </button>
        )}
      </div>
      <div className="mt-3">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : (
          <UtmVisitRows {...rowsProps} />
        )}
      </div>
    </Card>
  );
}
