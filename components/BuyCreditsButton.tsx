"use client";

import { useEffect, useState } from "react";
import { Check, Crown, Plus, Sparkles } from "lucide-react";
import { api, ApiError, type CreditPack } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function BuyCreditsButton({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { refresh } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [packs, setPacks] = useState<CreditPack[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open && !packs) {
      api.creditPacks().then((r) => {
        setPacks(r.packs);
        setSelected(r.packs.find((p) => p.popular)?.id ?? r.packs[0]?.id ?? null);
      });
    }
  }, [open, packs]);

  async function buy() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await api.purchaseCredits(selected);
      await refresh();
      setDone(true);
      setTimeout(() => {
        setOpen(false);
        setDone(false);
      }, 1100);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add credits.");
    } finally {
      setBusy(false);
    }
  }

  const active = packs?.find((p) => p.id === selected);

  return (
    <>
      {compact ? (
        <button
          onClick={() => setOpen(true)}
          aria-label={t("buy_credits")}
          title={t("buy_credits")}
          className="grid h-7 w-7 place-items-center rounded-full bg-warning-bg text-warning transition-transform hover:scale-105"
        >
          <Plus size={14} />
        </button>
      ) : (
        <Button variant="secondary" className={className} onClick={() => setOpen(true)}>
          {t("buy_credits")}
        </Button>
      )}

      <Modal open={open} onClose={() => !busy && setOpen(false)} title={t("buy_credits_title")} size="md">
        <p className="text-sm text-ink-muted">{t("buy_credits_sub")}</p>

        {!packs ? (
          <div className="mt-4 space-y-2">
            <div className="skeleton-shimmer h-20 rounded-[var(--radius-control)]" />
            <div className="skeleton-shimmer h-20 rounded-[var(--radius-control)]" />
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {packs.map((pack) => {
              const isActive = pack.id === selected;
              const rate = (pack.price_azn / pack.total).toFixed(2);
              return (
                <button
                  key={pack.id}
                  onClick={() => setSelected(pack.id)}
                  className={`flex w-full items-center gap-3 rounded-[var(--radius-control)] border p-3.5 text-left transition-all ${
                    isActive
                      ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100"
                      : "border-line hover:border-line-strong"
                  }`}
                >
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                      pack.best_value ? "bg-premium-bg text-premium" : "bg-brand-50 text-brand-600"
                    }`}
                  >
                    {pack.best_value ? <Crown size={16} /> : <Sparkles size={16} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold text-ink">
                        {pack.total} {t("credits")}
                      </span>
                      {pack.bonus > 0 && (
                        <span className="rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-semibold text-success">
                          +{pack.bonus} {t("pack_free")}
                        </span>
                      )}
                      {pack.popular && (
                        <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                          {t("pack_popular")}
                        </span>
                      )}
                      {pack.best_value && (
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white [background:var(--premium-gradient)]">
                          {t("pack_best_value")}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-ink-muted">
                      {rate} AZN / {t("pack_per_credit")}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-display text-lg font-bold text-ink">{pack.price_azn} AZN</div>
                    {isActive && <Check size={16} className="ml-auto text-brand-600" />}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        {done && (
          <p className="mt-3 rounded-lg bg-success-bg px-3 py-2 text-center text-sm text-success">
            {t("pack_added")}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
            {t("cancel")}
          </Button>
          <Button onClick={buy} loading={busy} disabled={!active || done}>
            {active ? `${t("pack_buy")} — ${active.price_azn} AZN` : t("pack_buy")}
          </Button>
        </div>
      </Modal>
    </>
  );
}
