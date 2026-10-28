"use client";

import { OptionSelect } from "@/components/teachers/OptionSelect";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Ban,
  ExternalLink,
  LogIn,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  api,
  ApiError,
  type AdminTeacherProfileUpdate,
  avatarSrc,
  type AdminUserContent,
  type AdminUserDetail,
  type AdminUserUpdate,
  type Role,
  type TaxonomyOption,
  type TeacherContactField,
} from "@/lib/api";
import { startImpersonation } from "@/lib/impersonation";
import { UserContent } from "@/components/admin/UserContent";
import { useAuth } from "@/lib/auth";
import { bakuDay, fmtBakuDate, fmtBakuDateTime } from "@/lib/date";
import { useI18n } from "@/lib/i18n";
import { publicProfileUrl } from "@/lib/links";
import { priceLabel } from "@/lib/priceLabel";
import { RequireAdmin } from "@/components/RequireAdmin";
import { useConfirm } from "@/components/ConfirmProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Switch } from "@/components/ui/Switch";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

/**
 * One account, in full — the page behind a row in the admin user list.
 *
 * The list answers "who is on the platform"; this answers "who is this
 * person, and what have they done here", which is what you actually need
 * open in front of you when a support thread or an abuse report names them.
 * The account card switches into a form for correcting the account itself;
 * deactivate and delete sit in the header, kept here so you do not have to
 * go back to act on what you just read.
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

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="min-w-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold tracking-tight text-ink">{title}</h2>
        {action}
      </div>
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

type AccountDraft = {
  name: string;
  email: string;
  email_verified: boolean;
  role: Role;
  is_admin: boolean;
  credits: string;
  school: string;
  organization: string;
  referral_code: string;
  password: string;
};

function draftFrom(user: AdminUserDetail["user"]): AccountDraft {
  return {
    name: user.name,
    email: user.email,
    email_verified: user.email_verified_at !== null,
    role: user.role,
    is_admin: user.is_admin,
    credits: String(user.credits),
    school: user.school ?? "",
    organization: user.organization ?? "",
    referral_code: user.referral_code ?? "",
    password: "",
  };
}

/**
 * The account's own fields as a form. Only what differs from the loaded
 * values is sent, so saving one field cannot clobber another that changed
 * elsewhere in the meantime.
 */
