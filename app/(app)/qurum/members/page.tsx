"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink, PauseCircle, PlayCircle, ShieldCheck, UserMinus, UserPlus, Users, X } from "lucide-react";
import { api, ApiError, type Organization, type OrgMember } from "@/lib/api";
import { useOrg } from "@/lib/org";
import { roleHome } from "@/lib/roleHome";
import { useI18n } from "@/lib/i18n";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useConfirm } from "@/components/ConfirmProvider";
import { publicProfileUrl } from "@/lib/links";

function MemberRow({
  m,
  isAdmin,
  children,
}: {
  m: OrgMember;
  isAdmin: boolean;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {m.profile_slug ? (
            <Link
              href={publicProfileUrl(m.profile_slug)}
              className="flex items-center gap-1 font-semibold text-brand-600 hover:underline"
            >
              {m.name} <ExternalLink size={12} />
            </Link>
          ) : (
            <span className="font-semibold text-ink">{m.name}</span>
          )}
          {m.is_owner && <Badge tone="premium" size="sm">{t("org_owner_badge")}</Badge>}
          {!m.is_owner && m.org_role === "admin" && m.status === "active" && (
            <Badge tone="brand" size="sm" icon={<ShieldCheck size={11} />}>{t("org_role_admin")}</Badge>
          )}
          {m.status === "suspended" && <Badge tone="danger" size="sm">{t("member_suspended")}</Badge>}
        </div>
        <div className="mt-0.5 text-xs text-ink-muted">
          {m.headline ? `${m.headline} · ` : ""}
          {m.email}
          {m.joined_at ? ` · ${new Date(m.joined_at).toLocaleDateString()}` : ""}
        </div>
      </div>

      {isAdmin && !m.is_owner && <div className="flex shrink-0 items-center gap-1.5">{children}</div>}
    </div>
  );
}

