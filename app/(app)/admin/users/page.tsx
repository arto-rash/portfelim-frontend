"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Ban, ChevronRight, RotateCcw, Search, Trash2 } from "lucide-react";
import { api, ApiError, avatarSrc, type AdminUser, type Paginated } from "@/lib/api";
import { fmtBakuDate, fmtBakuDateTime } from "@/lib/date";
import { useI18n } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { useConfirm } from "@/components/ConfirmProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Input, Select } from "@/components/ui/Field";
import { Pagination } from "@/components/Pagination";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

const ROLE_TONE = { teacher: "brand", staff: "info", student: "success" } as const;

function AdminUsers() {
  const { t, lang } = useI18n();
  const confirm = useConfirm();

  const router = useRouter();
  const searchParams = useSearchParams();

  const [result, setResult] = useState<Paginated<AdminUser> | null>(null);
  // The filters live in the URL so that opening an account and coming back
  // does not silently reset the list you were working through.
  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const [role, setRole] = useState(() => searchParams.get("role") ?? "");
  // "" = newest accounts first; "last_seen" = most recently active first.
  const [sort, setSort] = useState(() => searchParams.get("sort") ?? "");
  const [page, setPage] = useState(() => Number(searchParams.get("page")) || 1);
  // "" = 20 a page; "10", "50" or "all".
  const [perPage, setPerPage] = useState(() => searchParams.get("per_page") ?? "");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setResult(await api.adminUsers({ q: search || undefined, role: role || undefined, sort: sort || undefined, page, perPage: perPage || undefined }));
  }, [search, role, sort, page, perPage]);

  useEffect(() => {
    load();
  }, [load]);

  // Replace rather than push: Back should leave the list, not walk back
  // through every filter the admin tried on the way here. Skipping the write
  // when the URL already says this matters — an unconditional replace fires
  // on mount too, and that re-render steals focus from the search box.
  const currentQs = searchParams.toString();
  useEffect(() => {
    const next = new URLSearchParams();
    if (search) next.set("q", search);
    if (role) next.set("role", role);
    if (sort) next.set("sort", sort);
    if (page > 1) next.set("page", String(page));
    if (perPage) next.set("per_page", perPage);
    const qs = next.toString();
    if (qs === currentQs) return;
    router.replace(qs ? `/admin/users?${qs}` : "/admin/users", { scroll: false });
  }, [search, role, sort, page, perPage, router, currentQs]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(q.trim());
  }

  /**
   * Suspend or restore. Only the suspend direction asks for confirmation:
   * giving someone their account back is not the destructive half.
   */
  async function toggleActive(user: AdminUser) {
    const deactivating = user.deactivated_at === null;
    if (
      deactivating &&
      !(await confirm({
        message: t("admin_confirm_deactivate"),
        confirmLabel: t("admin_deactivate"),
        danger: true,
      }))
    ) {
      return;
    }
    setError(null);
    try {
      await api.adminSetUserActive(user.id, !deactivating);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update this account.");
    }
  }

  async function remove(user: AdminUser) {
    if (!(await confirm({ message: t("admin_confirm_delete_user"), confirmLabel: t("delete"), danger: true }))) return;
    setError(null);
    try {
      await api.adminDeleteUser(user.id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete user.");
    }
  }

  return (
    <FadeIn className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("admin_users_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("admin_users_sub")}</p>

      <form onSubmit={submitSearch} className="mt-5 flex flex-wrap gap-2">
        <div className="relative min-w-48 flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("admin_search_users")}
            className="mt-0 pl-9"
          />
        </div>
        <Select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          className="mt-0 w-auto"
        >
          <option value="">{t("admin_all_roles")}</option>
          <option value="teacher">{t("role_teacher")}</option>
          <option value="staff">{t("role_staff")}</option>
          <option value="student">{t("role_student")}</option>
        </Select>
        <Select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          className="mt-0 w-auto"
          aria-label={t("admin_sort")}
        >
          <option value="">{t("admin_sort_newest")}</option>
          <option value="last_seen">{t("admin_sort_last_seen")}</option>
        </Select>
      </form>

      {error && <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

      {!result ? (
        <div className="mt-6">
          <SkeletonRows rows={6} />
        </div>
      ) : result.data.length === 0 ? (
        <p className="mt-10 text-center text-sm text-ink-muted">{t("admin_no_users")}</p>
      ) : (
        <>
          <div className="mt-6 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-card">
            {result.data.map((u, i) => (
              <div
                key={u.id}
                className={`relative flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-subtle ${
                  i > 0 ? "border-t border-line" : ""
                }`}
              >
                {/* Covers the row, so anywhere but the two buttons opens the
                    account. The buttons sit above it on their own stacking
                    level rather than being nested inside a link. */}
                <Link
                  href={`/admin/users/${u.id}`}
                  aria-label={u.name}
                  className="absolute inset-0 rounded-[inherit] focus-visible:ring-2 focus-visible:ring-brand-100"
                />
                <Avatar name={u.name} src={avatarSrc(u.avatar_slug)} size="sm" />
                <div className="pointer-events-none min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-ink">{u.name}</span>
                    {u.is_admin && (
                      <Badge tone="neutral" size="sm">
                        {t("nav_admin")}
                      </Badge>
                    )}
                    {u.profile_public && (
                      <Badge tone="success" size="sm">
                        {t("admin_profile_public")}
                      </Badge>
                    )}
                    {u.exclude_from_stats && !u.is_admin && (
                      <Badge tone="neutral" size="sm">
                        {t("admin_not_counted")}
                      </Badge>
                    )}
                  </div>
                  <div className="truncate text-xs text-ink-muted">{u.email}</div>
                  {/* Shown on phones too: when sorting by it, it is the point. */}
                  <div className="text-xs text-ink-muted">
                    {t("admin_user_last_seen")}:{" "}
                    {u.last_seen_at
                      ? fmtBakuDateTime(u.last_seen_at, lang, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
                      : t("admin_user_never_seen")}
                  </div>
                </div>
                <div className="pointer-events-none hidden text-right text-xs text-ink-muted sm:block">
                  {u.role === "teacher" &&
                    [
                      t("admin_n_exams").replace("{n}", String(u.exams_count)),
                      u.variants_count > u.exams_count ? t("admin_n_variants").replace("{n}", String(u.variants_count)) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  {u.role === "staff" && `${u.jobs_count} ${t("nav_jobs").toLowerCase()}`}
                  <div>{fmtBakuDate(u.created_at, lang)}</div>
                </div>
                {u.deletion_at ? (
                  <Badge tone="danger" size="sm">
                    {t("admin_deleting").replace("{date}", fmtBakuDate(u.deletion_at, lang))}
                  </Badge>
                ) : u.deactivated_at ? (
                  <Badge tone="danger" size="sm">
                    {t("admin_deactivated")}
                  </Badge>
                ) : (
                  <Badge tone={ROLE_TONE[u.role] ?? "neutral"} size="sm">
                    {t(`role_${u.role}` as "role_teacher")}
                  </Badge>
                )}
                <button
                  onClick={() => toggleActive(u)}
                  disabled={u.is_admin}
                  style={{ position: "relative" }}
                  aria-label={u.deactivated_at ? t("admin_reactivate") : t("admin_deactivate")}
                  title={u.deactivated_at ? t("admin_reactivate") : t("admin_deactivate")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:pointer-events-none disabled:opacity-30"
                >
                  {u.deactivated_at ? <RotateCcw size={14} /> : <Ban size={14} />}
                </button>
                <button
                  onClick={() => remove(u)}
                  disabled={u.is_admin}
                  style={{ position: "relative" }}
                  aria-label={t("delete")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger disabled:pointer-events-none disabled:opacity-30"
                >
                  <Trash2 size={14} />
                </button>
                <ChevronRight size={15} className="pointer-events-none shrink-0 text-ink-muted" />
              </div>
            ))}
          </div>
          <Pagination page={result.current_page} lastPage={result.last_page} onChange={setPage} />
          <label className="mt-4 flex items-center justify-center gap-2 text-sm text-ink-muted">
            {t("admin_per_page")}
            {/* The control is full-width by default; the wrapper keeps it to its options. */}
            <span className="w-28">
              <Select
                value={perPage || "20"}
                onChange={(e) => {
                  setPerPage(e.target.value === "20" ? "" : e.target.value);
                  setPage(1);
                }}
                className="mt-0"
              >
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="50">50</option>
                <option value="all">{t("admin_per_page_all")}</option>
              </Select>
            </span>
          </label>
        </>
      )}
    </FadeIn>
  );
}

export default function AdminUsersPage() {
  return (
    <RequireAdmin>
      <Suspense fallback={<SkeletonRows rows={6} />}>
        <AdminUsers />
      </Suspense>
    </RequireAdmin>
  );
}
