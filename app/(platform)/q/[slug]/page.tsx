"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Briefcase, Building2, Globe, GraduationCap, MapPin, Users } from "lucide-react";
import { api, publicOrgLogoUrl, type PublicOrg } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { PremiumBadge } from "@/components/premium/PremiumBadge";
import { employmentTypeLabel } from "@/lib/jobs";
import type { EmploymentType } from "@/lib/api";
import { publicProfileUrl } from "@/lib/links";

export default function PublicOrgPage() {
  const params = useParams<{ slug: string }>();
  const { t } = useI18n();

  const [org, setOrg] = useState<PublicOrg | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api
      .publicOrg(params.slug)
      .then(setOrg)
      .catch(() => setNotFound(true));
  }, [params.slug]);

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <EmptyState icon={Building2} title={t("public_org_not_found")} />
      </div>
    );
  }

  if (!org) return <SkeletonPage />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-4">
        {org.has_logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={publicOrgLogoUrl(org.slug)}
            alt={org.name}
            className="h-16 w-16 rounded-2xl border border-line object-cover"
          />
        ) : (
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <Building2 size={28} />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink">{org.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
            <span className="flex items-center gap-1">
              <Users size={14} /> {org.members_count} {t("org_members_count")}
            </span>
            {org.location && (
              <span className="flex items-center gap-1">
                <MapPin size={14} /> {org.location}
              </span>
            )}
            {org.website && (
              <a
                href={org.website}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-brand-600 hover:underline"
              >
                <Globe size={14} /> {t("org_website_label")}
              </a>
            )}
          </div>
        </div>
      </div>

      {org.about && <p className="mt-6 max-w-2xl whitespace-pre-wrap text-[15px] leading-relaxed text-ink-secondary">{org.about}</p>}

      {/* Open jobs */}
      <section className="mt-10">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <Briefcase size={18} className="text-brand-600" /> {t("public_org_jobs")}
        </h2>
        {org.jobs.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">{t("public_org_no_jobs")}</p>
        ) : (
          <div className="mt-4 space-y-2">
            {org.jobs.map((job) => (
              <Link
                key={job.id}
                href={`/jobs/${job.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-4 transition-shadow hover:shadow-card"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-ink">{job.title}</div>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-muted">
                    {job.subject && <span>{job.subject}</span>}
                    {job.employment_type && <span>{employmentTypeLabel(t, job.employment_type as EmploymentType)}</span>}
                    {job.location && <span>{job.location}</span>}
                    {job.salary && <span>{job.salary}</span>}
                  </div>
                </div>
                <Badge tone="success" size="sm">{t("job_open")}</Badge>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Teachers */}
      <section className="mt-10">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <GraduationCap size={18} className="text-brand-600" /> {t("public_org_teachers")}
        </h2>
        {org.teachers.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">{t("public_org_no_teachers")}</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {org.teachers.map((teacher) => (
              <Link key={teacher.slug} href={publicProfileUrl(teacher.slug)}>
                <Card hover className="h-full">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">{teacher.name}</span>
                    {teacher.is_premium && <PremiumBadge />}
                  </div>
                  {teacher.headline && <p className="mt-1 text-sm text-ink-secondary">{teacher.headline}</p>}
                  {teacher.subjects.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {teacher.subjects.slice(0, 4).map((s) => (
                        <Badge key={s} size="sm">{s}</Badge>
                      ))}
                    </div>
                  )}
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
