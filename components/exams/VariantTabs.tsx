"use client";

import Link from "next/link";
import { CircleAlert, Loader2, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { VariantSquare } from "./VariantSquares";

/**
 * A test's variants as browser-style tabs on top of the panel holding the
 * whole test: the open one joins the panel, the others are one tap away (plain links, so
 * the page's unsaved-changes guard asks first), "+" makes another one.
 */
export function VariantTabs({
  variants,
  currentId,
  onAdd,
  adding = false,
}: {
  variants: VariantSquare[];
  currentId?: number;
  onAdd?: () => void;
  adding?: boolean;
}) {
  const { t } = useI18n();
  const word = t("variants");
  const name = (n: number) => `${word.charAt(0).toUpperCase()}${word.slice(1)} ${n}`;
  const tab = "relative inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-t-xl border border-b-0 px-4 text-sm font-semibold md:min-h-10";

  return (
    // Sticks under the save bar while the test scrolls, so the open variant is always in sight.
    <div className="sticky top-[calc(3.5rem+3.25rem)] z-20 -mx-4 -mb-px bg-[var(--background)] px-4 pt-1">
    <div role="tablist" aria-label={t("variants_label")} className="flex items-end gap-1 overflow-x-auto pr-3 [scrollbar-width:none]">
      {variants.map((v) =>
        v.id === currentId ? (
          <span key={v.id} role="tab" aria-selected="true" className={`${tab} vtab-active z-10 border-line bg-white text-ink ${v.id === variants[0]?.id ? "vtab-first" : ""}`}>
            {name(v.variant_number)}
          </span>
        ) : (
          <Link
            key={v.id}
            href={`/sets/${v.id}`}
            role="tab"
            aria-selected="false"
            title={v.status === "failed" ? (v.error_message ?? "") : v.status === "completed" ? undefined : t("preparing")}
            className={`${tab} mb-px border-transparent bg-surface-subtle text-ink-secondary transition-colors hover:bg-[var(--border)] hover:text-ink`}
          >
            {v.status === "processing" && <Loader2 size={13} className="animate-spin text-warning" aria-hidden />}
            {v.status === "failed" && <CircleAlert size={13} className="text-danger" aria-hidden />}
            {name(v.variant_number)}
          </Link>
        ),
      )}
      {onAdd && (
        <button
          type="button"
          onClick={onAdd}
          disabled={adding}
          title={t("new_variant_hint")}
          aria-label={t("new_variant_short")}
          className="mb-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
        >
          {adding ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Plus size={18} aria-hidden />}
        </button>
      )}
    </div>
    </div>
  );
}
