"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Briefcase, ExternalLink, Trash2, Users } from "lucide-react";
import { api, type AdminJob, type Paginated } from "@/lib/api";
import { fmtBakuDate } from "@/lib/date";
import { useI18n } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { useConfirm } from "@/components/ConfirmProvider";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pagination } from "@/components/Pagination";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

function AdminJobs() {
  const { t, lang } = useI18n();
  const confirm = useConfirm();
  const [result, setResult] = useState<Paginated<AdminJob> | null>(null);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setResult(await api.adminJobs(page));
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(job: AdminJob) {
    if (!(await confirm({ message: t("admin_confirm_delete_job"), confirmLabel: t("delete"), danger: true }))) return;
    await api.adminDeleteJob(job.id);
    await load();
  }

  return (
    <FadeIn className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("admin_jobs_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("admin_jobs_sub")}</p>

      {!result ? (
        <div className="mt-6">
          <SkeletonRows rows={5} />
        </div>
      ) : result.data.length === 0 ? (
        <EmptyState className="mt-8" icon={Briefcase} title={t("admin_no_jobs")} />
      ) : (
        <>
          <div className="mt-6 space-y-2">
            {result.data.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-ink">{job.title}</span>
                    <Badge tone={job.is_open ? "success" : "neutral"} size="sm">
                      {job.is_open ? t("job_open") : t("job_closed")}
                    </Badge>
                  </div>
                  <div className="truncate text-xs text-ink-muted">
                    {job.organization} · {fmtBakuDate(job.created_at, lang)}
                  </div>
                </div>
                <span className="flex items-center gap-1 text-sm text-ink-secondary">
                  <Users size={14} /> {job.applications_count}
                </span>
                <Link
                  href={`/jobs/${job.id}`}
                  aria-label={t("view_public_page")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                >
                  <ExternalLink size={14} />
                </Link>
                <button
                  onClick={() => remove(job)}
                  aria-label={t("delete")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <Pagination page={result.current_page} lastPage={result.last_page} onChange={setPage} />
        </>
      )}
    </FadeIn>
  );
}

export default function AdminJobsPage() {
  return (
    <RequireAdmin>
      <AdminJobs />
    </RequireAdmin>
  );
}
