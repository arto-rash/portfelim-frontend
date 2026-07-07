"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Briefcase, Building2, Check, Copy, FileText, FolderOpen, GraduationCap, RefreshCw, Send, Users } from "lucide-react";
import { api, type Organization, type OrgOverview } from "@/lib/api";
import { useOrg } from "@/lib/org";
import { OrgSwitcher } from "@/components/org/OrgSwitcher";
import { roleHome } from "@/lib/roleHome";
import { useI18n } from "@/lib/i18n";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { useConfirm } from "@/components/ConfirmProvider";

function PlanBadge({ org }: { org: Organization }) {
  const { t } = useI18n();
  if (!org.plan_active) return <Badge tone="danger">{t("org_plan_expired")}</Badge>;
  if (org.plan === "trial") return <Badge tone="warning">{t("org_plan_trial")}</Badge>;
  return <Badge tone="success">{t("org_plan_active")}</Badge>;
}

function QurumHome() {
  const { user, loading, memberships, org: membership, select } = useOrg();
  const router = useRouter();
  const { t } = useI18n();
  const confirm = useConfirm();

  const [org, setOrg] = useState<Organization | null>(null);
  const [overview, setOverview] = useState<OrgOverview | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!membership) return;
    setOrg(null);
    setOverview(null);
    const data = await api.org(membership.id);
    setOrg(data);
    if (data.my_role === "admin") {
      setOverview(await api.orgOverview(data.id));
    }
  }, [membership]);

  useEffect(() => {
    if (loading) return;
    if (!user || !membership) {
      router.replace(user ? roleHome(user) : "/login");
      return;
    }
    load();
  }, [loading, user, membership, router, load]);

  if (!org) return <SkeletonPage />;

  const inviteLink =
    typeof window !== "undefined" && org.invite_code
      ? `${window.location.origin}/join/${org.invite_code}`
      : null;

  async function copyInvite() {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function regenerate() {
    if (!org) return;
    if (!(await confirm({ message: t("org_invite_regen_confirm"), danger: true }))) return;
    const { invite_code } = await api.regenerateOrgInvite(org.id);
    setOrg({ ...org, invite_code });
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-700">
            <Building2 size={22} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{org.name}</h1>
            <p className="mt-0.5 text-sm text-ink-muted">
              {org.members_count} {t("org_members_count")}
              {org.location ? ` · ${org.location}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <OrgSwitcher memberships={memberships} org={membership} onSelect={select} />
          <PlanBadge org={org} />
        </div>
      </div>

      {!org.plan_active && (
        <div className="mt-4 rounded-xl border border-danger/30 bg-danger-bg px-4 py-3 text-sm text-ink">
          {t("org_plan_expired_banner")}
        </div>
      )}
      {org.plan_active && org.plan === "trial" && org.plan_until && (
        <div className="mt-4 rounded-xl border border-warning/30 bg-warning-bg px-4 py-3 text-sm text-ink">
          {t("org_trial_banner")} {new Date(org.plan_until).toLocaleDateString()}
        </div>
      )}

      {overview && overview.pending_requests > 0 && (
        <Link
          href="/qurum/members"
          className="mt-4 flex items-center justify-between rounded-xl border border-warning/30 bg-warning-bg px-4 py-3 text-sm font-medium text-ink transition-shadow hover:shadow-card"
        >
          <span>
            {t("org_pending_title")}: {overview.pending_requests}
          </span>
          <span className="text-warning">→</span>
        </Link>
      )}

      {overview && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard icon={Users} label={t("org_members_count")} value={overview.members} />
          <StatCard icon={GraduationCap} label={t("org_stat_teachers")} value={overview.teachers} tone="success" />
          <StatCard icon={Briefcase} label={t("org_stat_open_jobs")} value={overview.open_jobs} />
          <StatCard icon={Send} label={t("org_stat_applications")} value={overview.applications} />
          <StatCard icon={FileText} label={t("org_stat_exams")} value={overview.exams} tone="success" />
          <StatCard icon={Users} label={t("org_stat_admins")} value={overview.admins} />
        </div>
      )}

      {org.invite_code && (
        <Card className="mt-6">
          <h2 className="font-display text-base font-semibold text-ink">{t("org_invite_title")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("org_invite_hint")}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm font-semibold tracking-wider text-ink">
              {org.invite_code}
            </code>
            <button
              onClick={copyInvite}
              className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? t("copied") : t("org_invite_copy")}
            </button>
            <button
              onClick={regenerate}
              className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm text-ink-secondary transition-colors hover:bg-surface-muted"
            >
              <RefreshCw size={14} /> {t("org_invite_regenerate")}
            </button>
          </div>
          {inviteLink && <p className="mt-2 break-all text-xs text-ink-muted">{inviteLink}</p>}
        </Card>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link href="/qurum/members" className="rounded-xl border border-line bg-surface p-5 transition-shadow hover:shadow-card">
          <Users size={18} className="text-brand-600" />
          <div className="mt-2 font-semibold text-ink">{t("nav_org_members")}</div>
          <p className="mt-0.5 text-sm text-ink-muted">{t("org_members_card_hint")}</p>
        </Link>
        <Link href="/qurum/library" className="rounded-xl border border-line bg-surface p-5 transition-shadow hover:shadow-card">
          <FolderOpen size={18} className="text-brand-600" />
          <div className="mt-2 font-semibold text-ink">{t("org_library_title")}</div>
          <p className="mt-0.5 text-sm text-ink-muted">{t("org_library_card_hint")}</p>
        </Link>
        <Link href="/qurum/jobs" className="rounded-xl border border-line bg-surface p-5 transition-shadow hover:shadow-card">
          <Briefcase size={18} className="text-brand-600" />
          <div className="mt-2 font-semibold text-ink">{t("nav_org_jobs")}</div>
          <p className="mt-0.5 text-sm text-ink-muted">{t("org_jobs_card_hint")}</p>
        </Link>
      </div>
    </div>
  );
}

export default function QurumPage() {
  return <QurumHome />;
}
