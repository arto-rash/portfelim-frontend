"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Briefcase, Clock, MapPin } from "lucide-react";
import { api, ApiError, type ApplicationStatus, type PublicJobDetail } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { employmentTypeLabel, statusBadgeClasses } from "@/lib/jobs";

export default function PublicJobPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useI18n();
  const { user, loading: authLoading } = useAuth();

  const [job, setJob] = useState<PublicJobDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [coverMessage, setCoverMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setJob(await api.publicJob(id));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setNotFound(true);
    }
  }, [id]);

  useEffect(() => {
    // Wait for auth to resolve so has_applied reflects the viewer.
    if (!authLoading) load();
  }, [load, authLoading]);

  async function submitApplication(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.applyToJob(id, coverMessage.trim() || undefined);
      setApplyOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900">{t("job_not_found")}</h1>
        <Link href="/jobs" className="mt-3 inline-block text-sm text-indigo-600 hover:underline">
          {t("back_to_jobs")}
        </Link>
      </div>
    );
  }

  if (!job) {
    return <SkeletonRows />;
  }

  const statusLabel: Record<ApplicationStatus, string> = {
    pending: t("app_status_pending"),
    reviewed: t("app_status_reviewed"),
    accepted: t("app_status_accepted"),
    rejected: t("app_status_rejected"),
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/jobs" className="text-sm text-slate-500 hover:text-slate-900">
        ← {t("back_to_jobs")}
      </Link>

      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6">
        {!job.is_open && (
          <div className="mb-4 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600">
            {t("job_closed_banner")}
          </div>
        )}
        <h1 className="text-2xl font-bold text-slate-900">{job.title}</h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
          <span className="flex items-center gap-1.5">
            <Briefcase size={14} />
            {job.organization_slug ? (
              <Link href={`/q/${job.organization_slug}`} className="text-indigo-600 hover:underline">
                {job.organization}
              </Link>
            ) : (
              job.organization
            )}
          </span>
          {job.location && (
            <span className="flex items-center gap-1">
              <MapPin size={13} /> {job.location}
            </span>
          )}
          {job.expires_at && job.is_open && (
            <span className="flex items-center gap-1">
              <Clock size={13} /> {t("apply_until")} {new Date(job.expires_at).toLocaleDateString()}
            </span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
          {job.subject && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">{job.subject}</span>
          )}
          {job.employment_type && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-600">
              {employmentTypeLabel(t, job.employment_type)}
            </span>
          )}
          {job.salary && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
              {job.salary}
            </span>
          )}
        </div>

        <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{job.description}</p>

        {/* CTA by viewer role */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          {job.is_owner ? (
            <Link
              href={`/qurum/jobs/${job.id}`}
              className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {t("manage_applicants")}
            </Link>
          ) : job.has_applied ? (
            <span
              className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${statusBadgeClasses(
                job.application_status ?? "pending",
              )}`}
            >
              {t("applied_label")} — {statusLabel[job.application_status ?? "pending"]}
            </span>
          ) : !job.is_open ? (
            <span className="text-sm text-slate-400">{t("job_closed_banner")}</span>
          ) : !user ? (
            <Link href="/login" className="text-sm font-medium text-indigo-600 hover:underline">
              {t("login_to_apply")}
            </Link>
          ) : user.role === "teacher" ? (
            <button
              onClick={() => setApplyOpen(true)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {t("apply_btn")}
            </button>
          ) : (
            <span className="text-sm text-slate-400">{t("teachers_only_apply")}</span>
          )}
        </div>
      </div>

      {applyOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setApplyOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-slate-900">{t("apply_title")}</h2>
            <p className="mt-1 text-sm text-slate-500">{job.title}</p>
            <form onSubmit={submitApplication} className="mt-4 space-y-4">
              {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
              <div>
                <label className="block text-sm font-medium text-slate-700">{t("cover_message")}</label>
                <textarea
                  value={coverMessage}
                  onChange={(e) => setCoverMessage(e.target.value)}
                  rows={5}
                  placeholder={t("cover_message_ph")}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApplyOpen(false)}
                  className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {busy ? t("saving") : t("apply_btn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
