"use client";

import { Globe, MapPin } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { publicTeacherFileUrl, type TaxonomyOption as Option, type TeacherCard as Card } from "@/lib/api";
import { labeller } from "@/lib/teacherFilters";
import { priceLabel } from "@/lib/priceLabel";
import { InitialAvatar } from "@/components/InitialAvatar";
import { publicProfileUrl } from "@/lib/links";

/**
 * One teacher in the directory grid.
 *
 * Taxonomy arrives as slugs and is turned into labels here, so the same card
 * renders in any language without the API being called again.
 *
 * The profile itself lives on the marketing site — that page is the indexed,
 * shareable one — so the card is a plain link across origins, opened in a new
 * tab to keep this page, and the workspace around it, where the visitor left it.
 */
export function TeacherCard({
  teacher,
  subjects,
  cities,
  districts,
  modes,
  programs,
}: {
  teacher: Card;
  subjects: Option[];
  cities: Option[];
  districts: Option[];
  modes: Option[];
  /** Optional so existing call sites keep compiling; no chips without it. */
  programs?: Option[];
}) {
  const { t } = useI18n();
  const subjectLabel = labeller(subjects);
  const programLabel = labeller(programs);
  const cityLabel = labeller(cities);
  const districtLabel = labeller(districts);
  const modeLabel = labeller(modes);

  const onlineOnly = teacher.modes.length > 0 && teacher.modes.every((m) => m === "online");
  const place = teacher.city
    ? [cityLabel(teacher.city), teacher.district ? districtLabel(teacher.district) : null]
        .filter(Boolean)
        .join(" · ")
    : onlineOnly
      ? t("t_online_only")
      : null;

  return (
    <a
      href={publicProfileUrl(teacher.slug)}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift"
    >
      <div className="flex items-start gap-3.5">
        <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-subtle text-ink-muted">
          {teacher.has_avatar ? (
            // Streamed from the API on another origin. next/image would need
            // that host in images.remotePatterns and would route every avatar
            // through the optimizer; a plain <img> keeps the dependency simple.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={publicTeacherFileUrl(teacher.slug, "avatar")}
              alt=""
              width={56}
              height={56}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <InitialAvatar name={teacher.name} size={56} />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display font-bold text-ink group-hover:text-brand-700">
            {teacher.name}
          </h3>
          {teacher.headline && (
            <p className="mt-0.5 line-clamp-2 text-sm text-ink-secondary">{teacher.headline}</p>
          )}
        </div>
      </div>

      {(teacher.subjects.length > 0 || (teacher.programs ?? []).length > 0) && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {/* Programs lead and look different on purpose: "prepares for MİQ"
              is a sharper signal than the subject list it narrows. Two at
              most — a card is a summary, not the profile. */}
          {(teacher.programs ?? []).slice(0, 2).map((slug) => (
            <span
              key={`prog-${slug}`}
              className="rounded-md border border-brand-200 bg-surface px-2 py-0.5 text-xs font-semibold text-brand-700"
            >
              {programLabel(slug)}
            </span>
          ))}
          {teacher.subjects.slice(0, 3).map((slug) => (
            <span
              key={slug}
              className="rounded-md bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary"
            >
              {subjectLabel(slug)}
            </span>
          ))}
          {teacher.subjects.length > 3 && (
            <span className="rounded-md bg-surface-subtle px-2 py-0.5 text-xs text-ink-muted">
              +{teacher.subjects.length - 3}
            </span>
          )}
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-4 text-xs text-ink-muted">
        {place && (
          <span className="inline-flex items-center gap-1">
            {onlineOnly && !teacher.city ? <Globe size={12} /> : <MapPin size={12} />}
            {place}
          </span>
        )}
      </div>

      {/* One row per way of booking, rather than a single "from" figure that
          is only true for the cheapest of them. A parent comparing teachers is
          choosing a format as much as a price, and "50 AZN/saatdan" hid which
          of the three that 50 actually bought. Mirrors the rates block on the
          full profile, so the card and the page it opens agree. */}
      <div className="mt-3 border-t border-line pt-3">
        {teacher.rates.length > 0 ? (
          <ul className="space-y-1">
            {teacher.rates.map((rate) => {
              const { main, hint } = priceLabel(rate, t);

              return (
                <li key={rate.mode} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-xs text-ink-secondary">{modeLabel(rate.mode)}</span>
                  <span className="shrink-0 text-right">
                    <span className="whitespace-nowrap font-display text-sm font-bold text-ink">{main}</span>
                    {hint && <span className="block text-[11px] text-ink-muted">{hint}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">{t("t_price_none")}</p>
        )}
      </div>
    </a>
  );
}
