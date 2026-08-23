"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { roleHome, roleSupported } from "@/lib/roleHome";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { GoogleButton } from "@/components/auth/GoogleButton";

export default function LoginPage() {
  const { login, loginWithGoogle, logout } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  /** Shared tail of every way in, so the role gate cannot be bypassed by one. */
  async function completeSignIn(signIn: () => Promise<{ user: User; created?: boolean }>) {
    setError(null);
    setSubmitting(true);
    try {
      const { user, created } = await signIn();
      // Student / qurum accounts are dormant in the AI-first app.
      if (!roleSupported(user)) {
        await logout();
        setError(t("login_unsupported_role"));
        return;
      }
      // A brand new account has nothing in it yet, so it starts in setup
      // rather than on an empty dashboard. Returning users go straight home.
      router.push(created ? "/onboarding" : roleHome(user));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void completeSignIn(async () => ({ user: await login(email, password) }));
  }

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-8 shadow-card">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("login_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("log_in")}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}
        <div>
          <label className="block text-sm font-medium text-slate-700">{t("email")}</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">{t("password")}</label>
          <PasswordInput
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {submitting ? "…" : t("log_in")}
        </button>
      </form>

      <Divider label={t("or")} />
      <GoogleButton
        disabled={submitting}
        onCredential={(credential) => void completeSignIn(() => loginWithGoogle(credential))}
      />

      <p className="mt-4 text-center text-sm text-slate-500">
        {t("no_account")}{" "}
        <Link href="/register" className="font-medium text-brand-600 hover:underline">
          {t("sign_up")}
        </Link>
      </p>
    </div>
  );
}

/** "or" between the password form and the Google button. */
function Divider({ label }: { label: string }) {
  return (
    <div className="mt-6 flex items-center gap-3">
      <span className="h-px flex-1 bg-line" />
      <span className="text-xs uppercase tracking-wider text-ink-muted">{label}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
