"use client";

import { inOptionOrder } from "@/lib/optionOrder";
import { OptionSelect } from "@/components/teachers/OptionSelect";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Award, Briefcase, Check, Circle, ExternalLink, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import {
  api,
  ApiError,
  publicTeacherFileUrl,
  type Certificate,
  type FoundingSpots,
  type Taxonomy,
  type TeacherProfile,
  type WorkExperience,
} from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { RateModeCard, draftFromRate, draftToPayload, type RateDraft } from "@/components/profile/RateEditor";
import { MultiSelect } from "@/components/MultiSelect";
import { TagPicker } from "@/components/profile/TagPicker";
import { ContactField } from "@/components/profile/ContactField";
import { AvatarCropper } from "@/components/profile/AvatarCropper";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { isPartial } from "@/lib/phone";
import { useConfirm } from "@/components/ConfirmProvider";
import { GoPremiumCard } from "@/components/premium/GoPremiumCard";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FileInput } from "@/components/ui/FileInput";
import { DatePicker } from "@/components/ui/DatePicker";
import { publicProfileUrl } from "@/lib/links";
import { addPendingSubject } from "@/lib/subjects";

const field = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-brand-500";

const label = "block text-sm font-medium text-slate-700";
const card = "space-y-4 rounded-xl border border-slate-200 bg-white p-5";

/**
 * Marks a subject the teacher typed that the server has not minted a slug for
 * yet. Chosen so it cannot collide with a real slug, which is [a-z0-9-].
 */
const PENDING = "new:";

/**
 * Contact channels, split so the form leads with the three that matter here and
 * tucks the rest behind a disclosure. Only the phone is required to publish.
 */
/** `tel` fields get the grouping input and a flag; the rest are plain text. */
const PRIMARY_CONTACTS: { field: string; labelKey: MessageKey; tel?: boolean }[] = [
  { field: "phone", labelKey: "contact_phone", tel: true },
  { field: "whatsapp", labelKey: "contact_whatsapp", tel: true },
  { field: "telegram", labelKey: "contact_telegram" },
];

const EXTRA_CONTACTS: { field: string; labelKey: MessageKey }[] = [
  { field: "contact_email", labelKey: "contact_email_label" },
  { field: "instagram", labelKey: "contact_instagram" },
  { field: "facebook", labelKey: "contact_facebook" },
  { field: "linkedin", labelKey: "contact_linkedin" },
];

function errText(err: unknown): string {
  if (err instanceof ApiError && err.errors) return Object.values(err.errors).flat().join(" ");
  return err instanceof ApiError ? err.message : "Something went wrong.";
}

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/** The basics form's values, as the page holds them. */
type BasicsForm = {
  headline: string;
  bio: string;
  city: string;
  district: string;
  subjects: string[];
  newSubjects: string[];
  grades: string[];
  languages: string[];
  dayparts: string[];
  programs: string[];
  rates: Record<string, RateDraft>;
  contacts: Record<string, string>;
};

/** The form as a freshly loaded (or just saved) profile fills it. */
function formFromProfile(p: TeacherProfile): BasicsForm {
  return {
    headline: p.headline ?? "",
    bio: p.bio ?? "",
    city: p.city ?? "",
    district: p.district ?? "",
    subjects: p.subjects ?? [],
    // Whatever was pending has been created server-side and now has a slug.
    newSubjects: [],
    grades: p.grades ?? [],
    languages: p.languages ?? [],
    dayparts: p.dayparts ?? [],
    programs: p.programs ?? [],
    rates: Object.fromEntries((p.rates ?? []).map((r) => [r.mode, draftFromRate(r)])),
    contacts: Object.fromEntries(Object.entries(p.contacts ?? {}).map(([k, v]) => [k, v ?? ""])),
  };
}

/** Everything the basics form holds, as the API takes it. */
function payloadOf(f: BasicsForm) {
  return {
    headline: f.headline || null,
    bio: f.bio || null,
    city: f.city || null,
    district: f.district || null,
    subjects: f.subjects,
    new_subjects: f.newSubjects,
    grades: f.grades,
    languages: f.languages,
    dayparts: f.dayparts,
    programs: f.programs,
    // Only modes with a usable number are sent; the rest are withdrawn.
    rates: Object.entries(f.rates)
      .map(([mode, draft]) => draftToPayload(mode, draft))
      .filter((r): r is NonNullable<typeof r> => r !== null),
    ...Object.fromEntries(
      Object.entries(f.contacts).map(([field, value]) => [field, value.trim() || null]),
    ),
  };
}

