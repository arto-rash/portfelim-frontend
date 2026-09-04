import type { Taxonomy, TaxonomyOption as Option } from "@/lib/api";

/**
 * The directory's filter state lives in the URL, not in React.
 *
 * Ported from the marketing site, where the same parser also feeds the
 * indexable facet pages. This app has no facet routes — every filter set is
 * /teachers plus a query string — but keeping the URL as the state still buys
 * shareable links and a back button that does what the visitor expects.
 */

export type Filters = {
  q?: string;
  subject?: string;
  grade?: string;
  language?: string;
  daypart?: string;
  /** Preparation program (MİQ, buraxılış, IELTS…) — composes with subject. */
  program?: string;
  city?: string;
  district?: string;
  mode?: string;
  price_min?: string;
  price_max?: string;
  sort?: string;
  page?: string;
};

export const SORTS = ["premium", "price_asc", "price_desc", "recent"] as const;

/** Next 15+ gives searchParams as string | string[] | undefined. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;

  return v && v.trim() !== "" ? v.trim() : undefined;
}

/**
 * Read filters off the URL, dropping anything not in the taxonomy so a
 * hand-edited query string can't reach the API and 422 the page.
 */
export function parseFilters(params: RawSearchParams, taxonomy: Taxonomy | null): Filters {
  const has = (options: Option[] | undefined, slug?: string) =>
    slug && options?.some((o) => o.slug === slug) ? slug : undefined;

  const city = has(taxonomy?.cities, first(params.city));
  const districts = city ? taxonomy?.districts?.[city] : undefined;

  return {
    q: first(params.q),
    subject: has(taxonomy?.subjects, first(params.subject)),
    grade: has(taxonomy?.grades, first(params.grade)),
    language: has(taxonomy?.languages, first(params.language)),
    daypart: has(taxonomy?.dayparts, first(params.daypart)),
    program: has(taxonomy?.programs, first(params.program)),
    city,
    // A district is only meaningful inside its city, so it's dropped when the
    // city is missing or doesn't have it.
    district: has(districts, first(params.district)),
    mode: has(taxonomy?.modes, first(params.mode)),
    price_min: normalisePrice(first(params.price_min)),
    price_max: normalisePrice(first(params.price_max)),
    sort: SORTS.includes(first(params.sort) as (typeof SORTS)[number]) ? first(params.sort) : undefined,
    page: normalisePage(first(params.page)),
  };
}

function normalisePrice(value?: string): string | undefined {
  const n = Number(value);

  return Number.isFinite(n) && n > 0 && n <= 100000 ? String(Math.round(n)) : undefined;
}

function normalisePage(value?: string): string | undefined {
  const n = Number(value);

  return Number.isInteger(n) && n > 1 ? String(n) : undefined;
}

/** Filters -> query string for the API or for a link. Empty values are omitted. */
export function toQuery(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }

  return params;
}

/** The directory href for a filter set. Empty filters go back to the bare page. */
export function directoryHref(filters: Filters): string {
  const qs = toQuery(filters).toString();

  return qs ? `/teachers?${qs}` : "/teachers";
}

/**
 * The canonical href for a filter set. On the marketing site subject and city
 * collapse into a facet path; here there is only the query form, but the name
 * is kept so the ported components read the same in both repos.
 */
export function canonicalHref(filters: Filters): string {
  return directoryHref(filters);
}

/** True when nothing is filtered — used to decide whether to show "clear all". */
export function isEmpty(filters: Filters): boolean {
  return !Object.entries(filters).some(([key, value]) => key !== "page" && value);
}

/** slug -> label lookup for rendering taxonomy values. */
export function labeller(options: Option[] | undefined) {
  const map = new Map((options ?? []).map((o) => [o.slug, o.label]));

  // Falling back to the slug keeps a newly added taxonomy value readable
  // instead of rendering blank if a label is ever missing.
  return (slug: string) => map.get(slug) ?? slug;
}
