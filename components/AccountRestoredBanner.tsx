"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { takeAccountRestored } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/**
 * "Your account's deletion was cancelled" — once, right after the sign-in
 * that cancelled it (see AuthController::cancelPendingDeletion).
 */
export function AccountRestoredBanner() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const restored = takeAccountRestored();
    queueMicrotask(() => setShow(restored));
  }, []);

  if (!show) return null;

  return (
    <div className="border-b border-emerald-200 bg-emerald-50">
      <div className="mx-auto flex max-w-5xl items-center gap-2.5 px-4 py-2.5 text-sm text-emerald-800">
        <ShieldCheck size={16} className="shrink-0 text-emerald-600" aria-hidden />
        <span className="flex-1">{t("account_deletion_cancelled")}</span>
        <button type="button" onClick={() => setShow(false)} aria-label={t("close")} className="text-emerald-700 hover:text-emerald-900">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
