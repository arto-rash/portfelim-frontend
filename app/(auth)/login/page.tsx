"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ApiError, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { roleHome, roleSupported } from "@/lib/roleHome";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { GoogleButton } from "@/components/auth/GoogleButton";

export default function LoginPage() {
  // useSearchParams needs a boundary; the page has nothing to show without it.
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

function Login() {
  const { login, loginWithGoogle, logout } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  // "Məni xatırla": on by default (a teacher's own phone); off on a shared computer, the sign-in ends with the browser.
  const [remember, setRemember] = useState(true);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Set when a stale confirmation link bounced the visitor here. Read once at
  // mount from the raw URL: useSearchParams would demand a Suspense boundary
  // for a purely cosmetic flag.
  const [staleVerifyLink] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("verify") === "invalid",
  );
  const [submitting, setSubmitting] = useState(false);
  // Where to go after signing in (the auth guards send ?next=), and the date
  // an account just scheduled for deletion goes (/delete-account sends
  // ?deleted=). From the router, not window.location: after a client-side
  // redirect the address bar has not caught up when this first renders.
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const deletedOn = params.get("deleted");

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
      router.push(created ? "/onboarding" : (next ?? roleHome(user)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void completeSignIn(async () => ({ user: await login(email, password, remember) }));
  }

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-8 shadow-card">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("login_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("log_in")}</p>

      {staleVerifyLink && (
        <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {t("verify_link_invalid")}
        </div>
      )}

      {deletedOn !== null && (
        <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {t("account_deletion_scheduled").replace("{date}", formatDay(deletedOn))}
        </div>
      )}

      {/* Above both doors, because either can fail and the message has to
          land next to the thing that produced it. */}
      {error && (
        <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      {/* Google first: it is one tap, it needs no password, and it is how
          most teachers arrive. The email form stays for everyone else. */}
      <GoogleButton
        disabled={submitting}
        onCredential={(credential) => void completeSignIn(() => loginWithGoogle(credential, undefined, remember))}
        dividerLabel={t("or")}
      />

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
          <div className="flex items-baseline justify-between gap-3">
            <label className="block text-sm font-medium text-slate-700">{t("password")}</label>
            <Link
              href={email ? `/forgot-password?email=${encodeURIComponent(email)}` : "/forgot-password"}
              className="text-sm font-medium text-brand-600 hover:underline"
            >
              {t("forgot_password_link")}
            </Link>
          </div>
          <PasswordInput
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-5 w-5 rounded border-slate-300 accent-brand-600"
          />
          {t("remember_me")}
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {submitting ? "…" : t("log_in")}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-500">
        {t("no_account")}{" "}
        <Link href="/register" className="font-medium text-brand-600 hover:underline">
          {t("sign_up")}
        </Link>
      </p>
    </div>
  );
}

/** Only a path on this site: never "//evil.com" or "https://…", which would make ?next= an open redirect. */
function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;

  return value;
}

function formatDay(iso: string): string {
  const date = new Date(iso);

  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("az-AZ", { timeZone: "Asia/Baku", day: "2-digit", month: "2-digit", year: "numeric" });
}
