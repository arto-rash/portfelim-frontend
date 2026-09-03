"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GraduationCap, Globe, Loader2, MapPin, Search } from "lucide-react";
import { InitialAvatar } from "@/components/InitialAvatar";
import {
  api,
  publicTeacherFileUrl,
  type Paginated,
  type Taxonomy,
  type TeacherCard,
} from "@/lib/api";
import { Pagination } from "@/components/Pagination";
import { MultiSelect } from "@/components/MultiSelect";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { publicProfileUrl } from "@/lib/links";

/**
 * The teacher directory, inside the app shell.
 *
 * It used to be a link straight out to the marketing site, which dropped a
 * signed-in teacher out of their workspace to browse colleagues — they lost the
 * sidebar and had to navigate back. This is the same data through the same
 * public endpoint, wrapped in the shell (see the (platform) layout, which
 * renders app chrome for members and marketing chrome for guests, exactly as
 * the job board already does).
 *
 * Individual profiles still open on the marketing site, in a new tab: that page
 * is the indexed, shareable one, and opening it in a tab is what keeps this
 * page — and the workspace around it — where the visitor left it.
 */

/** Long enough that a typing burst is one request, short enough to feel live. */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Filters chosen from a list. Applied the moment they change — picking a
 * subject is a decision, not a keystroke.
 */
type Picked = {
  program: string;
  subject: string;
  grade: string;
  language: string;
  daypart: string;
  city: string;
  district: string;
  mode: string;
  sort: string;
};

/** Filters that are typed rather than picked, and so share the search debounce. */
type Draft = { q: string; price_min: string; price_max: string };

const NO_PICKED: Picked = {
  program: "",
  subject: "",
  grade: "",
  language: "",
  daypart: "",
  city: "",
  district: "",
  mode: "",
  sort: "",
};

const NO_DRAFT: Draft = { q: "", price_min: "", price_max: "" };

/** Sort options, in the order the public directory offers them. */
const SORTS: { slug: string; key: MessageKey }[] = [
  { slug: "premium", key: "dir_sort_premium" },
  { slug: "price_asc", key: "dir_sort_price_asc" },
  { slug: "price_desc", key: "dir_sort_price_desc" },
  { slug: "recent", key: "dir_sort_recent" },
];

