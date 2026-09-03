"use client";

import { useCallback, useEffect, useState } from "react";
import { Ban, RotateCcw, Search, Trash2 } from "lucide-react";
import { api, ApiError, type AdminUser, type Paginated } from "@/lib/api";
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

  const [result, setResult] = useState<Paginated<AdminUser> | null>(null);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setResult(await api.adminUsers({ q: search || undefined, role: role || undefined, page }));
  }, [search, role, page]);

  useEffect(() => {
    load();
  }, [load]);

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
                className={`flex flex-wrap items-center gap-3 px-4 py-3 ${i > 0 ? "border-t border-line" : ""}`}
              >
                <Avatar name={u.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-ink">{u.name}</span>
                    {u.is_admin && (
                      <Badge tone="neutral" size="sm">
                        {t("nav_admin")}
                      </Badge>
                    )}
                  </div>
                  <div className="truncate text-xs text-ink-muted">{u.email}</div>
                </div>
                <div className="hidden text-right text-xs text-ink-muted sm:block">
                  {u.role === "teacher" && `${u.exams_count} ${t("nav_exams").toLowerCase()}`}
                  {u.role === "staff" && `${u.jobs_count} ${t("nav_jobs").toLowerCase()}`}
                  <div>{new Date(u.created_at).toLocaleDateString(lang)}</div>
                </div>
                {u.deactivated_at ? (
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
                  aria-label={u.deactivated_at ? t("admin_reactivate") : t("admin_deactivate")}
                  title={u.deactivated_at ? t("admin_reactivate") : t("admin_deactivate")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:pointer-events-none disabled:opacity-30"
                >
                  {u.deactivated_at ? <RotateCcw size={14} /> : <Ban size={14} />}
                </button>
                <button
                  onClick={() => remove(u)}
                  disabled={u.is_admin}
                  aria-label={t("delete")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger disabled:pointer-events-none disabled:opacity-30"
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

export default function AdminUsersPage() {
  return (
    <RequireAdmin>
      <AdminUsers />
    </RequireAdmin>
  );
}
