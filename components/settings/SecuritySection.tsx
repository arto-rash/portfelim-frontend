"use client";

import { useState } from "react";
import Link from "next/link";
import { MonitorSmartphone, Trash2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { PasswordStrength } from "./PasswordStrength";

export function SecuritySection() {
  const { updateProfile, user } = useAuth();
  const { t } = useI18n();

  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await updateProfile({
        name: user?.name ?? "",
        school: user?.school ?? null,
        password,
        password_confirmation: confirmation,
        current_password: currentPassword,
      });
      setSaved(true);
      setCurrentPassword("");
      setPassword("");
      setConfirmation("");
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      if (err instanceof ApiError && err.errors) setError(Object.values(err.errors).flat().join(" "));
      else setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <h2 className="text-sm font-semibold text-ink">{t("password_section")}</h2>
        <p className="mt-0.5 text-xs text-ink-muted">{t("password_section_hint")}</p>

        <form onSubmit={submit} className="mt-4 space-y-4">
          {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}
          {saved && (
            <div className="rounded-lg bg-success-bg px-3 py-2 text-sm text-success">{t("password_changed")}</div>
          )}

          <Field label={t("current_password")}>
            <PasswordInput
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </Field>

          <Field label={t("new_password")}>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
            <PasswordStrength password={password} />
          </Field>

          <Field
            label={t("confirm_password")}
            error={confirmation && confirmation !== password ? t("passwords_mismatch") : null}
          >
            <PasswordInput
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              autoComplete="new-password"
            />
          </Field>

          <Button
            type="submit"
            loading={saving}
            disabled={!currentPassword || password.length < 8 || password !== confirmation}
          >
            {t("change_password_btn")}
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="text-sm font-semibold text-ink">{t("sessions_section")}</h2>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-success-bg text-success">
              <MonitorSmartphone size={16} />
            </span>
            <div>
              <div className="text-sm font-medium text-ink">{t("this_device")}</div>
              <div className="text-xs text-success">{t("signed_in_now")}</div>
            </div>
          </div>
          <Button variant="secondary" size="sm" disabled>
            {t("manage_sessions_soon")}
          </Button>
        </div>
      </Card>

      {/* The danger zone: red, last, and only a way in — the deleting itself
          happens on /delete-account, which asks again. */}
      <div className="rounded-[var(--radius-card)] border-2 border-red-200 bg-danger-bg p-5">
        <h2 className="text-sm font-semibold text-danger">{t("danger_zone")}</h2>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-sm text-ink-secondary">{t("danger_zone_hint")}</p>
          <Link
            href="/delete-account"
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-red-300 bg-surface px-4 py-2 text-sm font-semibold text-danger transition-colors hover:bg-red-50"
          >
            <Trash2 size={15} /> {t("delete_account_title")}
          </Link>
        </div>
      </div>
    </div>
  );
}
