"use client";

import { useState } from "react";
import { BadgeCheck, Crown, Eye, TrendingUp } from "lucide-react";
import { api, ApiError, type PremiumState } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

/** Go-Premium purchase modal (self-service placeholder billing). */
export function PremiumModal({
  open,
  onClose,
  premium,
  onActivated,
}: {
  open: boolean;
  onClose: () => void;
  premium: PremiumState | null;
  onActivated: (state: PremiumState) => void;
}) {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justActivated, setJustActivated] = useState(false);

  const active = premium?.active ?? false;
  const price = premium?.price_azn ?? 5;

  async function activate() {
    setBusy(true);
    setError(null);
    try {
      const { premium: state } = await api.activatePremium();
      onActivated(state);
      setJustActivated(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const benefits = [
    { icon: TrendingUp, text: t("premium_benefit_1") },
    { icon: BadgeCheck, text: t("premium_benefit_2") },
    { icon: Eye, text: t("premium_benefit_3") },
  ];

  return (
    <Modal open={open} onClose={() => !busy && onClose()} size="sm">
      <div className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl text-white shadow-lift [background:var(--premium-gradient)]">
          <Crown size={26} />
        </span>
        <h2 className="mt-4 font-display text-xl font-bold text-ink">{t("premium_title")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("premium_subtitle")}</p>
      </div>

      <ul className="mt-5 space-y-2.5">
        {benefits.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-2.5 text-sm text-ink-secondary">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-premium-bg text-premium">
              <Icon size={14} />
            </span>
            {text}
          </li>
        ))}
      </ul>

      <div className="mt-5 rounded-[var(--radius-control)] bg-surface-subtle py-3 text-center">
        <span className="font-display text-2xl font-bold text-ink">{price} AZN</span>
        <span className="text-sm text-ink-muted"> / {t("premium_per_month")}</span>
      </div>

      {active && premium?.until && (
        <p className="mt-3 rounded-lg bg-success-bg px-3 py-2 text-center text-sm text-success">
          {justActivated ? t("premium_success") : t("premium_active_until")}{" "}
          {new Date(premium.until).toLocaleDateString(lang)}
        </p>
      )}
      {error && <p className="mt-3 text-center text-sm text-danger">{error}</p>}

      <div className="mt-5 flex flex-col gap-2">
        <Button variant="premium" size="lg" loading={busy} onClick={activate}>
          <Crown size={16} /> {active ? t("premium_extend") : t("premium_activate")}
        </Button>
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          {t("close")}
        </Button>
      </div>
    </Modal>
  );
}
