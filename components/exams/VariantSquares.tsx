"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";

export type VariantSquare = { id: number; variant_number: number; status: string; error_message?: string | null };

const SQUARE = "inline-flex h-11 min-w-11 items-center justify-center rounded-lg border px-2 text-sm font-semibold md:h-9 md:min-w-9";

/**
 * A test's variants as big numbered squares, one tap each: the test list and
 * the test page share them. `currentId` is the variant open now (filled, not
 * a link). Without `openAll`, only ready variants are links; a failed one is
 * red with `failedExtra` (a retry), one being made pulses.
 */
export function VariantSquares({
  variants,
  currentId,
  openAll = false,
  failedExtra,
  className = "",
}: {
  variants: VariantSquare[];
  currentId?: number;
  openAll?: boolean;
  failedExtra?: (v: VariantSquare) => ReactNode;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      <span className="mr-1 text-xs font-medium text-ink-muted">{t("variants_label")}</span>
      {variants.map((v) => {
        const label = `${t("variants")} ${v.variant_number}`;
        if (v.id === currentId) {
          return (
            <span key={v.id} aria-current="page" aria-label={label} className={`${SQUARE} border-brand-600 bg-brand-600 text-white`}>
              {v.variant_number}
            </span>
          );
        }
        const failed = v.status === "failed";
        const ready = v.status === "completed";
        const look = failed
          ? "border-danger/30 bg-danger-bg text-danger"
          : ready
            ? "border-line bg-surface-subtle text-ink-secondary transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            : "animate-pulse border-warning/30 text-warning";
        if (ready || openAll) {
          return (
            <Link key={v.id} href={`/sets/${v.id}`} aria-label={label} title={failed ? (v.error_message ?? "") : ready ? undefined : t("preparing")} className={`${SQUARE} ${look}`}>
              {v.variant_number}
            </Link>
          );
        }
        return (
          <span key={v.id} title={failed ? (v.error_message ?? "") : t("preparing")} className={`${SQUARE} ${failed ? "gap-1" : ""} ${look}`}>
            {v.variant_number}
            {failed && failedExtra?.(v)}
          </span>
        );
      })}
    </div>
  );
}
