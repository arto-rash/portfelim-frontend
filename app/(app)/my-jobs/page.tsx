"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Archive, Briefcase, Pencil, Plus, Trash2, Users } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatCard } from "@/components/ui/StatCard";
import { api, ApiError, type EmploymentType, type JobPost } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { employmentTypeLabel } from "@/lib/jobs";

const field = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500";
const label = "block text-sm font-medium text-slate-700";

// datetime-local wants local time without the timezone suffix.
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function MyJobs() {
  const { t } = useI18n();
  const confirm = useConfirm();

  const [jobs, setJobs] = useState<JobPost[] | null>(null);
  const [modal, setModal] = useState<{ open: boolean; editing: JobPost | null }>({ open: false, editing: null });

  const load = useCallback(async () => {
    setJobs(await api.myJobs());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleStatus(job: JobPost) {
    await api.updateJob(job.id, {
      title: job.title,
      description: job.description,
      status: job.status === "open" ? "closed" : "open",
    });
    await load();
  }

  async function remove(job: JobPost) {
    if (!(await confirm({ message: t("confirm_delete"), danger: true }))) return;
    await api.deleteJob(job.id);
    await load();
  }

  if (!jobs) {
    return <SkeletonRows />;
  }

  const openPosts = jobs.filter((j) => j.status === "open").length;
  const totalApplicants = jobs.reduce((sum, j) => sum + (j.applications_count ?? 0), 0);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("my_jobs_title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("my_jobs_sub")}</p>
        </div>
        <button
          onClick={() => setModal({ open: true, editing: null })}
          className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
        >
          <Plus size={15} /> {t("new_job")}
        </button>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <StatCard icon={Briefcase} label={t("job_open")} value={openPosts} />
        <StatCard icon={Users} label={t("applicants_count")} value={totalApplicants} tone="success" />
        <StatCard icon={Archive} label={t("job_closed")} value={jobs.length - openPosts} />
      </div>

      {jobs.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={Briefcase}
            title={t("my_jobs_empty")}
            action={{ label: t("new_job"), onClick: () => setModal({ open: true, editing: null }) }}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {jobs.map((job) => (
            <div key={job.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{job.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        job.status === "open" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {job.status === "open" ? t("job_open") : t("job_closed")}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-400">
                    {job.subject && <span>{job.subject}</span>}
                    {job.employment_type && <span>{employmentTypeLabel(t, job.employment_type)}</span>}
                    {job.location && <span>{job.location}</span>}
                    {job.expires_at && (
                      <span>
                        {t("apply_until")} {new Date(job.expires_at).toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Link
                    href={`/my-jobs/${job.id}`}
                    className="flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
                  >
                    <Users size={14} /> {job.applications_count ?? 0}
                  </Link>
                  <button
                    onClick={() => setModal({ open: true, editing: job })}
                    aria-label={t("edit")}
                    className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => remove(job)}
                    aria-label={t("delete")}
                    className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3 text-sm">
                <button onClick={() => toggleStatus(job)} className="text-slate-500 hover:text-slate-900">
                  {job.status === "open" ? t("close_job") : t("reopen_job")}
                </button>
                <Link href={`/jobs/${job.id}`} className="text-indigo-600 hover:underline">
                  {t("view_public_page")}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal.open && (
        <JobModal
          editing={modal.editing}
          onClose={() => setModal({ open: false, editing: null })}
          onSaved={async () => {
            setModal({ open: false, editing: null });
            await load();
          }}
        />
      )}
    </div>
  );
}

function JobModal({
  editing,
  onClose,
  onSaved,
}: {
  editing: JobPost | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [subject, setSubject] = useState(editing?.subject ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [location, setLocation] = useState(editing?.location ?? "");
  const [employmentType, setEmploymentType] = useState<EmploymentType | "">(editing?.employment_type ?? "");
  const [salary, setSalary] = useState(editing?.salary ?? "");
  const [expiresAt, setExpiresAt] = useState(toLocalInput(editing?.expires_at ?? null));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const data = {
      title,
      subject: subject || null,
      description,
      location: location || null,
      employment_type: employmentType || null,
      salary: salary || null,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
    };
    try {
      if (editing) await api.updateJob(editing.id, data);
      else await api.createJob(data);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.errors) setError(Object.values(err.errors).flat().join(" "));
      else setError(err instanceof ApiError ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-slate-900">{editing ? t("edit_job") : t("new_job")}</h2>
        <form onSubmit={submit} className="mt-4 space-y-4">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div>
            <label className={label}>{t("job_title_label")}</label>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label}>{t("job_subject")}</label>
              <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className={field} />
            </div>
            <div>
              <label className={label}>{t("employment_type")}</label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType | "")}
                className={field}
              >
                <option value="">—</option>
                <option value="full_time">{t("emp_full_time")}</option>
                <option value="part_time">{t("emp_part_time")}</option>
                <option value="contract">{t("emp_contract")}</option>
                <option value="tutoring">{t("emp_tutoring")}</option>
              </select>
            </div>
          </div>
          <div>
            <label className={label}>{t("job_description")}</label>
            <textarea
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={6}
              className={field}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label}>{t("location")}</label>
              <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className={field} />
            </div>
            <div>
              <label className={label}>{t("salary_label")}</label>
              <input
                type="text"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                placeholder={t("salary_ph")}
                className={field}
              />
            </div>
          </div>
          <div>
            <label className={label}>{t("apply_deadline")}</label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className={field}
            />
            <p className="mt-1 text-xs text-slate-400">{t("apply_deadline_hint")}</p>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {busy ? t("saving") : editing ? t("save_changes") : t("publish_job")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function MyJobsPage() {
  return (
    <RequireRole roles={["hirer"]}>
      <MyJobs />
    </RequireRole>
  );
}
