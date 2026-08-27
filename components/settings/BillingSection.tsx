"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { api, type CreditTransaction, type PremiumState } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { BuyCreditsButton } from "@/components/BuyCreditsButton";
import { GoPremiumCard } from "@/components/premium/GoPremiumCard";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { FEATURES } from "@/lib/features";

export function BillingSection() {
  const { t, lang } = useI18n();
  const [credits, setCredits] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<CreditTransaction[] | null>(null);
  const [premium, setPremium] = useState<PremiumState | null>(null);

  useEffect(() => {
    api.credits().then((data) => {
      setCredits(data.credits);
      setTransactions(data.transactions);
    });
    api.teacherOverview().then((o) => setPremium(o.premium)).catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      {FEATURES.premium && <GoPremiumCard premium={premium} onActivated={setPremium} />}

      {FEATURES.credits && (
      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink">{t("credits_section")}</h2>
            <div className="mt-1 flex items-baseline gap-1.5">
              {credits === null ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <>
                  <Sparkles size={16} className="self-center text-warning" />
                  <span className="font-display text-3xl font-bold text-ink">{credits}</span>
                  <span className="text-sm text-ink-muted">{t("credits")}</span>
                </>
              )}
            </div>
          </div>
          <BuyCreditsButton />
        </div>
      </Card>
      )}

      <Card padding="none">
        <h2 className="px-5 pt-5 text-sm font-semibold text-ink">{t("transactions_section")}</h2>
        {transactions === null ? (
          <div className="p-5">
            <Skeleton className="h-24" />
          </div>
        ) : transactions.length === 0 ? (
          <p className="p-5 text-sm text-ink-muted">{t("no_transactions")}</p>
        ) : (
          <div className="mt-3 divide-y divide-line border-t border-line">
            {transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm text-ink">{tx.description ?? tx.type}</div>
                  <div className="text-xs text-ink-muted">
                    {new Date(tx.created_at).toLocaleString(lang)}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <span className={`text-sm font-semibold ${tx.amount > 0 ? "text-success" : "text-ink"}`}>
                    {tx.amount > 0 ? "+" : ""}
                    {tx.amount}
                  </span>
                  <div className="text-xs text-ink-muted">
                    {t("balance_after")}: {tx.balance_after}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
