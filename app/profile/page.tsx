"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/RequireAuth";

function Profile() {
  const { user, updateProfile } = useAuth();
  const { t } = useI18n();

  const [name, setName] = useState("");
  const [school, setSchool] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setSchool(user.school ?? "");
    }
  }, [user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await updateProfile({
        name,
        school: school || null,
        ...(password
          ? { password, password_confirmation: passwordConfirmation, current_password: currentPassword }
          : {}),
      });
      setSaved(true);
      setCurrentPassword("");
      setPassword("");
      setPasswordConfirmation("");
    } catch (err) {
      if (err instanceof ApiError && err.errors) setError(Object.values(err.errors).flat().join(" "));
      else setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  const field = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500";
  const label = "block text-sm font-medium text-slate-700";

  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:py-14">
      <h1 className="text-2xl font-bold text-slate-900">{t("profile_title")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("profile_sub")}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        {saved && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("profile_saved")}</div>}

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-800">{t("account_section")}</h2>
          <div>
            <label className={label}>{t("full_name")}</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </div>
          <div>
            <label className={label}>{t("email")}</label>
            <input type="email" disabled value={user?.email ?? ""} className={`${field} bg-slate-50 text-slate-500`} />
            <p className="mt-1 text-xs text-slate-400">{t("email_readonly")}</p>
          </div>
          <div>
            <label className={label}>{t("where_teach")}</label>
            <input
              type="text"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder={t("school_ph")}
              className={field}
            />
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">{t("password_section")}</h2>
            <p className="mt-0.5 text-xs text-slate-400">{t("leave_blank_keep")}</p>
          </div>
          <div>
            <label className={label}>{t("new_password")}</label>
            <input
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />
          </div>
          {password && (
            <>
              <div>
                <label className={label}>{t("confirm_password")}</label>
                <input
                  type="password"
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  className={field}
                />
              </div>
              <div>
                <label className={label}>{t("current_password")}</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={field}
                />
              </div>
            </>
          )}
        </section>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-indigo-600 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 sm:w-auto sm:px-6"
        >
          {saving ? t("saving") : t("save_changes")}
        </button>
      </form>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <RequireAuth>
      <Profile />
    </RequireAuth>
  );
}