function MembersPage() {
  const { user, loading, org: membership } = useOrg();
  const router = useRouter();
  const { t } = useI18n();
  const confirm = useConfirm();

  const [org, setOrg] = useState<Organization | null>(null);
  const [members, setMembers] = useState<OrgMember[] | null>(null);
  const [addEmail, setAddEmail] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!membership) return;
    const [orgData, memberData] = await Promise.all([
      api.org(membership.id),
      api.orgMembers(membership.id),
    ]);
    setOrg(orgData);
    setMembers(memberData);
  }, [membership]);

  useEffect(() => {
    if (loading) return;
    if (!user || !membership) {
      router.replace(user ? roleHome(user) : "/login");
      return;
    }
    load();
  }, [loading, user, membership, router, load]);

  if (!org || !members) return <SkeletonRows />;

  const isAdmin = org.my_role === "admin";
  const pending = members.filter((m) => m.status === "pending");
  const active = members.filter((m) => m.status === "active");
  const suspended = members.filter((m) => m.status === "suspended");

  async function update(member: OrgMember, changes: { org_role?: "admin" | "teacher"; status?: "active" | "suspended" }) {
    if (!org) return;
    await api.updateOrgMember(org.id, member.id, changes);
    await load();
  }

  async function remove(member: OrgMember, message: string) {
    if (!org) return;
    if (!(await confirm({ message, danger: true }))) return;
    await api.removeOrgMember(org.id, member.id);
    setMembers((list) => (list ?? []).filter((m) => m.id !== member.id));
  }

  async function addByEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!org || !addEmail.trim()) return;
    setBusy(true);
    setAddError(null);
    try {
      await api.addOrgMember(org.id, addEmail.trim());
      setAddEmail("");
      await load();
    } catch (err) {
      setAddError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const smallBtn =
    "rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("nav_org_members")}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {org.name} · {active.length} {t("org_members_count")}
      </p>

      {/* Direct add — the admin IS the approval. */}
      {isAdmin && (
        <form onSubmit={addByEmail} className="mt-5 rounded-xl border border-line bg-surface p-4">
          <label className="flex items-center gap-1.5 text-sm font-medium text-ink-secondary">
            <UserPlus size={14} /> {t("org_add_member")}
          </label>
          <div className="mt-2 flex gap-2">
            <input
              type="email"
              value={addEmail}
              onChange={(e) => setAddEmail(e.target.value)}
              placeholder={t("org_add_member_ph")}
              className="flex-1 rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
            <button
              type="submit"
              disabled={busy || !addEmail.trim()}
              className="rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {t("add_btn")}
            </button>
          </div>
          {addError && <p className="mt-2 text-sm text-danger">{addError}</p>}
          <p className="mt-2 text-xs text-ink-muted">{t("org_add_member_hint")}</p>
        </form>
      )}

      {/* Join requests — the invite link only creates these. */}
      {isAdmin && pending.length > 0 && (
        <section className="mt-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-warning">
            {t("org_pending_title")} ({pending.length})
          </h2>
          <div className="mt-2 space-y-2">
            {pending.map((m) => (
              <MemberRow key={m.id} m={m} isAdmin={isAdmin}>
                <button
                  onClick={() => update(m, { status: "active" })}
                  className="flex items-center gap-1 rounded-lg bg-success-bg px-2.5 py-1.5 text-xs font-semibold text-success hover:opacity-80"
                >
                  <Check size={13} /> {t("org_approve")}
                </button>
                <button
                  onClick={() => remove(m, t("org_reject_confirm"))}
                  className="flex items-center gap-1 rounded-lg bg-danger-bg px-2.5 py-1.5 text-xs font-semibold text-danger hover:opacity-80"
                >
                  <X size={13} /> {t("org_reject")}
                </button>
              </MemberRow>
            ))}
          </div>
        </section>
      )}

      {/* Active members */}
      {active.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={Users} title={t("org_members_empty")} description={t("org_invite_hint")} />
        </div>
      ) : (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-ink-secondary">{t("org_active_title")}</h2>
          <div className="mt-2 space-y-2">
            {active.map((m) => (
              <MemberRow key={m.id} m={m} isAdmin={isAdmin}>
                {m.org_role === "teacher" ? (
                  <button onClick={() => update(m, { org_role: "admin" })} className={smallBtn}>
                    {t("org_promote")}
                  </button>
                ) : (
                  <button onClick={() => update(m, { org_role: "teacher" })} className={smallBtn}>
                    {t("org_demote")}
                  </button>
                )}
                <button
                  onClick={() => update(m, { status: "suspended" })}
                  aria-label={t("org_suspend")}
                  title={t("org_suspend")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-warning-bg hover:text-warning"
                >
                  <PauseCircle size={14} />
                </button>
                <button
                  onClick={() => remove(m, t("org_remove_confirm"))}
                  aria-label={t("org_remove_member")}
                  title={t("org_remove_member")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-danger-bg hover:text-danger"
                >
                  <UserMinus size={14} />
                </button>
              </MemberRow>
            ))}
          </div>
        </section>
      )}

      {/* Suspended members */}
      {isAdmin && suspended.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-ink-muted">{t("org_suspended_title")} ({suspended.length})</h2>
          <div className="mt-2 space-y-2">
            {suspended.map((m) => (
              <MemberRow key={m.id} m={m} isAdmin={isAdmin}>
                <button
                  onClick={() => update(m, { status: "active" })}
                  className="flex items-center gap-1 rounded-lg bg-success-bg px-2.5 py-1.5 text-xs font-semibold text-success hover:opacity-80"
                >
                  <PlayCircle size={13} /> {t("org_reactivate")}
                </button>
                <button
                  onClick={() => remove(m, t("org_remove_confirm"))}
                  aria-label={t("org_remove_member")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-danger-bg hover:text-danger"
                >
                  <UserMinus size={14} />
                </button>
              </MemberRow>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function OrgMembersPage() {
  return <MembersPage />;
}
