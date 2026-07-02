"use client";

import { Crown } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** Gold "Premium" pill shown on directory cards and profile heroes. */
export function PremiumBadge({ size = "md" }: { size?: "sm" | "md" }) {
  const { t } = useI18n();

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold text-white shadow-card [background:var(--premium-gradient)] ${
        size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      <Crown size={size === "sm" ? 10 : 12} />
      {t("premium_badge")}
    </span>
  );
}
