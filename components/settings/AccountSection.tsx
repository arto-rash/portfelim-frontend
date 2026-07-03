"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";

export function AccountSection() {
  const { user, updateProfile } = useAuth();
  const { t } = useI18n();

  const [name, setName] = useState("");
  const [school, setSchool] = useState("");
  const [organization, setOrganization] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setSchool(user.school ?? "");
      setOrganization(user.organization ?? "");
    }
  }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await updateProfile({
        name,
        ...(user?.role === "hirer" ? { organization: organization || null } : { school: school || null }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      if (err instanceof ApiError && err.errors) setError(Object.values(err.errors).flat().join(" "));
      else setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  if (!user) return null;

  return (
    <div className="space-y-5">
      {user.role === "teacher" && (
        <Link
          href="/profile/public"
          className="flex items-center justify-between rounded-[var(--radius-card)] border border-brand-200 bg-brand-50 p-4 text-sm transition-colors hover:bg-brand-100"
        >
          <div>
            <div className="font-semibold text-brand-900">{t("public_profile_title")}</div>
            <div className="text-brand-700">{t("public_profile_sub")}</div>
          </div>
          <ExternalLink size={16} className="shrink-0 text-brand-600" />
        </Link>
      )}

      <Card>
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}
          {saved && (
            <div className="rounded-lg bg-success-bg px-3 py-2 text-sm text-success">{t("profile_saved")}</div>
          )}

          <div className="flex items-center gap-4">
            <Avatar name={user.name} size="lg" />
            <div className="min-w-0">
              <div className="font-semibold text-ink">{user.name}</div>
              <div className="text-sm text-ink-muted">{user.email}</div>
            </div>
          </div>

          <Field label={t("full_name")}>
            <Input type="text" required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>

          <Field label={t("email")} hint={t("email_readonly")}>
            <Input type="email" disabled value={user.email} />
          </Field>

          {user.role === "hirer" ? (
            <Field label={t("organization")}>
              <Input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder={t("organization_ph")}
              />
            </Field>
          ) : user.role === "teacher" ? (
            <Field label={t("where_teach")}>
              <Input
                type="text"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                placeholder={t("school_ph")}
              />
            </Field>
          ) : null}

          <Button type="submit" loading={saving}>
            {t("save_changes")}
          </Button>
        </form>
      </Card>
    </div>
  );
}