function AccountEditor({
  user,
  isSelf,
  onSaved,
  onCancel,
}: {
  user: AdminUserDetail["user"];
  isSelf: boolean;
  onSaved: (data: AdminUserDetail) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const initial = draftFrom(user);
  const [draft, setDraft] = useState<AccountDraft>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const set = <K extends keyof AccountDraft>(key: K, value: AccountDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  // Changing the address unconfirms it unless the admin says otherwise.
  const setEmail = (email: string) =>
    setDraft((d) => ({
      ...d,
      email,
      email_verified: email.trim() === initial.email ? initial.email_verified : false,
    }));

  function changes(): AdminUserUpdate {
    const out: AdminUserUpdate = {};
    if (draft.name.trim() !== initial.name) out.name = draft.name.trim();
    if (draft.email.trim() !== initial.email) out.email = draft.email.trim();
    if (draft.email_verified !== initial.email_verified || out.email) out.email_verified = draft.email_verified;
    if (draft.role !== initial.role) out.role = draft.role;
    if (draft.is_admin !== initial.is_admin) out.is_admin = draft.is_admin;
    if (draft.credits !== initial.credits) out.credits = Number(draft.credits);
    if (draft.school.trim() !== initial.school) out.school = draft.school.trim() || null;
    if (draft.organization.trim() !== initial.organization) out.organization = draft.organization.trim() || null;
    if (draft.referral_code.trim() !== initial.referral_code) out.referral_code = draft.referral_code.trim() || null;
    if (draft.password) out.password = draft.password;
    return out;
  }

  const pending = changes();
  const dirty = Object.keys(pending).length > 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty) return onCancel();
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      onSaved(await api.adminUpdateUser(user.id, pending));
    } catch (err) {
      if (err instanceof ApiError && err.errors) setFieldErrors(err.errors);
      else setError(err instanceof ApiError ? err.message : "Could not save this account.");
    } finally {
      setSaving(false);
    }
  }

  const fieldError = (key: string) => fieldErrors[key]?.join(" ") ?? null;

  return (
    <form onSubmit={save} className="space-y-3">
      <Field label={t("full_name")} htmlFor="acc-name" error={fieldError("name")}>
        <Input id="acc-name" required value={draft.name} onChange={(e) => set("name", e.target.value)} />
      </Field>
      <Field
        label={t("email")}
        htmlFor="acc-email"
        error={fieldError("email")}
        hint={draft.email.trim() !== initial.email ? t("admin_user_email_change_hint") : undefined}
      >
        <Input id="acc-email" type="email" required value={draft.email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Switch
        checked={draft.email_verified}
        onChange={(v) => set("email_verified", v)}
        label={t("admin_user_verified")}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("admin_user_role")} htmlFor="acc-role" error={fieldError("role")}>
          <Select id="acc-role" value={draft.role} onChange={(e) => set("role", e.target.value as Role)}>
            {(["teacher", "staff", "student"] as const).map((r) => (
              <option key={r} value={r}>
                {t(`role_${r}` as "role_teacher")}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("admin_user_credits")} htmlFor="acc-credits" error={fieldError("credits")}>
          <Input
            id="acc-credits"
            type="number"
            min={0}
            step={1}
            required
            value={draft.credits}
            onChange={(e) => set("credits", e.target.value)}
          />
        </Field>
      </div>
      <Switch
        checked={draft.is_admin}
        onChange={(v) => set("is_admin", v)}
        disabled={isSelf}
        label={t("admin_user_is_admin")}
      />
      <Field label={t("admin_user_school")} htmlFor="acc-school" error={fieldError("school")}>
        <Input id="acc-school" value={draft.school} onChange={(e) => set("school", e.target.value)} />
      </Field>
      <Field label={t("admin_user_org_field")} htmlFor="acc-org" error={fieldError("organization")}>
        <Input id="acc-org" value={draft.organization} onChange={(e) => set("organization", e.target.value)} />
      </Field>
      <Field label={t("admin_user_referral_code")} htmlFor="acc-ref" error={fieldError("referral_code")}>
        <Input
          id="acc-ref"
          maxLength={12}
          value={draft.referral_code}
          onChange={(e) => set("referral_code", e.target.value.toUpperCase())}
        />
      </Field>
      <Field
        label={t("admin_user_new_password")}
        htmlFor="acc-password"
        hint={t("admin_user_new_password_hint")}
        error={fieldError("password")}
      >
        <PasswordInput
          id="acc-password"
          autoComplete="new-password"
          minLength={8}
          value={draft.password}
          onChange={(e) => set("password", e.target.value)}
        />
      </Field>

      {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
          {t("cancel")}
        </Button>
        <Button type="submit" size="sm" disabled={!dirty || saving}>
          {t("save_changes")}
        </Button>
      </div>
    </form>
  );
}

const CONTACTS: { key: TeacherContactField; label: string }[] = [
  { key: "phone", label: "contact_phone" },
  { key: "whatsapp", label: "contact_whatsapp" },
  { key: "telegram", label: "contact_telegram" },
  { key: "contact_email", label: "contact_email_label" },
  { key: "instagram", label: "contact_instagram" },
  { key: "facebook", label: "contact_facebook" },
  { key: "linkedin", label: "contact_linkedin" },
];

type ProfileDraft = Record<
  "slug" | "headline" | "bio" | "city" | "district" | "premium_until" | "listing_until" | TeacherContactField,
  string
> & { is_public: boolean };

/**
 * `<input type="date">` wants Y-m-d; the API speaks UTC instants. The day is
 * the Baku day — slicing the ISO string would give the UTC day, one early for
 * anything after 20:00 UTC — and the server reads a saved day back as the end
 * of that Baku day.
 */
const dayOf = (iso: string | null) => (iso ? bakuDay(iso) : "");

function profileDraftFrom(profile: NonNullable<AdminUserDetail["teacher_profile"]>): ProfileDraft {
  return {
    slug: profile.slug,
    headline: profile.headline ?? "",
    bio: profile.bio ?? "",
    city: profile.city ?? "",
    district: profile.district ?? "",
    premium_until: dayOf(profile.premium_until),
    listing_until: dayOf(profile.listing_until),
    is_public: profile.is_public,
    ...(Object.fromEntries(CONTACTS.map(({ key }) => [key, profile.contacts[key] ?? ""])) as Record<TeacherContactField, string>),
  };
}

/**
 * The public profile's own fields. Like the account form, only what changed
 * is sent. Subjects, grades, rates and files live in the teacher's own
 * editor — reachable through "log in as".
 */
function ProfileEditor({
  userId,
  profile,
  cities,
  onSaved,
  onCancel,
}: {
  userId: number;
  profile: NonNullable<AdminUserDetail["teacher_profile"]>;
  cities: TaxonomyOption[];
  onSaved: (data: AdminUserDetail) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const initial = profileDraftFrom(profile);
  const [draft, setDraft] = useState<ProfileDraft>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const pending: AdminTeacherProfileUpdate = {};
  for (const key of Object.keys(draft) as (keyof ProfileDraft)[]) {
    if (draft[key] === initial[key]) continue;
    const value = draft[key];
    (pending as Record<string, unknown>)[key] = typeof value === "string" ? value.trim() || null : value;
  }
  const dirty = Object.keys(pending).length > 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty) return onCancel();
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      onSaved(await api.adminUpdateTeacherProfile(userId, pending));
    } catch (err) {
      if (err instanceof ApiError && err.errors) setFieldErrors(err.errors);
      else setError(err instanceof ApiError ? err.message : "Could not save this profile.");
    } finally {
      setSaving(false);
    }
  }

  const fieldError = (key: string) => fieldErrors[key]?.join(" ") ?? null;
  // Publish-guard messages can name fields this form doesn't have.
  const otherErrors = Object.entries(fieldErrors)
    .filter(([key]) => !(key in draft))
    .flatMap(([, messages]) => messages);

  return (
    <form onSubmit={save} className="space-y-3">
      <Switch checked={draft.is_public} onChange={(v) => set("is_public", v)} label={t("admin_user_public_switch")} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("admin_user_slug")} htmlFor="pf-slug" error={fieldError("slug")}>
          <Input id="pf-slug" required value={draft.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} />
        </Field>
        <Field label={t("headline")} htmlFor="pf-headline" error={fieldError("headline")}>
          <Input id="pf-headline" value={draft.headline} onChange={(e) => set("headline", e.target.value)} />
        </Field>
      </div>
      <Field label={t("bio")} htmlFor="pf-bio" error={fieldError("bio")}>
        <Textarea id="pf-bio" rows={4} value={draft.bio} onChange={(e) => set("bio", e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("city_label")} htmlFor="pf-city" error={fieldError("city")}>
          <OptionSelect
            options={cities}
            value={draft.city}
            onChange={(slug) => set("city", slug)}
            anyLabel="—"
            label={t("city_label")}
            searchPlaceholder={t("t_opt_search_ph")}
            emptyText={t("t_opt_no_match")}
          />
        </Field>
        <Field label={t("district_label")} htmlFor="pf-district" error={fieldError("district")}>
          <Input id="pf-district" value={draft.district} onChange={(e) => set("district", e.target.value)} />
        </Field>
        <Field label={t("admin_user_premium_until")} htmlFor="pf-premium" error={fieldError("premium_until")}>
          <Input id="pf-premium" type="date" value={draft.premium_until} onChange={(e) => set("premium_until", e.target.value)} />
        </Field>
        {/* Listing is free and never runs out; an end date only exists once it is paid. */}
        {profile.listing_until && (
          <Field label={t("admin_user_listing_until")} htmlFor="pf-listing" error={fieldError("listing_until")}>
            <Input id="pf-listing" type="date" value={draft.listing_until} onChange={(e) => set("listing_until", e.target.value)} />
          </Field>
        )}
        {CONTACTS.map(({ key, label }) => (
          <Field key={key} label={t(label as "contact_phone")} htmlFor={`pf-${key}`} error={fieldError(key)}>
            <Input id={`pf-${key}`} value={draft[key]} onChange={(e) => set(key, e.target.value)} />
          </Field>
        ))}
      </div>
      <p className="text-xs text-ink-muted">{t("admin_user_profile_more")}</p>

      {(error || otherErrors.length > 0) && (
        <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error ?? otherErrors.join(" ")}</div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
          {t("cancel")}
        </Button>
        <Button type="submit" size="sm" disabled={!dirty || saving}>
          {t("save_changes")}
        </Button>
      </div>
    </form>
  );
}

function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const { t, lang } = useI18n();
  const confirm = useConfirm();
  const { user: me } = useAuth();

  const [data, setData] = useState<AdminUserDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [content, setContent] = useState<AdminUserContent | null>(null);
  const [cities, setCities] = useState<TaxonomyOption[]>([]);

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

  useEffect(() => {
    let alive = true;
    api.adminUserContent(id).then((c) => alive && setContent(c)).catch(() => undefined);
    api.taxonomy().then((tx) => alive && setCities(tx.cities)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [id]);

  async function setExcluded(exclude: boolean) {
    setError(null);
    try {
      setData(await api.adminUpdateUser(id, { exclude_from_stats: exclude }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update this account.");
    }
  }

  /** Open the real app as this user, on `path`. */
  async function openAs(path = "/dashboard") {
    setError(null);
    try {
      await startImpersonation(id, path);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not log in as this user.");
    }
  }

  // Plain locale formatting, like the list: Chrome renders the "medium" style
  // as "2026 M09 5" for az, which reads as a bug rather than a date. Baku
  // time, whatever zone the admin's device is in.
  const date = (iso: string | null | undefined) => (iso ? fmtBakuDate(iso, lang) : null);
  const dateTime = (iso: string | null | undefined) => (iso ? fmtBakuDateTime(iso, lang) : null);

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

  const n = (key: Parameters<typeof t>[0], value: number) => t(key).replace("{n}", String(value));
  // label, the number, what's inside it, where its list is. Exams count as
  // exams (variant groups); the variants, questions, refines and failures
  // they're made of follow.
  const activity: [string, number, string, string][] = [
    [
      t("nav_exams"),
      counts.exams,
      [
        n("admin_n_variants", counts.exam_variants),
        n("admin_n_questions", counts.questions),
        counts.refined ? n("admin_n_refined", counts.refined) : "",
        counts.failed ? n("admin_n_failed", counts.failed) : "",
      ]
        .filter(Boolean)
        .join(" · "),
      "exams",
    ],
    [t("admin_stat_shared_tests"), counts.shared_tests, n("admin_n_submissions", counts.submissions), "quizzes"],
    [t("nav_homework"), counts.homework_sets, counts.homework ? n("admin_n_assigned", counts.homework) : "", "quizzes"],
    [t("nav_materials"), counts.materials, "", "materials"],
    [t("nav_classes"), counts.classrooms, n("admin_n_students", counts.roster_students), "classes"],
    [t("admin_stat_lessons"), counts.lessons, "", "lessons"],
    [t("nav_jobs"), counts.job_posts, counts.job_applications ? n("admin_n_applications", counts.job_applications) : "", "jobs"],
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
        <Avatar name={user.name} src={avatarSrc(user.avatar_slug)} size="lg" />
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
            {user.exclude_from_stats && (
              <Badge tone="neutral" size="sm">
                {t("admin_not_counted")}
              </Badge>
            )}
            {user.deletion_at && (
              <Badge tone="danger" size="sm">
                {t("admin_deleting").replace("{date}", fmtBakuDate(user.deletion_at, lang))}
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
          {!user.is_admin && !suspended && (
            <Button variant="secondary" size="sm" onClick={() => openAs()} iconLeft={<LogIn size={14} />}>
              {t("admin_user_login_as")}
            </Button>
          )}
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

      {/* One tap, saved at once: own, test and friends' accounts are left
          out of the admin numbers. */}
      <div className="mt-4 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3">
        <Switch
          checked={!!user.exclude_from_stats}
          onChange={(v) => void setExcluded(v)}
          label={t("admin_user_exclude_stats")}
        />
      </div>

      {error && <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Section
          title={t("admin_user_account")}
          action={
            !editing && (
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)} iconLeft={<Pencil size={13} />}>
                {t("edit")}
              </Button>
            )
          }
        >
          {editing ? (
            <AccountEditor
              user={user}
              isSelf={me?.id === user.id}
              onSaved={(next) => {
                setData(next);
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
            />
          ) : (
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
            <Row label={t("admin_user_user_agent")}>
              {user.last_user_agent && (
                <span className="block max-w-[16rem] truncate text-xs" title={user.last_user_agent}>
                  {user.last_user_agent}
                </span>
              )}
            </Row>
            <Row label={t("admin_user_updated")}>{dateTime(user.updated_at)}</Row>
            <Row label={t("admin_user_school")}>{user.school}</Row>
            <Row label={t("admin_user_org_field")}>{user.organization}</Row>
            <Row label={t("admin_user_founding")}>
              {user.founding_member_no
                ? [`#${user.founding_member_no}`, date(user.founding_member_at)].filter(Boolean).join(" · ")
                : null}
            </Row>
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
          )}
        </Section>

        <Section title={t("admin_user_activity")}>
          <div className="divide-y divide-line">
            {activity.map(([label, value, detail, anchor]) => (
              <a
                key={label}
                href={`#${anchor}`}
                className="flex items-baseline gap-3 rounded px-1 py-1.5 hover:bg-surface-subtle"
              >
                <span className="w-32 shrink-0 truncate text-xs text-ink-muted">{label}</span>
                <span className={`w-8 shrink-0 font-display text-sm font-bold ${value > 0 ? "text-ink" : "text-ink-muted"}`}>
                  {value}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs text-ink-secondary" title={detail}>
                  {detail}
                </span>
              </a>
            ))}
          </div>
        </Section>
      </div>

      <div className="mt-4 grid gap-4">
        <Section
          title={t("admin_user_profile")}
          action={
            profile &&
            !editingProfile && (
              <Button variant="ghost" size="sm" onClick={() => setEditingProfile(true)} iconLeft={<Pencil size={13} />}>
                {t("edit")}
              </Button>
            )
          }
        >
          {!profile ? (
            <p className="text-sm text-ink-muted">{t("admin_user_no_profile")}</p>
          ) : editingProfile ? (
            <ProfileEditor
              userId={user.id}
              profile={profile}
              cities={cities}
              onSaved={(next) => {
                setData(next);
                setEditingProfile(false);
              }}
              onCancel={() => setEditingProfile(false)}
            />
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
              <Row label={t("admin_user_slug")}>
                <code className="text-xs">{profile.slug}</code>
              </Row>
              <Row label={t("headline")}>{profile.headline}</Row>
              <Row label={t("bio")}>
                {profile.bio && <span className="block whitespace-pre-line text-left text-sm">{profile.bio}</span>}
              </Row>
              <Row label={t("city_label")}>
                {[profile.city, profile.district].filter(Boolean).join(" · ")}
              </Row>
              <Row label={t("admin_user_premium_until")}>{date(profile.premium_until)}</Row>
              {profile.listing_until && <Row label={t("admin_user_listing_until")}>{date(profile.listing_until)}</Row>}
              <Row label={t("subjects")}>
                {profile.subjects.length > 0 ? <Tags items={profile.subjects} /> : null}
              </Row>
              <Row label={t("admin_user_grades")}>
                {profile.grades.length > 0 ? <Tags items={profile.grades} /> : null}
              </Row>
              <Row label={t("admin_user_languages")}>
                {profile.languages.length > 0 ? <Tags items={profile.languages} /> : null}
              </Row>
              <Row label={t("admin_user_dayparts")}>
                {profile.dayparts.length > 0 ? <Tags items={profile.dayparts} /> : null}
              </Row>
              <Row label={t("programs_taught")}>
                {profile.programs.length > 0 ? <Tags items={profile.programs} /> : null}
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

        <UserContent content={content} onOpen={(path) => openAs(path)} canOpen={!user.is_admin && !suspended} />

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
