"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Ban,
  ExternalLink,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { api, ApiError, type AdminUserDetail } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { publicProfileUrl } from "@/lib/links";
import { priceLabel } from "@/lib/priceLabel";
import { RequireAdmin } from "@/components/RequireAdmin";
import { useConfirm } from "@/components/ConfirmProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

/**
 * One account, in full — the page behind a row in the admin user list.
 *
 * The list answers "who is on the platform"; this answers "who is this
 * person, and what have they done here", which is what you actually need
 * open in front of you when a support thread or an abuse report names them.
 * Everything is read-only except the two actions the list already had, kept
 * here so you do not have to go back to act on what you just read.
 */

const ROLE_TONE = { teacher: "brand", staff: "info", student: "success" } as const;

/** A labelled value. Renders nothing at all when there is nothing to show. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === null || children === undefined || children === "") return null;

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-1.5">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-right text-sm text-ink">{children}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="min-w-0">
      <h2 className="font-display text-sm font-bold tracking-tight text-ink">{title}</h2>
      <div className="mt-3">{children}</div>
    </Card>
  );
}

/** Slug lists (subjects, grades) read better as chips than as a comma run. */
function Tags({ items }: { items: string[] }) {
  if (items.length === 0) return null;

  return (
    <div className="flex flex-wrap justify-end gap-1">
      {items.map((s) => (
        <span key={s} className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs text-ink-secondary">
          {s}
        </span>
      ))}
    </div>
  );
}

