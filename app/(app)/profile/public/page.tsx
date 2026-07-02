"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Award, Briefcase, ExternalLink, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import {
  api,
  ApiError,
  publicTeacherFileUrl,
  type Certificate,
  type TeacherProfile,
  type WorkExperience,
} from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { useConfirm } from "@/components/ConfirmProvider";
import { GoPremiumCard } from "@/components/premium/GoPremiumCard";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FileInput } from "@/components/ui/FileInput";

const field = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500";
const label = "block text-sm font-medium text-slate-700";
const card = "space-y-4 rounded-xl border border-slate-200 bg-white p-5";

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

function PublicProfileEditor() {
  const { t } = useI18n();
  const confirm = useConfirm();

  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Basics form state
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [subjects, setSubjects] = useState("");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Cache-buster so a replaced avatar refreshes immediately.
  const [avatarVersion, setAvatarVersion] = useState(0);
  const avatarInput = useRef<HTMLInputElement>(null);
  const cvInput = useRef<HTMLInputElement>(null);

  const [certModal, setCertModal] = useState(false);
  const [expModal, setExpModal] = useState<{ open: boolean; editing: WorkExperience | null }>({
    open: false,
    editing: null,
  });

  const applyProfile = useCallback((p: TeacherProfile) => {
    setProfile(p);
    setHeadline(p.headline ?? "");
    setBio(p.bio ?? "");
    setSubjects((p.subjects ?? []).join(", "));
    setLocation(p.location ?? "");
  }, []);

  useEffect(() => {
    api.teacherProfile().then(applyProfile).catch((err) => setError(errText(err)));
  }, [applyProfile]);

  function flashSaved() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  async function saveBasics(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      applyProfile(
        await api.updateTeacherProfile({
          headline: headline || null,
          bio: bio || null,
          subjects: subjects.split(",").map((s) => s.trim()).filter(Boolean),
          location: location || null,
        }),
      );
      flashSaved();
    } catch (err) {
      setError(errText(err));
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish() {
    if (!profile) return;
    setError(null);
    setPublishing(true);
    try {
      applyProfile(await api.updateTeacherProfile({ is_public: !profile.is_public }));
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

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t("public_profile_title")}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("public_profile_sub")}</p>
        </div>
        <Link
          href={`/teachers/${profile.slug}`}
          className="flex items-center gap-1 text-sm text-indigo-600 hover:underline"
        >
          {t("view_public_page")} <ExternalLink size={13} />
        </Link>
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
              <span className="grid h-16 w-16 place-items-center rounded-full bg-indigo-100 text-indigo-600">
                <UserRound size={26} />
              </span>
            )}
            <div className="flex flex-wrap gap-2">
              <input
                ref={avatarInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && uploadFile("avatar", e.target.files[0])}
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
        <form onSubmit={saveBasics} className={card}>
          <h2 className="text-sm font-semibold text-slate-800">{t("basics_section")}</h2>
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
          <div>
            <label className={label}>{t("subjects")}</label>
            <input
              type="text"
              value={subjects}
              onChange={(e) => setSubjects(e.target.value)}
              placeholder={t("subjects_ph")}
              className={field}
            />
            <p className="mt-1 text-xs text-slate-400">{t("subjects_hint")}</p>
          </div>
          <div>
            <label className={label}>{t("location")}</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t("location_ph")}
              className={field}
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? t("saving") : t("save_changes")}
          </button>
        </form>

        {/* Experience */}
        <section className={card}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Briefcase size={15} /> {t("experience_section")}
            </h2>
            <button
              onClick={() => setExpModal({ open: true, editing: null })}
              className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline"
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
              className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline"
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
          <input type="date" value={issuedOn} onChange={(e) => setIssuedOn(e.target.value)} className={field} />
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
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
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
            <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={field} />
          </div>
          <div>
            <label className={label}>{t("end_date")}</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              disabled={isCurrent}
              className={`${field} disabled:bg-slate-50 disabled:text-slate-400`}
            />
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
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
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
