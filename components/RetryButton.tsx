"use client";

import { useState } from "react";
import { RotateCw } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

/**
 * Small "Retry" control for a failed generation. Re-runs the AI job (re-charging
 * the credits that were refunded on failure). Safe to place inside a <Link> — it
 * stops the click from bubbling into navigation. Calls onDone on success so the
 * caller can reload; the list then polls the set from processing → completed.
 */
export function RetryButton({
  id,
  onDone,
  compact = false,
  className,
}: {
  id: number;
  onDone?: () => void;
  compact?: boolean;
  /** The look of the actions around it (a card's buttons); the small outlined button by default. */
  className?: string;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function retry(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      await api.retrySet(id);
      onDone?.();
      // Leave busy=true: onDone reloads and this control unmounts (the item is no
      // longer failed), so there's no spinner flash. Only reset on error.
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : t("retry_failed"));
      setBusy(false);
    }
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={retry}
        disabled={busy}
        title={err ?? t("retry")}
        aria-label={t("retry")}
        className="inline-grid h-5 w-5 place-items-center rounded text-brand-600 transition-colors hover:bg-brand-50 disabled:opacity-60"
      >
        <RotateCw size={12} className={busy ? "animate-spin" : ""} />
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={retry}
        disabled={busy}
        title={err ?? undefined}
        className={`${className ?? "inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50"} disabled:opacity-60`}
      >
        <RotateCw size={className ? 15 : 13} className={busy ? "animate-spin" : ""} aria-hidden />
        {busy ? t("retrying") : t("retry")}
      </button>
      {err && <span className="text-xs text-danger">{err}</span>}
    </span>
  );
}
