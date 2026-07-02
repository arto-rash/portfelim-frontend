"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CreditCard, Globe, Shield, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/RequireAuth";
import { Tabs } from "@/components/ui/Tabs";
import { FadeIn } from "@/components/ui/motion";
import { AccountSection } from "@/components/settings/AccountSection";
import { SecuritySection } from "@/components/settings/SecuritySection";
import { PreferencesSection } from "@/components/settings/PreferencesSection";
import { BillingSection } from "@/components/settings/BillingSection";

function Settings() {
  const { user } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabs = [
    { id: "account", label: t("tab_account"), icon: <UserRound size={14} /> },
    { id: "security", label: t("tab_security"), icon: <Shield size={14} /> },
    { id: "preferences", label: t("tab_preferences"), icon: <Globe size={14} /> },
    ...(user?.role === "teacher"
      ? [{ id: "billing", label: t("tab_billing"), icon: <CreditCard size={14} /> }]
      : []),
  ];

  const requested = searchParams.get("tab") ?? "account";
  const active = tabs.some((tab) => tab.id === requested) ? requested : "account";

  return (
    <FadeIn className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("settings_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("settings_sub")}</p>

      <div className="mt-5">
        <Tabs tabs={tabs} active={active} onChange={(id) => router.replace(`/profile?tab=${id}`)} />
      </div>

      <div className="mt-5">
        {active === "account" && <AccountSection />}
        {active === "security" && <SecuritySection />}
        {active === "preferences" && <PreferencesSection />}
        {active === "billing" && user?.role === "teacher" && <BillingSection />}
      </div>
    </FadeIn>
  );
}

export default function SettingsPage() {
  return (
    <RequireAuth>
      <Suspense>
        <Settings />
      </Suspense>
    </RequireAuth>
  );
}
