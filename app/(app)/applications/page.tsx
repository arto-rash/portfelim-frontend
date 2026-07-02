"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type MyApplication } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { statusBadgeClasses } from "@/lib/jobs";

function MyApplications() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const [applications, setApplications] = useState<MyApplication[] | null>(null);

  const load = useCallback(async () => {
    setApplications(await api.myApplications());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function withdraw(app: MyApplication) {
    if (!(await confirm({ message: t("confirm_withdraw"), danger: true }))) return;
    await api.withdrawApplication(app.id);
    await load();
  }

  if (!applications) {
    return <SkeletonRows />;
  }

  const statusLabel = {
    pending: t("app_status_pending"),
    reviewed: t("app_status_reviewed"),
    accepted: t("app_status_accepted"),
    rejected: t("app_status_rejected"),
  } as const;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t("my_applications")}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("my_applications_sub")}</p>
        </div>
        <Link href="/jobs" className="text-sm font-medium text-indigo-600 hover:underline">
          {t("jobs_title")}
        </Link>
      </div>

      {applications.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          {t("no_applications_yet")}
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {applications.map((app) => (
            <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="min-w-0">
                {app.job ? (
                  <Link href={`/jobs/${app.job.id}`} className="font-semibold text-indigo-600 hover:underline">
                    {app.job.title}
                  </Link>
                ) : (
                  <span className="font-semibold text-slate-400">{t("job_deleted")}</span>
                )}
                <div className="mt-0.5 text-xs text-slate-400">
                  {app.job?.organization} · {new Date(app.created_at).toLocaleDateString()}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${statusBadgeClasses(app.status)}`}>
                  {statusLabel[app.status]}
                </span>
                {app.status === "pending" && (
                  <button onClick={() => withdraw(app)} className="text-sm text-red-600 hover:underline">
                    {t("withdraw")}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MyApplicationsPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <MyApplications />
    </RequireRole>
  );
}