/** Compares what a save would send, so the save bar shows only for real edits. */
function fingerprint(f: BasicsForm): string {
  const payload = payloadOf(f);
  const sorted = Object.fromEntries(
    Object.entries(payload).map(([k, v]) => [k, Array.isArray(v) && typeof v[0] === "string" ? [...v].sort() : v]),
  );
  return JSON.stringify(Object.keys(sorted).sort().map((k) => [k, sorted[k as keyof typeof sorted]]));
}

function PublicProfileEditor() {
  const { t } = useI18n();
  const confirm = useConfirm();

  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Basics form state. The name lives on the account (shared with Settings);
  // it is edited here too because this is where teachers look for it.
  const { user, updateProfile } = useAuth();
  // null = untouched, so the field shows the account's current name.
  const [nameDraft, setName] = useState<string | null>(null);
  const name = nameDraft ?? user?.name ?? "";
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Marketplace fields. Subjects and grades are taxonomy slugs now, not free
  // text, so the directory can filter on them exactly.
  const [taxonomy, setTaxonomy] = useState<Taxonomy | null>(null);
  const [spots, setSpots] = useState<FoundingSpots | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  /**
   * Subjects typed by the teacher that do not exist yet. They have no slug
   * until the server mints one, so they travel through the picker under a
   * prefix and are split back out when saving.
   */
  const [newSubjects, setNewSubjects] = useState<string[]>([]);
  const [grades, setGrades] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [dayparts, setDayparts] = useState<string[]>([]);
  const [programs, setPrograms] = useState<string[]>([]);
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  /** mode -> price as typed. A missing key means the mode isn't offered. */
  const [rates, setRates] = useState<Record<string, RateDraft>>({});
  const [contacts, setContacts] = useState<Record<string, string>>({});
  const [moreContacts, setMoreContacts] = useState(false);

  // Cache-buster so a replaced avatar refreshes immediately.
  const [avatarVersion, setAvatarVersion] = useState(0);
  const avatarInput = useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const cvInput = useRef<HTMLInputElement>(null);

  const [certModal, setCertModal] = useState(false);
  const [expModal, setExpModal] = useState<{ open: boolean; editing: WorkExperience | null }>({
    open: false,
    editing: null,
  });

  /** The last loaded or saved form; the save bar shows while the form differs. */
  const [baseline, setBaseline] = useState<string | null>(null);

  const applyProfile = useCallback((p: TeacherProfile) => {
    const f = formFromProfile(p);
    setProfile(p);
    setHeadline(f.headline);
    setBio(f.bio);
    setSubjects(f.subjects);
    setNewSubjects(f.newSubjects);
    setGrades(f.grades);
    setLanguages(f.languages);
    setDayparts(f.dayparts);
    setPrograms(f.programs);
    setCity(f.city);
    setDistrict(f.district);
    setRates(f.rates);
    setContacts(f.contacts);
    setBaseline(fingerprint(f));
  }, []);

  useEffect(() => {
    api.teacherProfile().then(applyProfile).catch((err) => setError(errText(err)));
    api.taxonomy().then(setTaxonomy).catch(() => setTaxonomy(null));
    api.foundingSpots().then(setSpots).catch(() => {});
  }, [applyProfile]);

  function flashSaved() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const form: BasicsForm = {
    headline, bio, city, district, subjects, newSubjects, grades, languages, dayparts, programs, rates, contacts,
  };
  const nameChanged = nameDraft !== null && nameDraft.trim() !== "" && nameDraft.trim() !== user?.name;
  const dirty = nameChanged || (baseline !== null && fingerprint(form) !== baseline);

  function basicsPayload() {
    return payloadOf(form);
  }

  /**
   * Saves the form, with whatever else `extra` changes. A half-typed number
   * reads as a plausible string to the API, so it is stopped here or it is
   * simply stored. True when the save went through.
   */
  async function submitBasics(extra: { is_public?: boolean } = {}): Promise<boolean> {
    if (PRIMARY_CONTACTS.some((c) => c.tel && isPartial(contacts[c.field] ?? ""))) {
      setError(t("phone_incomplete"));

      return false;
    }

    // Name first: it can move the profile link, and the profile fetched
    // below then carries the new one. School is passed back unchanged
    // because the account endpoint clears whatever is left out.
    const trimmedName = name.trim();
    if (user && trimmedName && trimmedName !== user.name) {
      await updateProfile({ name: trimmedName, school: user.school ?? null });
      setName(null);
    }

    const created = newSubjects.length > 0;
    applyProfile(await api.updateTeacherProfile({ ...basicsPayload(), ...extra }));

    // A subject the teacher just invented is not in the vocabulary this page
    // loaded with, so its chip would fall back to showing the raw slug —
    // "3d-modellesdirme" instead of "3D modelləşdirmə". Refetching is what
    // gives the new entries their labels.
    if (created) {
      await api.taxonomy({ fresh: true }).then(setTaxonomy).catch(() => {});
    }

    return true;
  }

  async function saveBasics(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (await submitBasics()) flashSaved();
    } catch (err) {
      setError(errText(err));
    } finally {
      setSaving(false);
    }
  }

  /**
   * Publishing saves the form with it: teachers fill it in and reach for the
   * button at the top, and publishing only what was stored before rejected
   * subjects that were right there on screen. The server saves first and
   * judges the result, so a failed publish still keeps what was typed.
   * Hiding sends nothing else — it shouldn't quietly save half-done edits.
   */
  async function togglePublish() {
    if (!profile) return;
    setError(null);
    setPublishing(true);
    try {
      if (profile.is_public) {
        applyProfile(await api.updateTeacherProfile({ is_public: false }));
      } else {
        await submitBasics({ is_public: true });
      }
    } catch (err) {
      setError(errText(err));
    } finally {
      setPublishing(false);
    }
  }

  async function uploadFile(kind: "avatar" | "cv", file: File) {
    setError(null);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const updated = kind === "avatar" ? await api.uploadAvatar(formData) : await api.uploadCv(formData);
      applyProfile(updated);
      if (kind === "avatar") setAvatarVersion((v) => v + 1);
    } catch (err) {
      setError(errText(err));
    }
  }

  async function removeFile(kind: "avatar" | "cv") {
    if (!(await confirm({ message: t("confirm_delete"), danger: true }))) return;
    try {
      applyProfile(kind === "avatar" ? await api.deleteAvatar() : await api.deleteCv());
      if (kind === "avatar") setAvatarVersion((v) => v + 1);
    } catch (err) {
      setError(errText(err));
    }
  }

  async function removeCertificate(cert: Certificate) {
    if (!(await confirm({ message: t("confirm_delete"), danger: true }))) return;
    await api.deleteCertificate(cert.id);
    applyProfile(await api.teacherProfile());
  }

  async function removeExperience(exp: WorkExperience) {
    if (!(await confirm({ message: t("confirm_delete"), danger: true }))) return;
    await api.deleteExperience(exp.id);
    applyProfile(await api.teacherProfile());
  }

  if (!profile) {
    return <SkeletonRows />;
  }

  // What publishing needs, read live from the form — the server's publish
  // guard (TeacherProfile::publishErrors), so nobody presses "Profili aç" to
  // find out. The city only counts once an in-person way of teaching is on.
  const offered = Object.entries(rates)
    .map(([mode, draft]) => draftToPayload(mode, draft))
    .filter((r): r is NonNullable<typeof r> => r !== null);
  const inPerson = offered.some((r) => (taxonomy?.in_person_modes ?? []).includes(r.mode));
  const checklist: { key: MessageKey; done: boolean }[] = [
    // Left empty, the headline is made from the subjects on publish.
    { key: "publish_need_about", done: !!(headline.trim() || bio.trim()) || subjects.length + newSubjects.length > 0 },
    { key: "publish_need_subject", done: subjects.length + newSubjects.length > 0 },
    { key: "publish_need_grade", done: grades.length > 0 },
    { key: "publish_need_rate", done: offered.length > 0 },
    ...(inPerson ? [{ key: "publish_need_city" as MessageKey, done: !!city }] : []),
    // Phone or WhatsApp: either number will do.
    {
      key: "publish_need_phone",
      done: ["phone", "whatsapp"].some((f) => !!(contacts[f] ?? "").trim() && !isPartial(contacts[f] ?? "")),
    },
  ];
  // The founding spot is only held by a published profile; said until 25/25.
  const spotOpen = !profile.is_public && !profile.founding_member_no && !!spots && spots.left > 0;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t("public_profile_title")}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("public_profile_sub")}</p>
        </div>
        {/* Only once the profile is actually public: the page does not exist
            for visitors while it is private, so offering the link invites a
            teacher to click through to nothing. */}
        {profile.is_public && (
          <Link
            href={publicProfileUrl(profile.slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-sm text-brand-600 hover:underline"
          >
            {t("view_public_page")} <ExternalLink size={13} />
          </Link>
        )}
      </div>

      {/* Publish toggle */}
      <div
        className={`mt-5 flex items-center justify-between gap-3 rounded-xl border p-4 ${
          profile.is_public ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"
        }`}
      >
        <div className="text-sm">
          <div className={`font-semibold ${profile.is_public ? "text-emerald-800" : "text-amber-800"}`}>
            {profile.is_public ? t("profile_public_on") : t("profile_public_off")}
          </div>
          <div className={profile.is_public ? "text-emerald-700" : "text-amber-700"}>
            {profile.is_public ? t("profile_public_on_hint") : t("profile_public_off_hint")}
          </div>
          {spotOpen && (
            <p className="mt-2 font-medium text-amber-900">
              🎖 {t("founding_hold_spot").replace("{left}", String(spots?.left ?? 0))}
            </p>
          )}
          {!profile.is_public && (
            <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {checklist.map((item) => (
                <li key={item.key} className={`flex items-center gap-1.5 ${item.done ? "text-emerald-700" : "text-amber-800"}`}>
                  {item.done ? <Check size={14} aria-hidden /> : <Circle size={12} aria-hidden />}
                  <span className={item.done ? "line-through decoration-emerald-400/60" : ""}>{t(item.key)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          onClick={togglePublish}
          disabled={publishing}
          className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
            profile.is_public ? "bg-slate-600 hover:bg-slate-700" : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          {profile.is_public ? t("unpublish") : t("publish")}
        </button>
      </div>

      {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {saved && (
        <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{t("profile_saved")}</div>
      )}

      {FEATURES.premium && (
        <div className="mt-5">
          <GoPremiumCard
            premium={{ active: profile.is_premium, until: profile.premium_until, price_azn: 5 }}
            onActivated={(state) =>
              setProfile((prev) =>
                prev ? { ...prev, is_premium: state.active, premium_until: state.until } : prev,
              )
            }
          />
        </div>
      )}

      <div className="mt-5 space-y-5">
        {/* Avatar + CV */}
        <section className={card}>
          <h2 className="text-sm font-semibold text-slate-800">{t("photo_cv_section")}</h2>
          <div className="flex items-center gap-4">
            {profile.avatar_path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`${publicTeacherFileUrl(profile.slug, "avatar")}?v=${avatarVersion}`}
                alt=""
                className="h-16 w-16 rounded-full object-cover"
              />
            ) : (
              <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-100 text-brand-600">
                <UserRound size={26} />
              </span>
            )}
            <div className="flex flex-wrap gap-2">
              <input
                ref={avatarInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  // Through the circle crop first; the same file can be picked again after a cancel.
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) setCropFile(f);
                }}
              />
              <button
                onClick={() => avatarInput.current?.click()}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
              >
                {profile.avatar_path ? t("replace_photo") : t("upload_photo")}
              </button>
              {profile.avatar_path && (
                <button
                  onClick={() => removeFile("avatar")}
                  className="rounded-lg px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                >
                  {t("delete")}
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <input
              ref={cvInput}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && uploadFile("cv", e.target.files[0])}
            />
            <span className="text-sm text-slate-600">
              {profile.cv_path ? profile.cv_original_name : t("no_cv_yet")}
            </span>
            <button
              onClick={() => cvInput.current?.click()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              {profile.cv_path ? t("replace_cv") : t("upload_cv")}
            </button>
            {profile.cv_path && (
              <button
                onClick={() => removeFile("cv")}
                className="rounded-lg px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
              >
                {t("delete")}
              </button>
            )}
          </div>
        </section>

        {/* Basics */}
        <form id="basics-form" onSubmit={saveBasics} className={card}>
          <h2 className="text-sm font-semibold text-slate-800">{t("basics_section")}</h2>
          <div>
            <label className={label}>{t("full_name")}</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={255}
              autoComplete="name"
              className={field}
            />
          </div>
          <div>
            <label className={label}>{t("headline")}</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder={t("headline_ph")}
              maxLength={255}
              className={field}
            />
          </div>
          <div>
            <label className={label}>{t("bio")}</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={5}
              placeholder={t("bio_ph")}
              className={field}
            />
          </div>
          {/* Subjects and grades: pick-lists, not free text, because the public
              directory filters on them exactly. */}
          <div>
            <label className={label}>{t("subjects")}</label>
            {/* Searchable rather than the pill wall the grades below still use:
                the subject list is the long one, and it is the one that keeps
                growing. Grades are a short ordered sequence people pick a range
                from, which pills genuinely suit. */}
            <MultiSelect
              options={[
                ...(taxonomy?.subjects ?? []),
                // Pending ones are shown as chips like any other, so the
                // teacher sees what they added before they save.
                ...newSubjects.map((label) => ({ slug: `${PENDING}${label}`, label })),
              ]}
              selected={[...subjects, ...newSubjects.map((l) => `${PENDING}${l}`)]}
              onChange={(next) => {
                setSubjects(next.filter((v) => !v.startsWith(PENDING)));
                setNewSubjects(
                  next.filter((v) => v.startsWith(PENDING)).map((v) => v.slice(PENDING.length)),
                );
              }}
              onCreate={(labelText) => setNewSubjects((prev) => addPendingSubject(prev, labelText))}
              createLabel={t("add_new_option")}
              placeholder={t("subjects_search_ph")}
              emptyText={t("picker_no_match")}
            />
          </div>

          <div>
            <label className={label}>{t("grades_taught")}</label>
            <TagPicker
              options={taxonomy?.grades ?? []}
              selected={grades}
              onToggle={(slug) =>
                setGrades((prev) =>
                  inOptionOrder(prev.includes(slug) ? prev.filter((g) => g !== slug) : [...prev, slug], taxonomy?.grades),
                )
              }
            />
          </div>

          {/* The goal a student hires for — MİQ, buraxılış, IELTS… Optional
              on purpose: ordinary school-subject tutoring has no program, and
              an empty selection must never block anything. */}
          <div>
            <label className={label}>{t("programs_taught")}</label>
            <MultiSelect
              options={taxonomy?.programs ?? []}
              groups={taxonomy?.program_groups ?? []}
              selected={programs}
              onChange={setPrograms}
              placeholder={t("programs_search_ph")}
              emptyText={t("picker_no_match")}
            />
            <p className="mt-1 text-xs text-slate-500">{t("programs_hint")}</p>
          </div>

          {/* The language the lesson is taught in, which is not the same claim
              as teaching that language as a subject. */}
          <div>
            <label className={label}>{t("languages_taught")}</label>
            <MultiSelect
              options={taxonomy?.languages ?? []}
              selected={languages}
              onChange={setLanguages}
              placeholder={t("languages_search_ph")}
              emptyText={t("picker_no_match")}
            />
          </div>

          {/* Three checkboxes rather than a timetable: a teacher will keep three
              honest, and nobody maintains a weekly grid on a directory listing. */}
          <div>
            <label className={label}>{t("availability")}</label>
            <p className="mt-0.5 text-xs text-slate-500">{t("availability_hint")}</p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {(taxonomy?.dayparts ?? []).map((option) => (
                <label
                  key={option.slug}
                  className="flex cursor-pointer items-center gap-2 text-sm text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={dayparts.includes(option.slug)}
                    onChange={() =>
                      setDayparts((prev) =>
                        prev.includes(option.slug)
                          ? prev.filter((d) => d !== option.slug)
                          : [...prev, option.slug],
                      )
                    }
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 accent-brand-600"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>{t("city_label")}</label>
              {/* Typed into, not scrolled: 74 cities and district centres. */}
              <OptionSelect
                options={taxonomy?.cities ?? []}
                value={city}
                onChange={(slug) => {
                  setCity(slug);
                  // Districts belong to one city, so a change invalidates it.
                  setDistrict("");
                }}
                anyLabel="–"
                label={t("city_label")}
                searchPlaceholder={t("t_opt_search_ph")}
                emptyText={t("t_opt_no_match")}
              />
            </div>

            {/* Only Baku has districts, so this appears only when relevant. */}
            {(taxonomy?.districts?.[city]?.length ?? 0) > 0 && (
              <div>
                <label className={label}>{t("district_label")}</label>
                <select value={district} onChange={(e) => setDistrict(e.target.value)} className={field}>
                  <option value="">–</option>
                  {(taxonomy?.districts?.[city] ?? []).map((o) => (
                    <option key={o.slug} value={o.slug}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* One rate per way of teaching, in whatever unit the teacher sells
              in. Clearing the price withdraws that mode — the card being
              ticked IS the offer. */}
          <div>
            <label className={label}>{t("modes_and_rates")}</label>
            <p className="mb-2 text-xs text-slate-400">{t("modes_and_rates_hint")}</p>
            <div className="space-y-2">
              {(taxonomy?.modes ?? []).map((mode) => (
                <RateModeCard
                  key={mode.slug}
                  mode={mode}
                  value={rates[mode.slug] ?? null}
                  onChange={(next) =>
                    setRates((prev) => {
                      const copy = { ...prev };
                      if (next) copy[mode.slug] = next;
                      else delete copy[mode.slug];
                      return copy;
                    })
                  }
                />
              ))}
            </div>
          </div>

          {/* Contact details. Never rendered on the public page until a visitor
              clicks to reveal them, so they stay out of crawled HTML. */}
          <div>
            <label className={label}>{t("contacts_section")}</label>
            <p className="mb-2 text-xs text-slate-400">{t("contacts_hint")}</p>
            <div className="space-y-2">
              {PRIMARY_CONTACTS.map((c) => {
                const shared = {
                  labelText: t(c.labelKey),
                  value: contacts[c.field] ?? "",
                  onChange: (v: string) => setContacts((prev) => ({ ...prev, [c.field]: v })),
                };

                return c.tel ? (
                  <PhoneInput key={c.field} {...shared} required={c.field === "phone"} />
                ) : (
                  <ContactField key={c.field} {...shared} />
                );
              })}

              {moreContacts ? (
                EXTRA_CONTACTS.map((c) => (
                  <ContactField
                    key={c.field}
                    labelText={t(c.labelKey)}
                    value={contacts[c.field] ?? ""}
                    onChange={(v) => setContacts((prev) => ({ ...prev, [c.field]: v }))}
                  />
                ))
              ) : (
                <button
                  type="button"
                  onClick={() => setMoreContacts(true)}
                  className="text-sm font-medium text-brand-600 hover:underline"
                >
                  {t("contacts_add_more")}
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Experience */}
        <section className={card}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Briefcase size={15} /> {t("experience_section")}
            </h2>
            <button
              onClick={() => setExpModal({ open: true, editing: null })}
              className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline"
            >
              <Plus size={14} /> {t("add")}
            </button>
          </div>
          {(profile.experiences ?? []).length === 0 ? (
            <p className="text-sm text-slate-400">{t("no_experience_yet")}</p>
          ) : (
            <ul className="space-y-3">
              {(profile.experiences ?? []).map((exp) => (
                <li key={exp.id} className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {exp.position} · {exp.workplace}
                    </div>
                    <div className="text-xs text-slate-400">
                      {exp.start_date.slice(0, 7)} — {exp.is_current ? t("present") : exp.end_date?.slice(0, 7)}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      onClick={() => setExpModal({ open: true, editing: exp })}
                      aria-label={t("edit")}
                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => removeExperience(exp)}
                      aria-label={t("delete")}
                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Certificates */}
        <section className={card}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Award size={15} /> {t("certificates_section")}
            </h2>
            <button
              onClick={() => setCertModal(true)}
              className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline"
            >
              <Plus size={14} /> {t("add")}
            </button>
          </div>
          {(profile.certificates ?? []).length === 0 ? (
            <p className="text-sm text-slate-400">{t("no_certificates_yet")}</p>
          ) : (
            <ul className="space-y-3">
              {(profile.certificates ?? []).map((cert) => (
                <li key={cert.id} className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-slate-900">{cert.title}</div>
                    <div className="text-xs text-slate-400">
                      {[cert.issuer, cert.issued_on?.slice(0, 7)].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <button
                    onClick={() => removeCertificate(cert)}
                    aria-label={t("delete")}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {cropFile && (
        <AvatarCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onDone={(cropped) => {
            setCropFile(null);
            void uploadFile("avatar", cropped);
          }}
        />
      )}
      {certModal && (
        <CertificateModal
          onClose={() => setCertModal(false)}
          onSaved={async () => {
            setCertModal(false);
            applyProfile(await api.teacherProfile());
          }}
        />
      )}
      {expModal.open && (
        <ExperienceModal
          editing={expModal.editing}
          onClose={() => setExpModal({ open: false, editing: null })}
          onSaved={async () => {
            setExpModal({ open: false, editing: null });
            applyProfile(await api.teacherProfile());
          }}
        />
      )}

      {/* Save bar: appears with the first edit, wherever the teacher is on
          the page, and parks on top of the phone tab bar. */}
      {(dirty || saving || saved) && (
        <>
          <div className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-30 -mx-4 mt-5 bg-gradient-to-t from-background via-background/95 to-background/0 px-4 pb-4 pt-3 lg:bottom-0">
            <div>
              {saved && !dirty && !saving ? (
                <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lift">
                  <Check size={16} aria-hidden /> {t("profile_saved")}
                </div>
              ) : (
                <button
                  type="submit"
                  form="basics-form"
                  disabled={saving}
                  className="w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-lift hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving ? t("saving") : t("save_changes")}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function CertificateModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [issuer, setIssuer] = useState("");
  const [issuedOn, setIssuedOn] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("title", title);
      if (issuer) formData.append("issuer", issuer);
      if (issuedOn) formData.append("issued_on", issuedOn);
      if (file) formData.append("file", file);
      await api.createCertificate(formData);
      onSaved();
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose}>
      <h2 className="text-lg font-bold text-slate-900">{t("add_certificate")}</h2>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <div>
          <label className={label}>{t("cert_title")}</label>
          <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
        </div>
        <div>
          <label className={label}>{t("cert_issuer")}</label>
          <input type="text" value={issuer} onChange={(e) => setIssuer(e.target.value)} className={field} />
        </div>
        <div>
          <label className={label}>{t("cert_date")}</label>
          <DatePicker value={issuedOn} onChange={setIssuedOn} />
        </div>
        <div>
          <label className={label}>{t("cert_file")}</label>
          <div className="mt-1">
            <FileInput
              accept="application/pdf,image/jpeg,image/png"
              label={t("choose_file")}
              files={file ? [file] : []}
              onFiles={(f) => setFile(f[0] ?? null)}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? t("saving") : t("add")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ExperienceModal({
  editing,
  onClose,
  onSaved,
}: {
  editing: WorkExperience | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [workplace, setWorkplace] = useState(editing?.workplace ?? "");
  const [position, setPosition] = useState(editing?.position ?? "");
  const [startDate, setStartDate] = useState(editing?.start_date?.slice(0, 10) ?? "");
  const [endDate, setEndDate] = useState(editing?.end_date?.slice(0, 10) ?? "");
  const [isCurrent, setIsCurrent] = useState(editing?.is_current ?? false);
  const [description, setDescription] = useState(editing?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const data = {
      workplace,
      position,
      start_date: startDate,
      end_date: isCurrent ? null : endDate || null,
      is_current: isCurrent,
      description: description || null,
    };
    try {
      if (editing) await api.updateExperience(editing.id, data);
      else await api.createExperience(data);
      onSaved();
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose}>
      <h2 className="text-lg font-bold text-slate-900">
        {editing ? t("edit_experience") : t("add_experience")}
      </h2>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <div>
          <label className={label}>{t("workplace")}</label>
          <input type="text" required value={workplace} onChange={(e) => setWorkplace(e.target.value)} className={field} />
        </div>
        <div>
          <label className={label}>{t("position")}</label>
          <input type="text" required value={position} onChange={(e) => setPosition(e.target.value)} className={field} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>{t("start_date")}</label>
            <DatePicker value={startDate} onChange={setStartDate} required />
          </div>
          <div>
            <label className={label}>{t("end_date")}</label>
            <DatePicker value={endDate} onChange={setEndDate} disabled={isCurrent} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={isCurrent} onChange={(e) => setIsCurrent(e.target.checked)} />
          {t("current_position")}
        </label>
        <div>
          <label className={label}>{t("description")}</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className={field} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? t("saving") : editing ? t("save_changes") : t("add")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function PublicProfilePage() {
  return (
    <RequireRole roles={["teacher"]}>
      <PublicProfileEditor />
    </RequireRole>
  );
}
