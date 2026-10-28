"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { api, avatarSrc, type AdminExam, type Paginated } from "@/lib/api";
import { bakuDay, dayToDate, fmtBakuDateTime, fmtDate } from "@/lib/date";
import { useI18n } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Input, Select } from "@/components/ui/Field";
import { Pagination } from "@/components/Pagination";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

/** One filter for what the admin usually asks: tests, homework, or what broke. */
const SHOW = ["", "exam", "homework", "failed"] as const;

/** "11 Okt, 22:11" in Baku – minutes are enough to tell exams apart. */
function when(iso: string, lang: string): string {
  const day = fmtDate(dayToDate(bakuDay(iso)), lang, { day: "numeric", month: "short" });
  return `${day}, ${fmtBakuDateTime(iso, lang, { hour: "2-digit", minute: "2-digit" })}`;
}

function AdminExams() {
  const { t, lang } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [result, setResult] = useState<Paginated<AdminExam> | null>(null);
  // In the URL, like the users list: opening a teacher and coming back keeps the place.
  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [show, setShow] = useState(() => searchParams.get("show") ?? "");
  const [page, setPage] = useState(() => Number(searchParams.get("page")) || 1);

  useEffect(() => {
    let live = true;
    api
      .adminExams({
        q: search || undefined,
        purpose: show === "exam" || show === "homework" ? show : undefined,
        status: show === "failed" ? "failed" : undefined,
        page,
      })
      .then((r) => live && setResult(r))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [search, show, page]);

  const currentQs = searchParams.toString();
  useEffect(() => {
    const next = new URLSearchParams();
    if (search) next.set("q", search);
    if (show) next.set("show", show);
    if (page > 1) next.set("page", String(page));
    const qs = next.toString();
    if (qs === currentQs) return;
    router.replace(qs ? `/admin/exams?${qs}` : "/admin/exams", { scroll: false });
  }, [search, show, page, router, currentQs]);

  const label = { "": "admin_exams_all", exam: "admin_exams_only_exams", homework: "admin_exams_only_homework", failed: "admin_exams_only_failed" } as const;

  return (
    <FadeIn className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("admin_exams_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("admin_exams_sub")}</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearch(q.trim());
        }}
        className="mt-5 flex flex-wrap gap-2"
      >
        <div className="relative min-w-48 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("admin_search_exams")}
            className="mt-0 pl-9"
          />
        </div>
        <Select
          value={show}
          onChange={(e) => {
            setShow(e.target.value);
            setPage(1);
          }}
          className="mt-0 w-auto"
        >
          {SHOW.map((v) => (
            <option key={v} value={v}>
              {t(label[v])}
            </option>
          ))}
        </Select>
      </form>

      {!result ? (
        <div className="mt-6">
          <SkeletonRows rows={8} />
        </div>
      ) : result.data.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink-muted">{t("admin_no_exams")}</p>
      ) : (
        <>
          <div className="mt-6 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-card">
            {result.data.map((e, i) => (
              <div key={e.id} className={`relative px-4 py-3 transition-colors hover:bg-surface-subtle ${i > 0 ? "border-t border-line" : ""}`}>
                {/* Covers the row: anywhere but the teacher's name opens the exam. */}
                <Link
                  href={`/admin/exams/${e.id}`}
                  aria-label={e.title}
                  className="absolute inset-0 rounded-[inherit] focus-visible:ring-2 focus-visible:ring-brand-100"
                />
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="pointer-events-none min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink">{e.title}</span>
                      {e.purpose === "homework" && (
                        <Badge tone="info" size="sm">
                          {t("admin_exams_only_homework")}
                        </Badge>
                      )}
                      {e.status === "failed" && (
                        <Badge tone="danger" size="sm">
                          {t("admin_exam_failed")}
                        </Badge>
                      )}
                      {e.status === "processing" && (
                        <Badge tone="warning" size="sm">
                          {t("admin_exam_preparing")}
                        </Badge>
                      )}
                    </div>
                    {e.instructions && (
                      <p className="mt-1 line-clamp-2 text-sm text-ink-secondary">“{e.instructions}”</p>
                    )}
                    <p className="mt-1 text-xs text-ink-muted">
                      {[
                        e.subject,
                        e.grade,
                        e.status === "completed" ? t("admin_exam_questions").replace("{n}", String(e.questions)) : null,
                        e.variants > 1 ? t("admin_exam_variants").replace("{n}", String(e.variants)) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {e.error_message && <p className="mt-1 text-xs text-danger">{e.error_message}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 border-t border-line pt-2 sm:border-0 sm:pt-0 sm:text-right">
                    {e.user ? (
                      <Link href={`/admin/users/${e.user.id}`} style={{ position: "relative" }} className="flex min-h-11 items-center gap-2.5 rounded-lg hover:opacity-80 sm:flex-row-reverse">
                        <Avatar name={e.user.name} src={avatarSrc(e.user.avatar_slug)} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-brand-700">{e.user.name}</span>
                          <span className="block text-xs text-ink-muted">{when(e.created_at, lang)}</span>
                        </span>
                      </Link>
                    ) : (
                      <span className="text-xs text-ink-muted">{when(e.created_at, lang)}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Pagination page={result.current_page} lastPage={result.last_page} onChange={setPage} />
        </>
      )}
    </FadeIn>
  );
}

export default function AdminExamsPage() {
  return (
    <RequireAdmin>
      <Suspense fallback={<SkeletonRows rows={8} />}>
        <AdminExams />
      </Suspense>
    </RequireAdmin>
  );
}
