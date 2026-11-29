"use client";

import { inOptionOrder } from "@/lib/optionOrder";
import { OptionSelect } from "@/components/teachers/OptionSelect";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Loader2, UserRound } from "lucide-react";
import {
  api,
  ApiError,
  publicTeacherFileUrl,
  type FoundingSpots,
  type Taxonomy,
  type TeacherProfile,
} from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { RateModeCard, draftFromRate, draftToPayload, type RateDraft } from "@/components/profile/RateEditor";
import { Confetti } from "@/components/ui/Confetti";
import { MultiSelect } from "@/components/MultiSelect";
import { TagPicker } from "@/components/profile/TagPicker";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { isPartial } from "@/lib/phone";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { publicProfileUrl } from "@/lib/links";
import { AvatarCropper } from "@/components/profile/AvatarCropper";
import { useAuth } from "@/lib/auth";
import { addPendingSubject } from "@/lib/subjects";

/**
 * First-run setup for a teacher, one decision at a time.
 *
 * The profile editor asks for everything on one page, which is right for
 * someone maintaining a profile they already understand and wrong for someone
 * who has just signed up: a wall of twenty fields is where people close the tab.
 *
 * The steps are not arbitrary — they are exactly what the server's publish guard
 * requires (assertPublishable), plus teaching language and availability, which
 * are what the directory filters on. Finishing therefore always produces a
 * profile that can go live, and it publishes at the end.
 *
 * Every step saves before moving on, so leaving halfway keeps the work. There is
 * no trap: "Sonra" exits to the dashboard from anywhere, and the dashboard
 * carries a card back here until the profile is actually published.
 */

const PENDING = "new:";

/** Which step owns which field, so a server rejection lands where it can be fixed. */
const FIELD_STEP: Record<string, number> = {
  headline: 1,
  bio: 1,
  is_public: 1,
  subjects: 2,
  grades: 2,
  languages: 3,
  dayparts: 3,
  city: 4,
  district: 4,
  rates: 4,
  phone: 5,
};

/** The photo comes first: optional, one tap, and it makes the rest feel like a real profile. */
const STEPS: { titleKey: MessageKey; hintKey: MessageKey }[] = [
  { titleKey: "ob_photo_title", hintKey: "ob_photo_hint" },
  { titleKey: "ob_s1_title", hintKey: "ob_s1_hint" },
  { titleKey: "ob_s2_title", hintKey: "ob_s2_hint" },
  { titleKey: "ob_s3_title", hintKey: "ob_s3_hint" },
  { titleKey: "ob_s4_title", hintKey: "ob_s4_hint" },
  { titleKey: "ob_s5_title", hintKey: "ob_s5_hint" },
];

export default function OnboardingPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Wizard />
    </RequireRole>
  );
}

