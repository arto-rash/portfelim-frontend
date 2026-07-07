"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Briefcase, MapPin, Search } from "lucide-react";
import { api, type JobPost, type Paginated } from "@/lib/api";
import { Pagination } from "@/components/Pagination";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { employmentTypeLabel } from "@/lib/jobs";

export default function JobsBoardPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [result, setResult] = useState<Paginated<JobPost> | null>(null);
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [search, setSearch] = useState<{ q: string; type: string }>({ q: "", type: "" });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setResult(
        await api.publicJobs({ q: search.q || undefined, type: search.type || undefined, page }),
      );
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    load();
  }, [load]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch({ q: q.trim(), type });
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t("jobs_title")}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("jobs_sub")}</p>
        </div>
        {user?.role === "teacher" && (
          <Link href="/applications" className="text-sm font-medium text-indigo-600 hover:underline">
            {t("my_applications")}
          </Link>
        )}
        {user?.role === "staff" && (
          <Link
            href="/qurum/jobs"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            {t("nav_post_job")}
          </Link>
        )}
      </div>

      <form onSubmit={submitSearch} className="mt-5 flex flex-wrap gap-2">
        <div className="relative min-w-48 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("jobs_search_ph")}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
        >
          <option value="">{t("emp_any")}</option>
          <option value="full_time">{t("emp_full_time")}</option>
          <option value="part_time">{t("emp_part_time")}</option>
          <option value="contract">{t("emp_contract")}</option>
          <option value="tutoring">{t("emp_tutoring")}</option>
        </select>
        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700"
        >
          {t("search")}
        </button>
      </form>

      {loading && !result ? (
        <div className="grid place-items-center py-24 text-slate-400">{t("loading")}</div>
      ) : !result || result.data.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          {t("jobs_empty")}
        </div>
      ) : (
        <>
          <div className="mt-6 space-y-3">
            {result.data.map((job) => (
              <Link
                key={job.id}
                href={`/jobs/${job.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">{job.title}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                      <Briefcase size={13} /> {job.organization}
                    </div>
                  </div>
                  {job.salary && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-sm font-medium text-emerald-700">
                      {job.salary}
                    </span>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                  {job.subject && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">{job.subject}</span>
                  )}
                  {job.employment_type && (
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-600">
                      {employmentTypeLabel(t, job.employment_type)}
                    </span>
                  )}
                  {job.location && (
                    <span className="flex items-center gap-1">
                      <MapPin size={12} /> {job.location}
                    </span>
                  )}
                  <span>{new Date(job.created_at).toLocaleDateString()}</span>
                </div>
              </Link>
            ))}
          </div>
          <Pagination page={result.current_page} lastPage={result.last_page} onChange={setPage} />
        </>
      )}
    </div>
  );
}
