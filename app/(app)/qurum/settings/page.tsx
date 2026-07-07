"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Building2, ExternalLink, Trash2, Upload } from "lucide-react";
import { api, ApiError, publicOrgLogoUrl, type Organization } from "@/lib/api";
import { useOrg } from "@/lib/org";
import { roleHome } from "@/lib/roleHome";
import { useI18n } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { SkeletonPage } from "@/components/ui/Skeleton";

const field = "mt-1 w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-brand-500";
const label = "block text-sm font-medium text-ink-secondary";

function OrgSettings() {
  const { user, loading, org: membership } = useOrg();
  const router = useRouter();
  const { t } = useI18n();


  const [org, setOrg] = useState<Organization | null>(null);
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [logoVersion, setLogoVersion] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  async function uploadLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !org) return;
    const formData = new FormData();
    formData.append("file", file);
    const updated = await api.uploadOrgLogo(org.id, formData);
    setOrg(updated);
    setLogoVersion((v) => v + 1); // bust the <img> cache
    e.target.value = "";
  }

  async function removeLogo() {
    if (!org) return;
    setOrg(await api.deleteOrgLogo(org.id));
  }

  const load = useCallback(async () => {
    if (!membership) return;
    const data = await api.org(membership.id);
    setOrg(data);
    setName(data.name);
    setAbout(data.about ?? "");
    setLocation(data.location ?? "");
    setWebsite(data.website ?? "");
  }, [membership]);

  useEffect(() => {
    if (loading) return;
    if (!user || !membership) {
      router.replace(user ? roleHome(user) : "/login");
      return;
    }
    if (membership.org_role !== "admin") {
      router.replace("/qurum");
      return;
    }
    load();
  }, [loading, user, membership, router, load]);

  if (!org) return <SkeletonPage />;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!org) return;
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      const updated = await api.updateOrg(org.id, {
        name,
        about: about || null,
        location: location || null,
        website: website || null,
      });
      setOrg(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      if (err instanceof ApiError && err.errors) setError(Object.values(err.errors).flat().join(" "));
      else setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("org_settings_title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("org_settings_sub")}</p>
        </div>
        <Link
          href={`/q/${org.slug}`}
          className="flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline"
        >
          {t("org_view_public_page")} <ExternalLink size={13} />
        </Link>
      </div>

      <Card className="mt-6">
        <h2 className="font-display text-base font-semibold text-ink">{t("org_logo_title")}</h2>
        <div className="mt-3 flex items-center gap-4">
          {org.has_logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`${publicOrgLogoUrl(org.slug)}?v=${logoVersion}`}
              alt={org.name}
              className="h-16 w-16 rounded-2xl border border-line object-cover"
            />
          ) : (
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <Building2 size={26} />
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={uploadLogo}
            />
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm text-ink-secondary hover:bg-surface-muted"
            >
              <Upload size={14} /> {t("org_logo_upload")}
            </button>
            {org.has_logo && (
              <button
                onClick={removeLogo}
                aria-label={t("delete")}
                className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-danger-bg hover:text-danger"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>
      </Card>

      <Card className="mt-4">
        <form onSubmit={save} className="space-y-4">
          {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}
          <div>
            <label className={label}>{t("org_name_label")}</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </div>
          <div>
            <label className={label}>{t("org_about_label")}</label>
            <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={5} className={field} />
            <p className="mt-1 text-xs text-ink-muted">{t("org_about_hint")}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label}>{t("location")}</label>
              <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className={field} />
            </div>
            <div>
              <label className={label}>{t("org_website_label")}</label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://"
                className={field}
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-3">
            {saved && <span className="text-sm text-success">{t("saved")}</span>}
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {busy ? t("saving") : t("save_changes")}
            </button>
          </div>
        </form>
      </Card>

      <Card className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">{t("org_plan_title")}</h2>
            <p className="mt-1 text-sm text-ink-muted">
              {org.plan_until
                ? `${t("org_plan_until")} ${new Date(org.plan_until).toLocaleDateString()}`
                : t("org_plan_none")}
            </p>
          </div>
          {org.plan_active ? (
            <Badge tone={org.plan === "trial" ? "warning" : "success"}>
              {org.plan === "trial" ? t("org_plan_trial") : t("org_plan_active")}
            </Badge>
          ) : (
            <Badge tone="danger">{t("org_plan_expired")}</Badge>
          )}
        </div>
        <p className="mt-3 border-t border-line pt-3 text-sm text-ink-muted">{t("org_plan_contact")}</p>
      </Card>
    </div>
  );
}

export default function OrgSettingsPage() {
  return <OrgSettings />;
}