export default function TeacherDirectoryPage() {
  const { t } = useI18n();

  const [taxonomy, setTaxonomy] = useState<Taxonomy | null>(null);
  const [result, setResult] = useState<Paginated<TeacherCard> | null>(null);
  const [loading, setLoading] = useState(true);

  const [draft, setDraft] = useState<Draft>(NO_DRAFT);
  const [typed, setTyped] = useState<Draft>(NO_DRAFT);
  const [picked, setPicked] = useState<Picked>(NO_PICKED);
  const [page, setPage] = useState(1);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api.taxonomy().then(setTaxonomy).catch(() => setTaxonomy(null));
  }, []);

  // Typing searches, on a debounce — a request per keystroke would be one per
  // letter of "Riyaziyyat". The price bounds share it: they are typed too, and
  // a bound halfway through being typed ("1" on the way to "15") is a filter
  // nobody asked for.
  useEffect(() => {
    timer.current = setTimeout(() => {
      const next: Draft = {
        q: draft.q.trim(),
        price_min: draft.price_min.trim(),
        price_max: draft.price_max.trim(),
      };

      // Compared field by field, not by identity: a fresh object holding the
      // same values would still re-run the fetch below, once on mount and again
      // after any edit that trims back to what is already applied. React bails
      // out of an identical string on its own; it cannot do that for an object.
      if (
        next.q === typed.q &&
        next.price_min === typed.price_min &&
        next.price_max === typed.price_max
      ) {
        return;
      }

      setTyped(next);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [draft, typed]);

  useEffect(() => {
    // `alive` is not just tidiness: search is debounced and the filters change
    // independently, so a slow request for "riy" can land after a later one for
    // "riyaziyyat" and overwrite the newer results with stale ones. The guard
    // drops anything a newer request has already superseded.
    let alive = true;

    // Kicked off in a microtask so the effect body itself never updates state
    // synchronously, which is what cascades renders.
    queueMicrotask(async () => {
      if (!alive) return;
      setLoading(true);
      try {
        const data = await api.publicTeachers({
          q: typed.q || undefined,
          price_min: typed.price_min || undefined,
          price_max: typed.price_max || undefined,
          ...picked,
          page,
        });
        if (alive) setResult(data);
      } catch {
        if (alive) setResult(null);
      } finally {
        if (alive) setLoading(false);
      }
    });

    return () => {
      alive = false;
    };
  }, [typed, picked, page]);

  /** Districts belong to one city, so there is nothing to offer until one is chosen. */
  const districts = picked.city ? (taxonomy?.districts?.[picked.city] ?? []) : [];

  const dirty =
    Object.values(typed).some((value) => value !== "") || Object.values(picked).some(Boolean);

  /** Every filter change drops back to page 1 — page 4 of a new filter is meaningless. */
  function pick(patch: Partial<Picked>) {
    setPicked((f) => ({ ...f, ...patch }));
    setPage(1);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t("teachers_title")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("teachers_sub")}</p>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative">
          {loading ? (
            <Loader2
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 animate-spin text-brand-500"
              aria-hidden
            />
          ) : (
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
          )}
          <input
            type="search"
            value={draft.q}
            onChange={(e) => setDraft((d) => ({ ...d, q: e.target.value }))}
            placeholder={t("teachers_search_ph")}
            aria-label={t("teachers_search_ph")}
            aria-busy={loading}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500"
          />
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Facet
            label={t("dir_f_program")}
            options={taxonomy?.programs ?? []}
            value={picked.program}
            onChange={(v) => pick({ program: v })}
          />
          <Facet
            label={t("dir_f_subject")}
            options={taxonomy?.subjects ?? []}
            value={picked.subject}
            onChange={(v) => pick({ subject: v })}
          />
          <Facet
            label={t("dir_f_level")}
            options={taxonomy?.grades ?? []}
            value={picked.grade}
            onChange={(v) => pick({ grade: v })}
          />
          <Facet
            label={t("dir_f_language")}
            options={taxonomy?.languages ?? []}
            value={picked.language}
            onChange={(v) => pick({ language: v })}
          />
          <Facet
            label={t("dir_f_daypart")}
            options={taxonomy?.dayparts ?? []}
            value={picked.daypart}
            onChange={(v) => pick({ daypart: v })}
          />
          <Facet
            label={t("city_label")}
            options={taxonomy?.cities ?? []}
            value={picked.city}
            // Changing city clears the district: a district belongs to one city,
            // and keeping the old one would filter to an empty intersection.
            onChange={(v) => pick({ city: v, district: "" })}
          />
          {districts.length > 0 && (
            <Facet
              label={t("district_label")}
              options={districts}
              value={picked.district}
              onChange={(v) => pick({ district: v })}
            />
          )}
          <Facet
            label={t("dir_f_mode")}
            options={taxonomy?.modes ?? []}
            value={picked.mode}
            onChange={(v) => pick({ mode: v })}
          />
          <PriceField
            label={t("dir_f_price_min")}
            value={draft.price_min}
            onChange={(v) => setDraft((d) => ({ ...d, price_min: v }))}
          />
          <PriceField
            label={t("dir_f_price_max")}
            value={draft.price_max}
            onChange={(v) => setDraft((d) => ({ ...d, price_max: v }))}
          />
          <Facet
            label={t("dir_sort")}
            options={SORTS.map(({ slug, key }) => ({ slug, label: t(key) }))}
            value={picked.sort}
            onChange={(v) => pick({ sort: v })}
            // Sorting always happens, so an empty value is not "any" — it is
            // the order the API already applies when asked for none.
            placeholder={t("dir_sort_premium")}
          />
        </div>

        {dirty && (
          <button
            type="button"
            onClick={() => {
              setDraft(NO_DRAFT);
              setTyped(NO_DRAFT);
              setPicked(NO_PICKED);
              setPage(1);
            }}
            className="mt-3 text-sm font-medium text-brand-600 hover:underline"
          >
            {t("dir_clear")}
          </button>
        )}
      </div>

      {loading && !result ? (
        <div className="mt-6">
          <SkeletonRows />
        </div>
      ) : !result || result.data.length === 0 ? (
        <p className="mt-10 text-center text-sm text-slate-500">{t("teachers_empty")}</p>
      ) : (
        <>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {result.data.map((teacher) => (
              <TeacherRow key={teacher.slug} teacher={teacher} taxonomy={taxonomy} />
            ))}
          </ul>

          <Pagination
            page={result.current_page}
            lastPage={result.last_page}
            onChange={(next: number) => {
              setPage(next);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </>
      )}
    </div>
  );
}

/** One taxonomy filter. Searchable, because the city list runs to 25 entries. */
function Facet({
  label,
  options,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  options: { slug: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const { t } = useI18n();

  return (
    <div>
      <span className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate-400">
        {label}
      </span>
      {/* Single-choice, expressed with the multi-select the app already has:
          the last pick wins, so it behaves as a searchable dropdown without a
          second component to maintain. */}
      <MultiSelect
        options={options}
        selected={value ? [value] : []}
        onChange={(next) => onChange(next[next.length - 1] ?? "")}
        placeholder={placeholder ?? t("dir_any")}
        emptyText={t("picker_no_match")}
      />
    </div>
  );
}

/**
 * A price bound, typed rather than picked from fixed steps.
 *
 * The native spinners are hidden: they are tiny, they invite click-stepping
 * through a range that runs to three figures, and they sit where the unit
 * belongs. The unit is shown there instead — a bare "40" in a directory that
 * quotes hourly rates is ambiguous.
 *
 * Nothing polices what is typed while it is being typed; the API rejects a
 * nonsensical bound and the debounce means it is rarely even sent.
 */
function PriceField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useI18n();

  return (
    <div>
      <span className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-slate-400">
        {label}
      </span>
      <div className="relative">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="w-full appearance-none rounded-lg border border-slate-300 py-2 pl-3 pr-16 text-sm outline-none focus:border-brand-500 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
          {t("price_per_hour")}
        </span>
      </div>
    </div>
  );
}

function TeacherRow({ teacher, taxonomy }: { teacher: TeacherCard; taxonomy: Taxonomy | null }) {
  const { t } = useI18n();

  const labelOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const group of [taxonomy?.subjects, taxonomy?.cities, taxonomy?.districts?.[teacher.city ?? ""], taxonomy?.modes]) {
      for (const option of group ?? []) map.set(option.slug, option.label);
    }

    return (slug: string) => map.get(slug) ?? slug;
  }, [taxonomy, teacher.city]);

  const place = [teacher.city, teacher.district]
    .filter((v): v is string => Boolean(v))
    .map(labelOf)
    .join(" · ");
  const onlineOnly = teacher.modes.length > 0 && teacher.modes.every((m) => m === "online");

  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-brand-300">
      <div className="flex items-start gap-3">
        {teacher.has_avatar ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote avatar, streamed by the API
          <img
            src={publicTeacherFileUrl(teacher.slug, "avatar")}
            alt=""
            className="h-12 w-12 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full">
            <InitialAvatar name={teacher.name} size={48} />
          </span>
        )}

        <div className="min-w-0">
          <a
            href={publicProfileUrl(teacher.slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand-700 hover:underline"
          >
            {teacher.name}
          </a>
          {teacher.headline && (
            <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{teacher.headline}</p>
          )}
        </div>
      </div>

      {teacher.subjects.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {teacher.subjects.slice(0, 3).map((slug) => (
            <span key={slug} className="rounded-md bg-brand-50 px-2 py-0.5 text-xs text-brand-700">
              {labelOf(slug)}
            </span>
          ))}
          {teacher.subjects.length > 3 && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
              +{teacher.subjects.length - 3}
            </span>
          )}
        </div>
      )}

      {place && (
        <p className="mt-auto flex items-center gap-1 pt-3 text-xs text-slate-500">
          {onlineOnly && !teacher.city ? <Globe size={12} /> : <MapPin size={12} />}
          {place}
        </p>
      )}

      {/* Every mode with its own price, matching the public card. */}
      <div className="mt-3 border-t border-slate-100 pt-3">
        {teacher.rates.length > 0 ? (
          <ul className="space-y-1">
            {teacher.rates.map((rate) => (
              <li key={rate.mode} className="flex items-baseline justify-between gap-3">
                <span className="truncate text-xs text-slate-500">{labelOf(rate.mode)}</span>
                <span className="shrink-0 text-right text-sm font-bold text-slate-900">
                  {rate.unit === "lesson"
                    ? `${formatPrice(rate.price_azn)} ${t("rate_unit_lesson")} · ${rate.duration_minutes} ${t("t_price_min_unit")}`
                    : rate.unit === "month"
                      ? `${formatPrice(rate.price_azn)} ${t("rate_unit_month")} · ${rate.lessons_per_month} ${t("rate_lessons_short")}`
                      : `${formatPrice(rate.price_azn)} ${t("azn_per_hour")}`}
                  {rate.unit !== "hour" && rate.hourly_azn && (
                    <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                      ≈{formatPrice(rate.hourly_azn)} {t("azn_per_hour")}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-1.5 text-sm text-slate-400">
            <GraduationCap size={13} />
            {t("price_on_request")}
          </p>
        )}
      </div>
    </li>
  );
}

/** "20.00" -> "20", "35.50" -> "35.5". Trailing zeros read as false precision. */
function formatPrice(value: string): string {
  const n = Number(value);

  return Number.isFinite(n) ? String(Number(n.toFixed(2))) : value;
}
