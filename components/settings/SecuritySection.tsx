"use client";

import { useState } from "react";
import { Eye, EyeOff, MonitorSmartphone } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { PasswordStrength } from "./PasswordStrength";

function PasswordInput({
  value,
  onChange,
  autoComplete,
}: {
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <Input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide" : "Show"}
        className="absolute right-2.5 top-1/2 mt-0.5 -translate-y-1/2 text-ink-muted transition-colors hover:text-ink"
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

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
            <PasswordInput value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
          </Field>

          <Field label={t("new_password")}>
            <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
            <PasswordStrength password={password} />
          </Field>

          <Field
            label={t("confirm_password")}
            error={confirmation && confirmation !== password ? t("passwords_mismatch") : null}
          >
            <PasswordInput value={confirmation} onChange={setConfirmation} autoComplete="new-password" />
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
        <div className="mt-3 flex items-center justify-between gap-3 rounded-[--radius-control] border border-line px-3 py-2.5">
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
    </div>
  );
}
