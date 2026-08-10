"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GraduationCap, Globe, Loader2, MapPin, Search, UserRound } from "lucide-react";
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
import { useI18n } from "@/lib/i18n";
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

type Filters = {
  subject: string;
  city: string;
  language: string;
  daypart: string;
};

const NO_FILTERS: Filters = { subject: "", city: "", language: "", daypart: "" };

export default function TeacherDirectoryPage() {
  const { t } = useI18n();

  const [taxonomy, setTaxonomy] = useState<Taxonomy | null>(null);
  const [result, setResult] = useState<Paginated<TeacherCard> | null>(null);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api.taxonomy().then(setTaxonomy).catch(() => setTaxonomy(null));
  }, []);

  // Typing searches, on a debounce — a request per keystroke would be one per
  // letter of "Riyaziyyat".
  useEffect(() => {
    timer.current = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query]);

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
        const data = await api.publicTeachers({ q: search || undefined, ...filters, page });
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
  }, [search, filters, page]);

  const dirty = search !== "" || Object.values(filters).some(Boolean);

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
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("teachers_search_ph")}
            aria-label={t("teachers_search_ph")}
            aria-busy={loading}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500"
          />
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Facet
            label={t("subjects")}
            options={taxonomy?.subjects ?? []}
            value={filters.subject}
            onChange={(v) => {
              setFilters((f) => ({ ...f, subject: v }));
              setPage(1);
            }}
          />
          <Facet
            label={t("city_label")}
            options={taxonomy?.cities ?? []}
            value={filters.city}
            onChange={(v) => {
              setFilters((f) => ({ ...f, city: v }));
              setPage(1);
            }}
          />
          <Facet
            label={t("languages_taught")}
            options={taxonomy?.languages ?? []}
            value={filters.language}
            onChange={(v) => {
              setFilters((f) => ({ ...f, language: v }));
              setPage(1);
            }}
          />
          <Facet
            label={t("availability")}
            options={taxonomy?.dayparts ?? []}
            value={filters.daypart}
            onChange={(v) => {
              setFilters((f) => ({ ...f, daypart: v }));
              setPage(1);
            }}
          />
        </div>

        {dirty && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSearch("");
              setFilters(NO_FILTERS);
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
}: {
  label: string;
  options: { slug: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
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
        placeholder={t("dir_any")}
        emptyText={t("picker_no_match")}
      />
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
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-400">
            <UserRound size={20} />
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
                <span className="shrink-0 text-sm font-bold text-slate-900">
                  {formatPrice(rate.price_azn)}{" "}
                  <span className="font-normal text-slate-400">{t("price_per_hour")}</span>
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
