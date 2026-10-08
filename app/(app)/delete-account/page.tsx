"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { ApiError, api, clearToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { GoogleButton } from "@/components/auth/GoogleButton";

/**
 * app.jabish.az/delete-account — "delete my account", at an address of its
 * own so it can be linked from the privacy policy and the stores, and from
 * the danger zone in settings. Signed-out visitors are sent to sign in and
 * brought back.
 *
 * Two deliberate steps: typing the confirmation word, then proving it is the
 * owner — the password, or a fresh Google sign-in for a Google-only account.
 * The server checks the second step itself; the word is for the person.
 */

/** What to type, per language: a word, not the email — short, and unmistakable. */
const CONFIRM_WORD: Record<string, string> = { az: "SİL", en: "DELETE", ru: "УДАЛИТЬ" };

function DeleteAccount() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [word, setWord] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const expected = CONFIRM_WORD[lang] ?? CONFIRM_WORD.az;
  const confirmed = word.trim().toLocaleUpperCase(lang) === expected;
  const blocked = user.is_admin || !!user.impersonated_by;

  async function submit(proof: { password: string } | { credential: string }) {
    setError(null);
    setBusy(true);
    try {
      const { purge_at } = await api.deleteAccount(proof);
      // The server has already signed every device out. Drop this one's token
      // and leave with a full load, so no part of the app outlives the session.
      clearToken();
      window.location.replace(`/login?deleted=${encodeURIComponent(purge_at ?? "")}`);
    } catch (err) {
      if (err instanceof ApiError && err.errors) setError(Object.values(err.errors).flat().join(" "));
      else setError(err instanceof ApiError ? err.message : t("delete_account_failed"));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/profile?tab=security" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft size={14} /> {t("settings_title")}
      </Link>

      <h1 className="mt-3 font-display text-2xl font-bold text-ink">{t("delete_account_title")}</h1>
      <p className="mt-1 text-sm text-ink-secondary">{user.email}</p>

      <div className="mt-6 rounded-[var(--radius-card)] border-2 border-red-200 bg-danger-bg p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-danger" aria-hidden />
          <div className="space-y-3 text-sm text-ink">
            <p className="font-semibold text-danger">{t("delete_account_now")}</p>
            <p>{t("delete_account_grace")}</p>
            <div>
              <p className="font-semibold">{t("delete_account_gone_title")}</p>
              <p className="mt-0.5 text-ink-secondary">{t("delete_account_gone")}</p>
            </div>
            <div>
              <p className="font-semibold">{t("delete_account_kept_title")}</p>
              <p className="mt-0.5 text-ink-secondary">{t("delete_account_kept")}</p>
            </div>
          </div>
        </div>
      </div>

      {blocked ? (
        <p className="mt-6 rounded-lg bg-surface-muted px-4 py-3 text-sm text-ink-secondary">
          {user.impersonated_by ? t("delete_account_impersonating") : t("delete_account_admin")}
        </p>
      ) : (
        <div className="mt-6 space-y-4 rounded-[var(--radius-card)] border border-red-200 bg-surface p-5">
          {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

          <Field label={t("delete_account_type").replace("{word}", expected)} htmlFor="confirm-word">
            <input
              id="confirm-word"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={expected}
              className="w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-red-400 focus:ring-2 focus:ring-red-100"
            />
          </Field>

          {user.has_password !== false ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (confirmed && password) void submit({ password });
              }}
              className="space-y-4"
            >
              <Field label={t("delete_account_password")} htmlFor="confirm-password">
                <PasswordInput
                  id="confirm-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </Field>
              <Button type="submit" variant="danger" disabled={!confirmed || !password || busy} className="w-full sm:w-auto">
                {busy ? t("delete_account_busy") : t("delete_account_button")}
              </Button>
            </form>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-ink-secondary">{t("delete_account_google")}</p>
              {/* Only once the word is typed: the Google step is the last one. */}
              {confirmed ? (
                <GoogleButton disabled={busy} onCredential={(credential) => void submit({ credential })} />
              ) : (
                <p className="text-xs text-ink-muted">{t("delete_account_type_first")}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DeleteAccountPage() {
  return (
    <RequireAuth>
      <DeleteAccount />
    </RequireAuth>
  );
}