function Wizard() {
  const { t } = useI18n();
  const router = useRouter();
  const { refresh } = useAuth();

  const [taxonomy, setTaxonomy] = useState<Taxonomy | null>(null);
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [spots, setSpots] = useState<FoundingSpots | null>(null);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Form state, seeded from whatever the profile already holds so returning
  // here after a skip does not start from scratch.
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [newSubjects, setNewSubjects] = useState<string[]>([]);
  const [grades, setGrades] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [dayparts, setDayparts] = useState<string[]>([]);
  const [programs, setPrograms] = useState<string[]>([]);
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [rates, setRates] = useState<Record<string, RateDraft>>({});
  const [contacts, setContacts] = useState<Record<string, string>>({});
  /**
   * Whether WhatsApp has been edited by hand.
   *
   * Until it has, it mirrors the phone — for most teachers they are the same
   * number, and typing it twice is pure friction. The moment someone changes
   * it, mirroring stops for good: a field that keeps overwriting what you just
   * typed is worse than one that never helped.
   */
  const [whatsappEdited, setWhatsappEdited] = useState(false);

  // Photo step: the file goes through the circle crop, then uploads at once.
  const avatarInput = useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [avatarVersion, setAvatarVersion] = useState(0);

  async function uploadAvatar(file: File) {
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      setProfile(await api.uploadAvatar(fd));
      setAvatarVersion((v) => v + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setUploading(false);
    }
  }

  useEffect(() => {
    let alive = true;

    queueMicrotask(async () => {
      const [tax, prof, left] = await Promise.all([
        api.taxonomy().catch(() => null),
        api.teacherProfile().catch(() => null),
        api.foundingSpots().catch(() => null),
      ]);
      if (!alive) return;

      setSpots(left);

      // "?step=5" from the dashboard card or the reminder mail: straight to
      // what is left.
      // Links count 1–5 from "about you" (the photo step came later, and mails
      // already sent carry those numbers), so step N is index N here.
      const asked = Number(new URLSearchParams(window.location.search).get("step"));
      if (Number.isInteger(asked) && asked >= 1 && asked < STEPS.length) setStep(asked);

      setTaxonomy(tax);
      if (prof) {
        setProfile(prof);
        setHeadline(prof.headline ?? "");
        setBio(prof.bio ?? "");
        setSubjects(prof.subjects ?? []);
        setGrades(prof.grades ?? []); // the server returns them in school order
        setLanguages(prof.languages ?? []);
        setDayparts(prof.dayparts ?? []);
        setPrograms(prof.programs ?? []);
        setCity(prof.city ?? "");
        setDistrict(prof.district ?? "");
        setRates(
          Object.fromEntries((prof.rates ?? []).map((r) => [r.mode, draftFromRate(r)])),
        );
        const saved = Object.fromEntries(
          Object.entries(prof.contacts ?? {}).map(([k, v]) => [k, v ?? ""]),
        );
        setContacts(saved);
        // A WhatsApp number already on file that differs from the phone was set
        // deliberately, so mirroring must not reclaim it.
        setWhatsappEdited(!!saved.whatsapp?.trim() && saved.whatsapp !== saved.phone);
      }
    });

    return () => {
      alive = false;
    };
  }, []);

  const districts = useMemo(
    () => (city ? (taxonomy?.districts?.[city] ?? []) : []),
    [taxonomy, city],
  );

  /** Everything gathered so far. Sent in full each time — the API replaces sets. */
  function payload(publish: boolean) {
    return {
      headline: headline.trim() || null,
      bio: bio.trim() || null,
      subjects,
      new_subjects: newSubjects,
      grades,
      languages,
      dayparts,
      programs,
      city: city || null,
      district: district || null,
      rates: Object.entries(rates)
        .map(([mode, draft]) => draftToPayload(mode, draft))
        .filter((r): r is NonNullable<typeof r> => r !== null),
      ...Object.fromEntries(
        Object.entries(contacts).map(([field, value]) => [field, value.trim() || null]),
      ),
      ...(publish ? { is_public: true } : {}),
    };
  }

  async function save(publish: boolean): Promise<boolean> {
    setError(null);
    setSaving(true);
    try {
      const created = newSubjects.length > 0;
      const updated = await api.updateTeacherProfile(payload(publish));
      setProfile(updated);
      setSubjects(updated.subjects ?? []);
      // Anything typed has a slug now, so the pending list is spent.
      setNewSubjects([]);

      // Those new slugs are not in the vocabulary this page loaded with, so
      // their chips would show the raw slug until it is refetched.
      if (created) {
        await api.taxonomy({ fresh: true }).then(setTaxonomy).catch(() => {});
      }

      return true;
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        // Send them to the step that owns the first complaint, rather than
        // showing a publish error on a screen with nothing to fix on it.
        const fields = Object.keys(err.errors);
        const target = Math.min(...fields.map((f) => FIELD_STEP[f.split(".")[0]] ?? step));
        if (Number.isFinite(target) && target !== step) setStep(target);
        setError(Object.values(err.errors).flat().join(" "));
      } else {
        setError(err instanceof ApiError ? err.message : "Something went wrong.");
      }

      return false;
    } finally {
      setSaving(false);
    }
  }

  async function next() {
    // Caught here rather than only on the server: a half-typed number is not
    // something the API can recognise as wrong — it is a plausible string — so
    // this is the only place it can be stopped before being stored.
    const halfTyped = [contacts.phone, contacts.whatsapp].find((v) => isPartial(v ?? ""));
    if (halfTyped !== undefined) {
      setStep(FIELD_STEP.phone);
      setError(t("phone_incomplete"));

      return;
    }

    if (!(await save(false))) return;

    if (step < STEPS.length - 1) {
      setStep(step + 1);

      return;
    }

    if (await save(true)) {
      setDone(true);
      // Publishing may have made them a founding teacher; the dashboard reads
      // that from the signed-in user, so pick it up now.
      void refresh();
    }
  }

  if (!profile) return <SkeletonPage />;

  const isLast = step === STEPS.length - 1;

  /**
   * Work finished, not the step you are looking at.
   *
   * Filling the bar to 20% before anything has been entered claims credit for
   * nothing, and showing 100% on the last step claims it is over while a form
   * is still on screen. So the bar measures completed steps: it starts empty
   * and only reaches full when the profile is actually published.
   */
  const progress = done ? 100 : (step / STEPS.length) * 100;

  return (
    <div>
      {done && <Confetti />}

      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("ob_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("ob_sub")}</p>
      {spots && spots.left > 0 && !profile?.founding_member_no && !done && (
        <p className="mt-3 rounded-[var(--radius-control)] border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
          🎖 {t("founding_hold_spot").replace("{left}", String(spots.left))}
        </p>
      )}

      {/* The bar is deliberately outside the done/not-done branch: it is the
          same element throughout, so finishing animates it to full instead of
          swapping in a different screen that happens to have a full bar. */}
      <div className="mt-6 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] duration-700 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="shrink-0 text-xs font-medium text-ink-muted">
          {done ? t("ob_progress_done") : `${t("ob_step")} ${step + 1} ${t("ob_of")} ${STEPS.length}`}
        </span>
      </div>

      {done ? (
        <div className="mt-5 rounded-[var(--radius-card)] border border-line bg-surface p-8 text-center shadow-card">
          <span className="ob-tick mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-600">
            <Check size={28} strokeWidth={3} />
          </span>
          <h2 className="mt-4 font-display text-2xl font-bold text-ink">{t("ob_done_title")}</h2>
          <p className="mt-2 text-sm text-ink-secondary">{t("ob_done_sub")}</p>
          {profile.founding_member_no && (
            <p className="mx-auto mt-4 max-w-sm rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-ink">
              🎉 {t("founding_badge").replace("{n}", String(profile.founding_member_no))}
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <a
              href={publicProfileUrl(profile.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-line px-5 py-2.5 text-sm font-medium text-ink hover:border-brand-300"
            >
              {t("ob_view_profile")}
            </a>
            <Link
              href="/dashboard"
              className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              {t("ob_go_dashboard")}
            </Link>
          </div>
        </div>
      ) : (
      <>

      <div className="mt-5 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-card">
        <h2 className="font-display text-lg font-bold text-ink">{t(STEPS[step].titleKey)}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t(STEPS[step].hintKey)}</p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}

        <div className="mt-5 space-y-4">
          {step === 0 && (
            <div className="flex flex-col items-center gap-4 py-2">
              <span className="grid h-32 w-32 place-items-center overflow-hidden rounded-full bg-brand-100 text-brand-600">
                {profile.avatar_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`${publicTeacherFileUrl(profile.slug, "avatar")}?v=${avatarVersion}`}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserRound size={48} />
                )}
              </span>
              <input
                ref={avatarInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) setCropFile(f);
                }}
              />
              <button
                type="button"
                onClick={() => avatarInput.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle disabled:opacity-60"
              >
                {uploading && <Loader2 size={15} className="animate-spin" />}
                {profile.avatar_path ? t("replace_photo") : t("upload_photo")}
              </button>
            </div>
          )}

          {step === 1 && (
            <>
              <Field label={t("headline")} htmlFor="ob-headline">
                <input
                  id="ob-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder={t("headline_ph")}
                  className={INPUT}
                />
              </Field>
              <Field label={t("bio")} htmlFor="ob-bio">
                <textarea
                  id="ob-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={5}
                  placeholder={t("bio_ph")}
                  className={INPUT}
                />
              </Field>
            </>
          )}

          {step === 2 && (
            <>
              <Field label={t("subjects")}>
                <MultiSelect
                  options={[
                    ...(taxonomy?.subjects ?? []),
                    ...newSubjects.map((label) => ({ slug: `${PENDING}${label}`, label })),
                  ]}
                  selected={[...subjects, ...newSubjects.map((l) => `${PENDING}${l}`)]}
                  onChange={(nextSel) => {
                    setSubjects(nextSel.filter((v) => !v.startsWith(PENDING)));
                    setNewSubjects(
                      nextSel.filter((v) => v.startsWith(PENDING)).map((v) => v.slice(PENDING.length)),
                    );
                  }}
                  onCreate={(labelText) => setNewSubjects((prev) => addPendingSubject(prev, labelText))}
                  createLabel={t("add_new_option")}
                  placeholder={t("subjects_search_ph")}
                  emptyText={t("picker_no_match")}
                />
              </Field>
              <Field label={t("grades_taught")}>
                <TagPicker
                  options={taxonomy?.grades ?? []}
                  selected={grades}
                  onToggle={(slug) =>
                    setGrades((p) => inOptionOrder(p.includes(slug) ? p.filter((g) => g !== slug) : [...p, slug], taxonomy?.grades))
                  }
                />
              </Field>
              {/* Optional: the goal students hire for (MİQ, buraxılış, IELTS…).
                  Skippable without consequence — publishing never needs it. */}
              <Field label={t("programs_taught")} hint={t("programs_hint")}>
                <MultiSelect
                  options={taxonomy?.programs ?? []}
                  groups={taxonomy?.program_groups ?? []}
                  selected={programs}
                  onChange={setPrograms}
                  placeholder={t("programs_search_ph")}
                  emptyText={t("picker_no_match")}
                />
              </Field>
            </>
          )}

          {step === 3 && (
            <>
              <Field label={t("languages_taught")}>
                <MultiSelect
                  options={taxonomy?.languages ?? []}
                  selected={languages}
                  onChange={setLanguages}
                  placeholder={t("languages_search_ph")}
                  emptyText={t("picker_no_match")}
                />
              </Field>
              <Field label={t("availability")}>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                  {(taxonomy?.dayparts ?? []).map((option) => (
                    <label
                      key={option.slug}
                      className="flex cursor-pointer items-center gap-2 text-sm text-ink"
                    >
                      <input
                        type="checkbox"
                        checked={dayparts.includes(option.slug)}
                        onChange={() =>
                          setDayparts((p) =>
                            p.includes(option.slug)
                              ? p.filter((d) => d !== option.slug)
                              : [...p, option.slug],
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 accent-brand-600"
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </Field>
            </>
          )}

          {step === 4 && (
            <>
              <Field label={t("city_label")} htmlFor="ob-city">
                <OptionSelect
                  options={taxonomy?.cities ?? []}
                  value={city}
                  onChange={(slug) => {
                    setCity(slug);
                    setDistrict("");
                  }}
                  anyLabel="–"
                  label={t("city_label")}
                  searchPlaceholder={t("t_opt_search_ph")}
                  emptyText={t("t_opt_no_match")}
                />
              </Field>

              {districts.length > 0 && (
                <Field label={t("district_label")} htmlFor="ob-district">
                  <select
                    id="ob-district"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className={INPUT}
                  >
                    <option value="">–</option>
                    {districts.map((o) => (
                      <option key={o.slug} value={o.slug}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              <Field label={t("modes_and_rates")}>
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
              </Field>
            </>
          )}

          {/* Phone and WhatsApp only. Telegram and the social links belong with
              each other in the full profile editor — putting them here made the
              last step a form of five boxes when two of them are the ones that
              actually get someone contacted. */}
          {step === 5 && (
            <div className="space-y-3">
              <PhoneInput
                id="ob-phone"
                labelText={t("contact_phone")}
                value={contacts.phone ?? ""}
                onChange={(v) =>
                  setContacts((p) => ({
                    ...p,
                    phone: v,
                    ...(whatsappEdited ? {} : { whatsapp: v }),
                  }))
                }
              />
              <PhoneInput
                id="ob-whatsapp"
                labelText={t("contact_whatsapp")}
                value={contacts.whatsapp ?? ""}
                onChange={(v) => {
                  setWhatsappEdited(true);
                  setContacts((p) => ({ ...p, whatsapp: v }));
                }}
              />
              <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-ink-secondary">
                🔒 {t("ob_s5_private")}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        {step > 0 && (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-secondary hover:text-ink disabled:opacity-60"
          >
            <ArrowLeft size={15} />
            {t("ob_back")}
          </button>
        )}

        <button
          type="button"
          // Skips this step only; on the last one it leaves for the dashboard
          // (the dashboard card brings them back until the profile is open).
          onClick={() => {
            setError(null);
            if (isLast) router.push("/dashboard");
            else setStep(step + 1);
          }}
          disabled={saving || uploading}
          className="rounded-lg px-3 py-2.5 text-sm text-ink-muted hover:text-ink disabled:opacity-60"
        >
          {isLast ? t("ob_skip") : t("ob_skip_step")}
        </button>

        <button
          type="button"
          onClick={() => void next()}
          disabled={saving}
          className="ml-auto inline-flex items-center gap-2 rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {saving && <Loader2 size={15} className="animate-spin" />}
          {isLast ? t("ob_finish") : t("ob_next")}
        </button>
      </div>
      </>
      )}

      {cropFile && (
        <AvatarCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onDone={(cropped) => {
            setCropFile(null);
            void uploadAvatar(cropped);
          }}
        />
      )}
    </div>
  );
}

const INPUT =
  "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-500";

/**
 * A labelled field.
 *
 * The label deliberately does NOT wrap the control. A <label> forwards clicks to
 * its first labelable descendant, and several of these fields contain buttons —
 * the multi-select's chips each carry a remove button, the grade picker is a row
 * of them. Wrapping meant the click that selected a subject was then forwarded
 * to that subject's own ✕, so it appeared and vanished in the same gesture.
 *
 * Pass htmlFor when the field holds exactly one plain control, so it keeps a
 * real label association; composite controls get a plain caption instead.
 */
function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  /** One quiet line under the control, for fields that need a nudge. */
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  const caption = "block text-sm font-medium text-ink-secondary";

  return (
    <div>
      {htmlFor ? (
        <label htmlFor={htmlFor} className={caption}>
          {label}
        </label>
      ) : (
        <span className={caption}>{label}</span>
      )}
      {children}
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}
