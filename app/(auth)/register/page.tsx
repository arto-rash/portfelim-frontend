"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, type Role } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { useI18n } from "@/lib/i18n";
import { roleHome } from "@/lib/roleHome";
import { RolePicker } from "@/components/RolePicker";
import { PasswordInput } from "@/components/ui/PasswordInput";

// Staff/student signup is dormant while the product focuses on the AI
// creators for teachers — flip the flags in lib/features.ts to restore.
const ENABLED_ROLES: Role[] = [
  "teacher",
  ...(FEATURES.orgs ? (["staff"] as Role[]) : []),
  ...(FEATURES.students ? (["student"] as Role[]) : []),
];

export default function RegisterPage() {
  const { register } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [role, setRole] = useState<Role>("teacher");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [school, setSchool] = useState("");
  const [organization, setOrganization] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [accepted, setAccepted] = useState(false);
  // Invite code from the URL (?ref=CODE) so the inviter gets credit. Read
  // lazily on the client only — never rendered, so hydration stays clean.
  const [referralCode] = useState<string | undefined>(() =>
    typeof window === "undefined"
      ? undefined
      : new URLSearchParams(window.location.search).get("ref") ?? undefined,
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({
        name,
        email,
        role,
        password,
        passwordConfirmation,
        school: role === "teacher" ? school : undefined,
        organization: role === "staff" ? organization : undefined,
        ref: referralCode,
      });
      router.push(roleHome({ role, is_admin: false }));
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setError(Object.values(err.errors).flat().join(" "));
      } else {
        setError(err instanceof ApiError ? err.message : "Something went wrong.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-8 shadow-card">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("register_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {role === "teacher" ? t("register_bonus") : t("register_subtitle")}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}
        {ENABLED_ROLES.length > 1 && (
          <RolePicker value={role} onChange={setRole} enabledRoles={ENABLED_ROLES} />
        )}
        <div>
          <label className="block text-sm font-medium text-slate-700">{t("full_name")}</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">{t("email")}</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
          />
        </div>
        {role === "teacher" && (
          <div>
            <label className="block text-sm font-medium text-slate-700">{t("where_teach")}</label>
            <input
              type="text"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder={t("school_ph")}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
            />
          </div>
        )}
        {role === "staff" && (
          <div>
            <label className="block text-sm font-medium text-slate-700">{t("organization")}</label>
            <input
              type="text"
              required
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder={t("organization_ph")}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
            />
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-slate-700">{t("password")}</label>
          <PasswordInput
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">{t("confirm_password")}</label>
          <PasswordInput
            required
            value={passwordConfirmation}
            onChange={(e) => setPasswordConfirmation(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        <label className="flex items-start gap-2.5 text-sm text-slate-600">
          <input
            type="checkbox"
            required
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>
            {t("register_agree_pre")}
            <Link
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-indigo-600 hover:underline"
            >
              {t("footer_terms")}
            </Link>
            {t("register_agree_and")}
            <Link
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-indigo-600 hover:underline"
            >
              {t("footer_privacy")}
            </Link>
            {t("register_agree_post")}
          </span>
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? "…" : t("sign_up")}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-500">
        {t("have_account")}{" "}
        <Link href="/login" className="font-medium text-indigo-600 hover:underline">
          {t("log_in")}
        </Link>
      </p>
    </div>
  );
}
