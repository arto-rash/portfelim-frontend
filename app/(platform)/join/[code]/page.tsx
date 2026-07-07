"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Building2, MapPin, Users } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";
import { SkeletonPage } from "@/components/ui/Skeleton";

type InviteInfo = { name: string; slug: string; location: string | null; members_count: number };

function membershipFor(user: { org_memberships?: { slug: string; status: string }[] }, slug: string) {
  return user.org_memberships?.find((m) => m.slug === slug) ?? null;
}

export default function JoinOrgPage() {
  const params = useParams<{ code: string }>();
  const code = params.code;
  const router = useRouter();
  const { user, loading, refresh } = useAuth();
  const { t } = useI18n();

  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    api
      .orgInviteInfo(code)
      .then(setInfo)
      .catch(() => setError(t("join_org_invalid")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const result = await api.joinOrgInvite(code);
      await refresh();
      if (result.status === "active") {
        router.replace("/qurum");
      } else {
        setRequested(true);
        setBusy(false);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("join_org_invalid"));
      setBusy(false);
    }
  }

  if (loading || (!info && !error)) return <SkeletonPage />;

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card padding="lg" className="text-center">
        {error && !info ? (
          <>
            <h1 className="font-display text-xl font-bold text-ink">{t("join_org_invalid")}</h1>
            <p className="mt-2 text-sm text-ink-muted">{t("join_org_invalid_hint")}</p>
          </>
        ) : info ? (
          <>
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <Building2 size={26} />
            </span>
            <p className="mt-4 text-sm text-ink-muted">{t("join_org_title")}</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">{info.name}</h1>
            <div className="mt-2 flex items-center justify-center gap-4 text-xs text-ink-muted">
              <span className="flex items-center gap-1">
                <Users size={12} /> {info.members_count} {t("org_members_count")}
              </span>
              {info.location && (
                <span className="flex items-center gap-1">
                  <MapPin size={12} /> {info.location}
                </span>
              )}
            </div>

            {error && <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

            {!user ? (
              <div className="mt-6 space-y-2">
                <p className="text-sm text-ink-secondary">{t("join_org_login_first")}</p>
                <div className="flex justify-center gap-2">
                  <Link
                    href="/login"
                    className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                  >
                    {t("log_in")}
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-muted"
                  >
                    {t("sign_up")}
                  </Link>
                </div>
              </div>
            ) : user.role !== "teacher" ? (
              <p className="mt-6 text-sm text-ink-muted">{t("join_org_wrong_role")}</p>
            ) : membershipFor(user, info.slug)?.status === "active" ? (
              <div className="mt-6">
                <p className="text-sm text-success">{t("join_org_already")}</p>
                <Link href="/qurum" className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">
                  {t("nav_my_org")} →
                </Link>
              </div>
            ) : requested || membershipFor(user, info.slug)?.status === "pending" ? (
              <div className="mt-6 rounded-lg bg-warning-bg px-4 py-3">
                <p className="text-sm font-medium text-warning">{t("join_org_pending")}</p>
                <p className="mt-1 text-xs text-ink-muted">{t("join_org_pending_hint")}</p>
              </div>
            ) : membershipFor(user, info.slug)?.status === "suspended" ? (
              <p className="mt-6 text-sm text-danger">{t("join_org_suspended")}</p>
            ) : (
              <>
                <button
                  onClick={join}
                  disabled={busy}
                  className="mt-6 w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {busy ? t("saving") : t("join_org_request_cta")}
                </button>
                <p className="mt-2 text-xs text-ink-muted">{t("join_org_request_hint")}</p>
              </>
            )}
          </>
        ) : null}
      </Card>
    </div>
  );
}
