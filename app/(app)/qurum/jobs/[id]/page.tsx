"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { api, type Applicant, type ApplicationStatus, type JobPost } from "@/lib/api";
import { useOrg } from "@/lib/org";
import { roleHome } from "@/lib/roleHome";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { statusBadgeClasses } from "@/lib/jobs";
import { publicProfileUrl } from "@/lib/links";

function Applicants() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { user, loading, org: membership } = useOrg();
  const router = useRouter();
  const { t } = useI18n();

  const orgId = membership?.id ?? null;

  const [post, setPost] = useState<JobPost | null>(null);
  const [applications, setApplications] = useState<Applicant[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    const data = await api.jobApplicants(orgId, id);
    setPost(data.post);
    setApplications(data.applications);
  }, [orgId, id]);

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

  if (!post || !orgId) {
    return <SkeletonRows />;
  }

  async function setStatus(app: Applicant, status: ApplicationStatus) {
    if (!orgId) return;
    await api.setApplicationStatus(orgId, id, app.id, status);
    setApplications((apps) => apps.map((a) => (a.id === app.id ? { ...a, status } : a)));
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/qurum/jobs" className="text-sm text-ink-muted hover:text-ink">
        ← {t("org_jobs_title")}
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-ink">{post.title}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {applications.length} {t("applicants_count")}
      </p>

      {applications.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-line-strong p-10 text-center text-ink-muted">
          {t("no_applicants_yet")}
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {applications.map((app) => (
            <div key={app.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {app.profile_slug ? (
                      <Link
                        href={publicProfileUrl(app.profile_slug)}
                        className="flex items-center gap-1 font-semibold text-brand-600 hover:underline"
                      >
                        {app.name} <ExternalLink size={12} />
                      </Link>
                    ) : (
                      <span className="font-semibold text-ink">{app.name}</span>
                    )}
                    {!app.profile_slug && (
                      <span className="text-xs text-ink-muted">{t("no_public_profile")}</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-muted">
                    {app.headline && <span>{app.headline} · </span>}
                    {app.email} · {new Date(app.created_at).toLocaleDateString()}
                  </div>
                </div>
                <select
                  value={app.status}
                  onChange={(e) => setStatus(app, e.target.value as ApplicationStatus)}
                  className={`rounded-lg border-0 px-2.5 py-1.5 text-sm font-medium outline-none ${statusBadgeClasses(app.status)}`}
                >
                  <option value="pending">{t("app_status_pending")}</option>
                  <option value="reviewed">{t("app_status_reviewed")}</option>
                  <option value="accepted">{t("app_status_accepted")}</option>
                  <option value="rejected">{t("app_status_rejected")}</option>
                </select>
              </div>
              {app.cover_message && (
                <div className="mt-3 border-t border-line pt-3">
                  <button
                    onClick={() => setExpanded(expanded === app.id ? null : app.id)}
                    className="flex items-center gap-1 text-sm text-ink-muted hover:text-ink"
                  >
                    {t("cover_message")}
                    {expanded === app.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {expanded === app.id && (
                    <p className="mt-2 whitespace-pre-wrap text-sm text-ink-secondary">{app.cover_message}</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function JobApplicantsPage() {
  return <Applicants />;
}
