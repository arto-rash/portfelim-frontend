"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { roleHome } from "@/lib/roleHome";
import { PasswordInput } from "@/components/ui/PasswordInput";

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPassword />
    </Suspense>
  );
}

/** The page the mailed link opens: a new password, then straight in. */
function ResetPassword() {
  const { t } = useI18n();
  const { login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError(t("reset_short"));
    if (password !== confirm) return setError(t("reset_mismatch"));
    setSubmitting(true);
    try {
      await api.resetPassword({ token, email, password, password_confirmation: confirm });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
      setExpired(err instanceof ApiError && Boolean(err.errors?.token));
      setSubmitting(false);
      return;
    }
    // Signed in through the ordinary door, so deactivation and pending
    // deletion are handled as they are at login.
    try {
      router.push(roleHome(await login(email, password)));
    } catch {
      router.push(`/login`);
    }
  }

  const askNew = (
    <Link href={`/forgot-password?email=${encodeURIComponent(email)}`} className="font-medium text-brand-600 hover:underline">
      {t("reset_ask_new")}
    </Link>
  );

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-8 shadow-card">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("reset_title")}</h1>

      {!token || !email ? (
        <>
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{t("reset_bad_link")}</p>
          <p className="mt-4 text-center text-sm">{askNew}</p>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-ink-muted">{t("reset_intro").replace("{email}", email)}</p>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error} {expired && askNew}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {/* For password managers: which account this new password belongs to. */}
            <input type="email" value={email} autoComplete="username" readOnly hidden />
            <div>
              <label className="block text-sm font-medium text-slate-700">{t("reset_new_password")}</label>
              <PasswordInput required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">{t("reset_confirm_password")}</label>
              <PasswordInput required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? "…" : t("reset_save")}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
