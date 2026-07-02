"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MapPin, Search, UserRound } from "lucide-react";
import { api, publicTeacherFileUrl, type Paginated, type TeacherCard } from "@/lib/api";
import { Pagination } from "@/components/Pagination";
import { PremiumBadge } from "@/components/premium/PremiumBadge";
import { useI18n } from "@/lib/i18n";

export default function TeachersDirectoryPage() {
  const { t } = useI18n();
  const [result, setResult] = useState<Paginated<TeacherCard> | null>(null);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setResult(await api.publicTeachers({ q: search || undefined, page }));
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
    setSearch(q.trim());
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">{t("teachers_title")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("teachers_sub")}</p>

      <form onSubmit={submitSearch} className="mt-5 flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("teachers_search_ph")}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 outline-none focus:border-indigo-500"
          />
        </div>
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
          {t("teachers_empty")}
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((teacher) => (
              <Link
                key={teacher.slug}
                href={`/teachers/${teacher.slug}`}
                className={`relative rounded-xl border bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-lift ${
                  teacher.is_premium ? "border-premium/40 shadow-card" : "border-slate-200"
                }`}
              >
                {teacher.is_premium && (
                  <span className="absolute -top-2.5 right-4">
                    <PremiumBadge size="sm" />
                  </span>
                )}
                <div className="flex items-center gap-3">
                  {teacher.has_avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={publicTeacherFileUrl(teacher.slug, "avatar")}
                      alt=""
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  ) : (
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-indigo-100 text-indigo-600">
                      <UserRound size={22} />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">{teacher.name}</div>
                    {teacher.headline && (
                      <div className="truncate text-sm text-slate-500">{teacher.headline}</div>
                    )}
                  </div>
                </div>
                {teacher.subjects.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {teacher.subjects.slice(0, 4).map((s) => (
                      <span key={s} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
                {teacher.location && (
                  <div className="mt-3 flex items-center gap-1 text-xs text-slate-400">
                    <MapPin size={12} /> {teacher.location}
                  </div>
                )}
              </Link>
            ))}
          </div>
          <Pagination page={result.current_page} lastPage={result.last_page} onChange={setPage} />
        </>
      )}
    </div>
  );
}
