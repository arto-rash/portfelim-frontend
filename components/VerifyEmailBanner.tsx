"use client";

import { useEffect, useState } from "react";
import { MailCheck, MailWarning } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/**
 * "Confirm your email" — shown until the link from the signup mail is
 * clicked. Deliberately not dismissable: unlike an announcement, this asks
 * for an action, and it disappears by itself the moment the action is taken.
 * Google accounts never see it (they arrive verified).
 *
 * Nothing is gated on verification; the banner IS the enforcement.
 */
export function VerifyEmailBanner() {
  const { user, refresh } = useAuth();
  const { t } = useI18n();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [justVerified, setJustVerified] = useState(false);

  // The mailed link lands on /dashboard?verified=1 via the API redirect. The
  // cached user still says unverified at that moment, so refresh it (which
  // hides this banner) and show a one-time confirmation instead. The param is
  // stripped so a reload doesn't repeat the celebration.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("verified")) return;

    queueMicrotask(() => {
      setJustVerified(true);
      void refresh();
    });
    const url = new URL(window.location.href);
    url.searchParams.delete("verified");
    window.history.replaceState(null, "", url.toString());
  }, [refresh]);

  if (justVerified && user?.email_verified_at) {
    return (
      <div className="border-b border-emerald-200 bg-emerald-50">
        <div className="mx-auto flex max-w-5xl items-center gap-2.5 px-4 py-2.5 text-sm text-emerald-800">
          <MailCheck size={16} className="shrink-0 text-emerald-600" aria-hidden />
          {t("verify_email_done")}
        </div>
      </div>
    );
  }

  if (!user || user.email_verified_at) return null;

  async function resend() {
    setBusy(true);
    try {
      await api.resendVerificationEmail();
      setSent(true);
    } catch {
      // The route is throttled (3/hour); treat a 429 as "already on its way".
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-b border-amber-200 bg-amber-50">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5">
        {sent ? (
          <MailCheck size={18} className="shrink-0 text-amber-600" aria-hidden />
        ) : (
          <MailWarning size={18} className="shrink-0 text-amber-600" aria-hidden />
        )}
        {sent ? (
          <span className="min-w-0 flex-1 text-sm text-amber-900">{t("verify_email_sent")}</span>
        ) : (
          // Title + the address on its own line: on a phone the old single
          // sentence wrapped into a ragged block beside the button.
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-sm font-semibold text-amber-900">{t("verify_email_notice")}</span>
            <span className="mt-0.5 block truncate text-xs text-amber-800">
              {t("verify_email_to").replace("{email}", user.email ?? "")}
            </span>
          </span>
        )}

        {!sent && (
          <button
            type="button"
            onClick={() => void resend()}
            disabled={busy}
            className="shrink-0 whitespace-nowrap rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-60"
          >
            {busy ? "…" : t("verify_email_resend")}
          </button>
        )}
      </div>
    </div>
  );
}