function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const { t, lang } = useI18n();
  const confirm = useConfirm();

  const [data, setData] = useState<AdminUserDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api.adminUser(id));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setMissing(true);
      else setError(err instanceof ApiError ? err.message : "Could not load this account.");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Plain locale formatting, like the list: Chrome renders the "medium" style
  // as "2026 M09 5" for az, which reads as a bug rather than a date.
  const date = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleDateString(lang) : null;
  const dateTime = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleString(lang) : null;

  async function toggleActive() {
    if (!data) return;
    const deactivating = data.user.deactivated_at === null;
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
      await api.adminSetUserActive(data.user.id, !deactivating);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update this account.");
    }
  }

  async function remove() {
    if (!data) return;
    if (!(await confirm({ message: t("admin_confirm_delete_user"), confirmLabel: t("delete"), danger: true }))) {
      return;
    }
    setError(null);
    try {
      await api.adminDeleteUser(data.user.id);
      router.push("/admin/users");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete user.");
    }
  }

  if (missing) {
    return (
      <FadeIn className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-sm text-ink-muted">{t("admin_user_not_found")}</p>
        <Link href="/admin/users" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline">
          {t("admin_user_back")}
        </Link>
      </FadeIn>
    );
  }

  if (!data) return <SkeletonPage />;

  const { user, counts, teacher_profile: profile, organizations, credit_transactions, purchases } = data;
  const suspended = user.deactivated_at !== null;

  const activity: [string, number][] = [
    [t("nav_exams"), counts.exams],
    [t("admin_user_quizzes"), counts.quizzes],
    [t("nav_materials"), counts.materials],
    [t("admin_user_lessons"), counts.lessons],
    [t("nav_classes"), counts.classrooms],
    [t("admin_user_roster"), counts.roster_students],
    [t("nav_jobs"), counts.job_posts],
    [t("admin_user_applications"), counts.job_applications],
  ];

  return (
    <FadeIn className="mx-auto max-w-4xl px-4 py-8">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} />
        {t("admin_user_back")}
      </Link>

      <header className="mt-4 flex flex-wrap items-center gap-3">
        <Avatar name={user.name} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{user.name}</h1>
            <Badge tone={ROLE_TONE[user.role] ?? "neutral"} size="sm">
              {t(`role_${user.role}` as "role_teacher")}
            </Badge>
            {user.is_admin && (
              <Badge tone="neutral" size="sm">
                {t("nav_admin")}
              </Badge>
            )}
            {suspended && (
              <Badge tone="danger" size="sm">
                {t("admin_deactivated")}
              </Badge>
            )}
            {profile?.is_premium && (
              <Badge tone="premium" size="sm">
                Premium
              </Badge>
            )}
          </div>
          <a href={`mailto:${user.email}`} className="text-sm text-ink-muted hover:underline">
            {user.email}
          </a>
        </div>

        <div className="flex flex-wrap gap-2">
          {profile && (
            // A plain anchor, not Button: the profile lives on the marketing
            // origin, so this must leave the app rather than client-route.
            <a
              href={publicProfileUrl(profile.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-1.5 text-sm font-semibold text-ink-secondary transition-colors hover:border-brand-300 hover:text-ink"
            >
              <ExternalLink size={14} />
              {t("admin_user_view_public")}
            </a>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={toggleActive}
            disabled={user.is_admin}
            iconLeft={suspended ? <RotateCcw size={14} /> : <Ban size={14} />}
          >
            {suspended ? t("admin_reactivate") : t("admin_deactivate")}
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={remove}
            disabled={user.is_admin}
            iconLeft={<Trash2 size={14} />}
          >
            {t("delete")}
          </Button>
        </div>
      </header>

      {error && <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Section title={t("admin_user_account")}>
          <dl className="divide-y divide-line">
            <Row label={t("email")}>
              {user.email_verified_at ? (
                <span className="text-success">{t("admin_user_verified")}</span>
              ) : (
                <span className="text-warning">{t("admin_user_unverified")}</span>
              )}
            </Row>
            <Row label={t("admin_user_signin")}>
              {[user.google_linked && "Google", user.has_password && t("admin_user_signin_password")]
                .filter(Boolean)
                .join(" · ")}
            </Row>
            <Row label={t("admin_user_joined")}>{date(user.created_at)}</Row>
            <Row label={t("admin_user_last_seen")}>
              {dateTime(user.last_seen_at) ?? (
                <span className="text-ink-muted">{t("admin_user_never_seen")}</span>
              )}
            </Row>
            <Row label={t("admin_user_ip")}>{user.last_ip}</Row>
            <Row label={t("admin_user_school")}>{user.school}</Row>
            <Row label={t("admin_user_org_field")}>{user.organization}</Row>
            <Row label={t("admin_user_balance")}>
              {user.credits} {t("credits").toLowerCase()}
            </Row>
            <Row label={t("admin_user_referral_code")}>
              {user.referral_code && <code className="text-xs">{user.referral_code}</code>}
            </Row>
            <Row label={t("admin_user_referred_by")}>
              {user.referred_by && (
                <Link href={`/admin/users/${user.referred_by.id}`} className="text-brand-600 hover:underline">
                  {user.referred_by.name}
                </Link>
              )}
            </Row>
            <Row label={t("admin_user_referrals_made")}>{user.referrals_count || null}</Row>
          </dl>
        </Section>

        <Section title={t("admin_user_activity")}>
          <dl className="grid grid-cols-2 gap-x-4">
            {activity.map(([label, n]) => (
              <div key={label} className="flex items-baseline justify-between gap-2 py-1.5">
                <dt className="truncate text-xs text-ink-muted">{label}</dt>
                <dd className={`font-display text-sm font-bold ${n > 0 ? "text-ink" : "text-ink-muted"}`}>{n}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </div>

      <div className="mt-4 grid gap-4">
        <Section title={t("admin_user_profile")}>
          {!profile ? (
            <p className="text-sm text-ink-muted">{t("admin_user_no_profile")}</p>
          ) : (
            <dl className="divide-y divide-line">
              <Row label={t("admin_user_listed")}>
                {profile.is_public ? (
                  <Badge tone="success" size="sm">
                    {t("admin_user_listed")}
                  </Badge>
                ) : (
                  <Badge tone="neutral" size="sm">
                    {t("admin_user_hidden")}
                  </Badge>
                )}
              </Row>
              <Row label={t("headline")}>{profile.headline}</Row>
              <Row label={t("city_label")}>
                {[profile.city, profile.district].filter(Boolean).join(" · ")}
              </Row>
              <Row label={t("admin_user_premium_until")}>{date(profile.premium_until)}</Row>
              <Row label={t("subjects")}>
                {profile.subjects.length > 0 ? <Tags items={profile.subjects} /> : null}
              </Row>
              <Row label={t("admin_user_grades")}>
                {profile.grades.length > 0 ? <Tags items={profile.grades} /> : null}
              </Row>
              <Row label={t("admin_user_languages")}>
                {profile.languages.length > 0 ? <Tags items={profile.languages} /> : null}
              </Row>
              <Row label={t("admin_user_cv")}>{profile.has_cv ? profile.cv_original_name || "✓" : null}</Row>
              <Row label={t("admin_user_rates")}>
                {profile.rates.length > 0 ? (
                  <div className="space-y-0.5">
                    {profile.rates.map((rate) => {
                      const { main, hint } = priceLabel(rate, t);

                      return (
                        <div key={rate.mode} className="text-sm">
                          <span className="text-xs text-ink-muted">{rate.mode}</span>{" "}
                          <span className="font-medium">{main}</span>
                          {hint && <span className="ml-1 text-[11px] text-ink-muted">{hint}</span>}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </Row>
              <Row label={t("admin_user_contacts")}>
                {Object.keys(profile.contacts).length > 0 ? (
                  <div className="space-y-0.5">
                    {Object.entries(profile.contacts).map(([channel, value]) => (
                      <div key={channel} className="text-sm">
                        <span className="text-xs text-ink-muted">{channel}</span>{" "}
                        <span className="select-all">{value}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </Row>
            </dl>
          )}
        </Section>

        <Section title={t("admin_user_orgs")}>
          {organizations.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("admin_user_no_orgs")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {organizations.map((org) => (
                <li key={org.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-sm font-medium text-ink">{org.name}</span>
                  <span className="flex items-center gap-2 text-xs text-ink-muted">
                    <Badge tone={org.status === "active" ? "success" : "warning"} size="sm">
                      {org.status}
                    </Badge>
                    {org.org_role}
                    {date(org.joined_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <div className="grid gap-4 sm:grid-cols-2">
          <Section title={t("admin_user_credit_history")}>
            {credit_transactions.length === 0 ? (
              <p className="text-sm text-ink-muted">{t("admin_user_no_credits")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {credit_transactions.map((tx) => (
                  <li key={tx.id} className="flex items-baseline justify-between gap-3 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-xs text-ink-muted">
                      {tx.description || tx.type}
                      <span className="ml-1.5">{date(tx.created_at)}</span>
                    </span>
                    <span
                      className={`shrink-0 font-display text-sm font-bold ${
                        tx.amount >= 0 ? "text-success" : "text-danger"
                      }`}
                    >
                      {tx.amount >= 0 ? "+" : ""}
                      {tx.amount}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title={t("admin_user_purchases")}>
            {purchases.recent.length === 0 ? (
              <p className="text-sm text-ink-muted">{t("admin_user_no_purchases")}</p>
            ) : (
              <>
                <p className="text-sm text-ink-muted">
                  {t("admin_user_total_paid")}:{" "}
                  <span className="font-display font-bold text-ink">{purchases.total_azn} AZN</span>
                </p>
                <ul className="mt-2 divide-y divide-line">
                  {purchases.recent.map((p) => (
                    <li key={p.id} className="flex items-baseline justify-between gap-3 py-1.5">
                      <span className="min-w-0 flex-1 truncate text-xs text-ink-muted">
                        {p.description || p.kind}
                        <span className="ml-1.5">{date(p.created_at)}</span>
                      </span>
                      <span className="shrink-0 font-display text-sm font-bold text-ink">{p.amount_azn} AZN</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Section>
        </div>
      </div>
    </FadeIn>
  );
}

export default function AdminUserPage() {
  return (
    <RequireAdmin>
      <AdminUserDetailPage />
    </RequireAdmin>
  );
}
