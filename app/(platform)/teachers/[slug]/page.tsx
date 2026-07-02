"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Award, Briefcase, Download, EyeOff, FileText, MapPin, UserRound } from "lucide-react";
import {
  api,
  ApiError,
  downloadPublicTeacherFile,
  publicTeacherFileUrl,
  type PublicTeacherProfile,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { PremiumBadge } from "@/components/premium/PremiumBadge";

function fmtMonth(date: string | null): string {
  if (!date) return "";
  return new Date(date).toLocaleDateString(undefined, { year: "numeric", month: "short" });
}

export default function PublicTeacherPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { t } = useI18n();
  const { user } = useAuth();

  const [profile, setProfile] = useState<PublicTeacherProfile | null>(null);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    try {
      setProfile(await api.publicTeacher(slug));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setNotFound(true);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="text-xl font-bold text-slate-900">{t("teacher_not_found")}</h1>
        <Link href="/teachers" className="mt-3 inline-block text-sm text-indigo-600 hover:underline">
          {t("back_to_teachers")}
        </Link>
      </div>
    );
  }

  if (!profile) {
    return <SkeletonRows />;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      {!profile.is_public && (
        <div className="mb-5 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <EyeOff size={15} /> {t("profile_unpublished_banner")}
        </div>
      )}

      {/* Hero */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          {profile.has_avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={publicTeacherFileUrl(profile.slug, "avatar")}
              alt=""
              className="h-20 w-20 rounded-full object-cover"
            />
          ) : (
            <span className="grid h-20 w-20 place-items-center rounded-full bg-indigo-100 text-indigo-600">
              <UserRound size={34} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">{profile.name}</h1>
              {profile.is_premium && <PremiumBadge />}
            </div>
            {profile.headline && <p className="mt-0.5 text-slate-600">{profile.headline}</p>}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400">
              {profile.location && (
                <span className="flex items-center gap-1">
                  <MapPin size={13} /> {profile.location}
                </span>
              )}
              {profile.school && <span>{profile.school}</span>}
            </div>
          </div>
          {profile.has_cv && (
            <button
              onClick={() =>
                downloadPublicTeacherFile(profile.slug, "cv", profile.cv_original_name || "cv.pdf")
              }
              className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
            >
              <Download size={15} /> {t("download_cv")}
            </button>
          )}
        </div>
        {profile.subjects.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {profile.subjects.map((s) => (
              <span key={s} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                {s}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Bio */}
      {profile.bio && (
        <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-800">{t("about_section")}</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{profile.bio}</p>
        </section>
      )}

      {/* Experience */}
      {profile.experiences.length > 0 && (
        <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Briefcase size={15} /> {t("experience_section")}
          </h2>
          <ol className="mt-3 space-y-4 border-l-2 border-slate-100 pl-4">
            {profile.experiences.map((exp) => (
              <li key={exp.id}>
                <div className="font-medium text-slate-900">{exp.position}</div>
                <div className="text-sm text-slate-600">{exp.workplace}</div>
                <div className="text-xs text-slate-400">
                  {fmtMonth(exp.start_date)} — {exp.is_current ? t("present") : fmtMonth(exp.end_date)}
                </div>
                {exp.description && (
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-500">{exp.description}</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Certificates */}
      {profile.certificates.length > 0 && (
        <section className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Award size={15} /> {t("certificates_section")}
          </h2>
          <ul className="mt-3 space-y-3">
            {profile.certificates.map((cert) => (
              <li key={cert.id} className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">{cert.title}</div>
                  <div className="text-xs text-slate-400">
                    {[cert.issuer, fmtMonth(cert.issued_on)].filter(Boolean).join(" · ")}
                  </div>
                </div>
                {cert.has_file && (
                  <button
                    onClick={() =>
                      downloadPublicTeacherFile(profile.slug, { certificate: cert.id }, cert.title)
                    }
                    className="flex shrink-0 items-center gap-1 text-sm text-indigo-600 hover:underline"
                  >
                    <FileText size={14} /> {t("view_file")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {user?.role === "teacher" && !profile.is_public && (
        <div className="mt-5 text-center">
          <Link href="/profile/public" className="text-sm text-indigo-600 hover:underline">
            {t("edit_public_profile")}
          </Link>
        </div>
      )}
    </div>
  );
}
