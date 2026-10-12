"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, CalendarPlus, Search, Trash2, Users } from "lucide-react";
import { api, type AdminOrg, type Paginated } from "@/lib/api";
import { fmtBakuDate } from "@/lib/date";
import { useI18n } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { useConfirm } from "@/components/ConfirmProvider";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/Pagination";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

function PlanBadge({ org }: { org: AdminOrg }) {
  const { t } = useI18n();
  if (!org.plan_active) return <Badge tone="danger" size="sm">{t("org_plan_expired")}</Badge>;
  if (org.plan === "trial") return <Badge tone="warning" size="sm">{t("org_plan_trial")}</Badge>;
  return <Badge tone="success" size="sm">{t("org_plan_active")}</Badge>;
}

function AdminOrgs() {
  const { t, lang } = useI18n();
  const confirm = useConfirm();
  const [result, setResult] = useState<Paginated<AdminOrg> | null>(null);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [planFor, setPlanFor] = useState<AdminOrg | null>(null);
  const [months, setMonths] = useState(1);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setResult(await api.adminOrgs({ q: query || undefined, page }));
  }, [page, query]);

  useEffect(() => {
    load();
  }, [load]);

  async function activate() {
    if (!planFor) return;
    setBusy(true);
    try {
      await api.adminActivateOrgPlan(planFor.id, months);
      setPlanFor(null);
      setMonths(1);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function remove(org: AdminOrg) {
    if (!(await confirm({ message: t("admin_confirm_delete_org"), confirmLabel: t("delete"), danger: true }))) return;
    await api.adminDeleteOrg(org.id);
    await load();
  }

  return (
    <FadeIn className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("admin_orgs_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("admin_orgs_sub")}</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(q);
        }}
        className="mt-5 flex max-w-sm items-center gap-2"
      >
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("search")}
            className="w-full rounded-lg border border-line py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500"
          />
        </div>
      </form>

      {!result ? (
        <div className="mt-6">
          <SkeletonRows rows={5} />
        </div>
      ) : result.data.length === 0 ? (
        <EmptyState className="mt-8" icon={Building2} title={t("admin_no_orgs")} />
      ) : (
        <>
          <div className="mt-6 space-y-2">
            {result.data.map((org) => (
              <div
                key={org.id}
                className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-ink">{org.name}</span>
                    <PlanBadge org={org} />
                  </div>
                  <div className="truncate text-xs text-ink-muted">
                    {org.owner ? `${org.owner.name} · ${org.owner.email} · ` : ""}
                    {org.plan_until
                      ? `${t("org_plan_until")} ${fmtBakuDate(org.plan_until, lang)}`
                      : t("org_plan_none")}
                  </div>
                </div>
                <span className="flex items-center gap-1 text-sm text-ink-secondary">
                  <Users size={14} /> {org.members_count}
                </span>
                <button
                  onClick={() => setPlanFor(org)}
                  className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-muted"
                >
                  <CalendarPlus size={13} /> {t("org_plan_activate")}
                </button>
                <button
                  onClick={() => remove(org)}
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

      <Modal open={!!planFor} onClose={() => setPlanFor(null)} title={t("org_plan_activate")} size="sm">
        {planFor && (
          <div className="space-y-4">
            <p className="text-sm text-ink-secondary">{planFor.name}</p>
            <div>
              <label className="block text-sm font-medium text-ink-secondary">{t("org_plan_months")}</label>
              <select
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand-500"
              >
                {[1, 3, 6, 12].map((m) => (
                  <option key={m} value={m}>
                    {m} {t("months_label")}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPlanFor(null)}
                className="rounded-lg px-4 py-2 text-sm text-ink-secondary hover:bg-surface-muted"
              >
                {t("cancel")}
              </button>
              <button
                onClick={activate}
                disabled={busy}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {busy ? t("saving") : t("org_plan_activate")}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </FadeIn>
  );
}

export default function AdminOrgsPage() {
  return (
    <RequireAdmin>
      <AdminOrgs />
    </RequireAdmin>
  );
}
