"use client";

import { useState } from "react";
import { Crown } from "lucide-react";
import type { PremiumState } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { PremiumModal } from "./PremiumModal";

/** Upsell card (dashboard, profile editor, billing tab). */
export function GoPremiumCard({
  premium,
  onActivated,
}: {
  premium: PremiumState | null;
  onActivated: (state: PremiumState) => void;
}) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const active = premium?.active ?? false;

  return (
    <>
      <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-premium/25 bg-premium-bg p-5">
        <Crown
          size={110}
          className="pointer-events-none absolute -right-5 -top-5 rotate-12 text-premium opacity-10"
        />
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl text-white [background:var(--premium-gradient)]">
            <Crown size={16} />
          </span>
          <h3 className="font-display text-base font-bold text-ink">
            {active ? t("premium_active_title") : t("premium_go")}
          </h3>
        </div>
        <p className="mt-2 text-sm text-ink-secondary">
          {active && premium?.until
            ? `${t("premium_active_until")} ${new Date(premium.until).toLocaleDateString(lang)}`
            : t("premium_pitch")}
        </p>
        <Button variant="premium" size="sm" className="mt-4" onClick={() => setOpen(true)}>
          {active ? t("premium_extend") : `${t("premium_go")} — ${premium?.price_azn ?? 5} AZN/${t("premium_per_month")}`}
        </Button>
      </div>

      <PremiumModal open={open} onClose={() => setOpen(false)} premium={premium} onActivated={onActivated} />
    </>
  );
}
