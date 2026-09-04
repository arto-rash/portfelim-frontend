"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import type { Taxonomy, TaxonomyOption as Option } from "@/lib/api";
import { canonicalHref, isEmpty, labeller, type Filters } from "@/lib/teacherFilters";
import { OptionSelect } from "@/components/teachers/OptionSelect";

/**
 * Directory filters, tiered the way the decision is actually made.
 *
 * Tier 1 answers "what, where, for how much" — subject, goal, city, price —
 * because those four cut the list harder than everything else combined. The
 * rest (level, teaching language, time of day, format) lives behind "Daha çox
 * filtr", which opens itself whenever a URL arrives carrying one of its
 * filters: a link must never hide the filter it encodes. Sorting sits apart on
 * the right — it reorders the list, it does not narrow it, and mixing the two
 * is what made the old 10-control grid confusing.
 *
 * Active filters echo as removable chips under the bar, so undoing one choice
 * never means hunting for which control holds it.
 *
 * Every change navigates to a new URL rather than mutating local state: the
 * results are server-rendered, so the URL is the state. That also means a
 * filtered view is linkable and indexable, and the browser's back button does
 * what the visitor expects.
 */

const SORT_LABELS: Record<string, MessageKey> = {
  premium: "t_sort_premium",
  price_asc: "t_sort_price_asc",
  price_desc: "t_sort_price_desc",
  recent: "t_sort_recent",
};

/** Tier-2 filters: shown on demand, but never hidden while one is active. */
const SECONDARY: (keyof Filters)[] = ["grade", "language", "daypart", "mode"];

/**
 * Long enough that a normal typing burst is one navigation, short enough that
 * the results feel like they are keeping up. Each tick is a server round trip —
 * the results are rendered on the server — so this is not a free knob.
 */
const SEARCH_DEBOUNCE_MS = 300;

/** The filters that are typed rather than picked, and so share a debounce. */
type Draft = { q: string; price_min: string; price_max: string };

export function FilterBar({
  filters,
  taxonomy,
  total,
  busy = false,
}: {
  filters: Filters;
  taxonomy: Taxonomy;
  /** Live result count for the mobile sheet's apply button. */
  total?: number;
  /**
   * True while the page is fetching results. On the marketing site the
   * results are server-rendered and useTransition covers the wait; here the
   * navigation is instant and the fetch comes after it, so the page says when
   * it is busy.
   */
  busy?: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [draft, setDraft] = useState({
    q: filters.q ?? "",
    price_min: filters.price_min ?? "",
    price_max: filters.price_max ?? "",
  });
  const [open, setOpen] = useState(false);
  const [moreByChoice, setMoreByChoice] = useState(false);
  const [searching, startSearch] = useTransition();

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * The last URL this component asked for.
   *
   * Needed because a typed value can be one the URL will never echo back:
   * normalisePrice drops a negative or non-numeric price, so the draft stays
   * "-5" while the parsed filter stays empty, and the "has this changed?" test
   * below is true forever. Without this guard that is an endless re-navigation
   * rather than a filter that simply ignores nonsense.
   */
  const lastHref = useRef<string | null>(null);

  /** Any filter change drops the page back to 1 — page 4 of a new filter is meaningless. */
  function go(patch: Partial<Filters>) {
    router.push(canonicalHref({ ...filters, ...patch, page: undefined }));
  }

  const commit = useCallback(
    (next: Draft, current: Filters) => {
      const patch = {
        q: next.q.trim() || undefined,
        price_min: next.price_min.trim() || undefined,
        price_max: next.price_max.trim() || undefined,
      };

      // Covers the first run after mount (nothing typed yet) and any repeat
      // that would land on the URL we are already on. Without it, mounting on
      // /teachers?page=3 would immediately bounce the visitor back to page 1.
      const unchanged = (Object.keys(patch) as (keyof Draft)[]).every(
        (key) => (patch[key] ?? "") === (current[key] ?? ""),
      );
      if (unchanged) return;

      const href = canonicalHref({ ...current, ...patch, page: undefined });
      if (href === lastHref.current) return;
      lastHref.current = href;

      startSearch(() => {
        // replace, not push: one history entry per debounce tick would make the
        // back button walk backwards through half-typed words and half-typed
        // numbers. The pickers below still push — a chosen subject is a place
        // worth returning to, a keystroke is not. scroll:false for the same
        // reason: re-anchoring the page to the top mid-word is disorienting.
        router.replace(href, { scroll: false });
      });
    },
    [router],
  );

  // `filters` is memoised by the page on the query string, so its identity
  // only changes when the URL does — never mid-keystroke. Listing it here is
  // safe and keeps the callback off a stale copy.
  useEffect(() => {
    timer.current = setTimeout(() => commit(draft, filters), SEARCH_DEBOUNCE_MS);

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [draft, filters, commit]);

  const districts = filters.city ? (taxonomy.districts[filters.city] ?? []) : [];
  const secondaryActive = SECONDARY.filter((key) => filters[key]).length;
  // Derived, not stored: a URL carrying a tier-2 filter (shared link, back
  // button) pins the panel open — a link must never hide the filter it
  // encodes — and the toggle only matters once nothing in there is active.
  const more = moreByChoice || secondaryActive > 0;

  function clearAll() {
    setDraft({ q: "", price_min: "", price_max: "" });
    router.push("/teachers");
  }

  /**
   * Removing a chip has to clear the draft too, not just navigate.
   * price_min/price_max/q live in local state behind a debounce, so a patch
   * that only touched the URL was undone a moment later when that debounce
   * fired and wrote the stale draft straight back — the price chip looked
   * like it did nothing.
   */
  function removeFilter(patch: Partial<Filters>) {
    const cleared: Partial<Draft> = {};
    for (const key of ["q", "price_min", "price_max"] as const) {
      if (key in patch && patch[key] === undefined) cleared[key] = "";
    }
    if (Object.keys(cleared).length > 0) setDraft((d) => ({ ...d, ...cleared }));
    go(patch);
  }

  const tierOne = (
    <>
      <Field label={t("t_f_subject")} className="min-w-[10rem] flex-1">
        <Picker
          options={taxonomy.subjects}
          value={filters.subject ?? ""}
          onChange={(slug) => go({ subject: slug || undefined })}
          label={t("t_f_subject")}
        />
      </Field>

      <Field label={t("t_f_program")} className="min-w-[10rem] flex-1">
        <Picker
          options={taxonomy.programs ?? []}
          groups={taxonomy.program_groups ?? []}
          value={filters.program ?? ""}
          onChange={(slug) => go({ program: slug || undefined })}
          label={t("t_f_program")}
        />
      </Field>

      <Field label={t("t_f_city")} className="min-w-[10rem] flex-1">
        {/* Changing city clears the district: districts belong to one city. */}
        <Picker
          options={taxonomy.cities}
          value={filters.city ?? ""}
          onChange={(slug) => go({ city: slug || undefined, district: undefined })}
          label={t("t_f_city")}
        />
      </Field>

      {/* Only rendered when the chosen city actually has districts. */}
      {districts.length > 0 && (
        <Field label={t("t_f_district")} className="min-w-[10rem] flex-1">
          <Picker
            options={districts}
            value={filters.district ?? ""}
            onChange={(slug) => go({ district: slug || undefined })}
            label={t("t_f_district")}
          />
        </Field>
      )}

      <Field label={t("t_f_price")} className="min-w-[10rem] flex-1">
        <PricePopover
          min={draft.price_min}
          max={draft.price_max}
          onChange={(min, max) => setDraft((d) => ({ ...d, price_min: min, price_max: max }))}
        />
      </Field>
    </>
  );

  const tierTwo = (
    <>
      <Field label={t("t_f_grade")} className="min-w-[10rem] flex-1">
        <Picker
          options={taxonomy.grades}
          value={filters.grade ?? ""}
          onChange={(slug) => go({ grade: slug || undefined })}
          label={t("t_f_grade")}
        />
      </Field>

      <Field label={t("t_f_language")} className="min-w-[10rem] flex-1">
        <Picker
          options={taxonomy.languages ?? []}
          value={filters.language ?? ""}
          onChange={(slug) => go({ language: slug || undefined })}
          label={t("t_f_language")}
        />
      </Field>

      <Field label={t("t_f_daypart")} className="min-w-[10rem] flex-1">
        <Picker
          options={taxonomy.dayparts ?? []}
          value={filters.daypart ?? ""}
          onChange={(slug) => go({ daypart: slug || undefined })}
          label={t("t_f_daypart")}
        />
      </Field>

      <Field label={t("t_f_mode")} className="min-w-[10rem] flex-1">
        <Picker
          options={taxonomy.modes}
          value={filters.mode ?? ""}
          onChange={(slug) => go({ mode: slug || undefined })}
          label={t("t_f_mode")}
        />
      </Field>
    </>
  );

  return (
    <div>
      <div className="rounded-[var(--radius-card)] border border-line bg-surface-muted p-4 sm:p-5">
        {/* Search + the mobile filter toggle.
            There is no submit button: typing searches. Enter is still honoured —
            it skips the remaining debounce for anyone who expects it to. */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (timer.current) clearTimeout(timer.current);
            commit(draft, filters);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            {searching || busy ? (
              <Loader2
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 animate-spin text-brand-500"
                aria-hidden
              />
            ) : (
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                aria-hidden
              />
            )}
            <input
              type="search"
              value={draft.q}
              onChange={(e) => setDraft((d) => ({ ...d, q: e.target.value }))}
              placeholder={t("t_search_ph")}
              aria-label={t("t_search_ph")}
              aria-busy={searching || busy}
              className="w-full rounded-[var(--radius-control)] border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none transition-colors focus:border-brand-400"
            />
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[var(--radius-control)] border border-line bg-surface text-ink-secondary lg:hidden"
            aria-label={t("t_dir_filters")}
          >
            <SlidersHorizontal size={16} />
          </button>
        </form>

        {/* Desktop: tier 1 + sort on one wrapping row, tier 2 behind the toggle. */}
        <div className="mt-4 hidden lg:block">
          {/* auto-fit cells rather than flex-wrap: every control keeps the same
              width and the row stays even, so the district picker appearing
              when a city is chosen re-flows tidily instead of stranding one
              control on a line of its own. */}
          <div className="grid items-end gap-3 [grid-template-columns:repeat(auto-fit,minmax(10.5rem,1fr))]">
            {tierOne}
            <button
              type="button"
              onClick={() => setMoreByChoice((v) => !v)}
              aria-expanded={more}
              className={`flex h-[38px] items-center justify-center gap-1.5 self-end rounded-[var(--radius-control)] border px-3 text-sm font-medium transition-colors ${
                more || secondaryActive > 0
                  ? "border-brand-300 bg-brand-50 text-brand-700"
                  : "border-line bg-surface text-ink-secondary hover:border-line-strong"
              }`}
            >
              <SlidersHorizontal size={14} />
              {t("t_more_filters")}
              {secondaryActive > 0 && (
                <span className="grid h-4.5 min-w-4.5 place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                  {secondaryActive}
                </span>
              )}
              <ChevronDown size={13} className={`transition-transform ${more ? "rotate-180" : ""}`} />
            </button>
          </div>
          {more && (
            <div className="mt-3 grid items-end gap-3 border-t border-line pt-3 [grid-template-columns:repeat(auto-fit,minmax(10.5rem,1fr))]">
              {tierTwo}
            </div>
          )}
        </div>

        {/* Mobile sheet: same tiers as stacked sections, and the way out is an
            apply button carrying the live count — the standard mobile pattern,
            because "did tapping that do anything?" is answered by the number. */}
        {open && (
          <div className="mt-4 lg:hidden">
            <div className="grid gap-3 sm:grid-cols-2">{tierOne}</div>
            <div className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-2">{tierTwo}</div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-4 w-full rounded-[var(--radius-control)] bg-brand-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              {[t("t_show_pre"), total ?? "", t("t_show_post")].join(" ").replace(/\s+/g, " ").trim()}
            </button>
          </div>
        )}
      </div>

      {/* What's applied, as removable chips – undoing never means hunting
          through the controls for which one holds the value. */}
      {!isEmpty(filters) && (
        <AppliedChips filters={filters} taxonomy={taxonomy} onRemove={removeFilter} onClear={clearAll} />
      )}
    </div>
  );
}

/**
 * Sorting lives above the results, not in the filter card: it reorders the
 * list rather than narrowing it, and pairing it with the count is where
 * people look for it. Keeping it out of the filter grid also stops it being
 * pushed onto a line of its own when a sixth filter appears.
 */
export function SortSelect({ filters }: { filters: Filters }) {
  const { t } = useI18n();
  const router = useRouter();

  return (
    <label className="flex items-center gap-2">
      <span className="shrink-0 text-sm text-ink-muted">{t("t_sort")}</span>
      <span className="w-[11.5rem]">
        <Picker
          options={Object.entries(SORT_LABELS).map(([value, key]) => ({ slug: value, label: t(key) }))}
          value={filters.sort ?? "premium"}
          onChange={(slug) =>
            router.push(canonicalHref({ ...filters, sort: slug || "premium", page: undefined }))
          }
          label={t("t_sort")}
          allowAny={false}
        />
      </span>
    </label>
  );
}

function AppliedChips({
  filters,
  taxonomy,
  onRemove,
  onClear,
}: {
  filters: Filters;
  taxonomy: Taxonomy;
  onRemove: (patch: Partial<Filters>) => void;
  onClear: () => void;
}) {
  const { t } = useI18n();
  const districts = filters.city ? (taxonomy.districts[filters.city] ?? []) : [];

  const chips: { key: string; label: string; patch: Partial<Filters> }[] = [];

  const facet = (
    key: keyof Filters,
    options: Option[] | undefined,
    extraPatch: Partial<Filters> = {},
  ) => {
    const value = filters[key];
    if (!value) return;
    chips.push({
      key,
      label: labeller(options)(value),
      patch: { [key]: undefined, ...extraPatch },
    });
  };

  facet("subject", taxonomy.subjects);
  facet("program", taxonomy.programs);
  facet("city", taxonomy.cities, { district: undefined });
  facet("district", districts);
  facet("grade", taxonomy.grades);
  facet("language", taxonomy.languages);
  facet("daypart", taxonomy.dayparts);
  facet("mode", taxonomy.modes);

  if (filters.price_min || filters.price_max) {
    const range = [filters.price_min ?? "0", filters.price_max ?? "∞"].join("–");
    chips.push({
      key: "price",
      label: `${range} ${t("t_price_unit_exact")}`,
      patch: { price_min: undefined, price_max: undefined },
    });
  }
  if (filters.q) chips.push({ key: "q", label: `«${filters.q}»`, patch: { q: undefined } });

  if (chips.length === 0) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => onRemove(chip.patch)}
          aria-label={`${t("t_remove_filter")}: ${chip.label}`}
          className="group inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 py-1 pl-3 pr-2 text-xs font-medium text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-100"
        >
          {chip.label}
          <X size={12} className="text-brand-400 transition-colors group-hover:text-brand-700" />
        </button>
      ))}
      <button
        type="button"
        onClick={onClear}
        className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
      >
        {t("t_dir_clear")}
      </button>
    </div>
  );
}

/**
 * One "Qiymət" control instead of two bare number boxes: the button reads as a
 * summary of the range, the popover holds the inputs. Values still flow
 * through the shared debounce, so typing behaves exactly as search does.
 */
function PricePopover({
  min,
  max,
  onChange,
}: {
  min: string;
  max: string;
  onChange: (min: string, max: string) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Compact by design: this button sits in a grid cell alongside four other
  // controls, so it must never wrap to a second line. The unit belongs to the
  // popover's inputs and to the applied chip, both of which have room for it.
  const summary =
    min && max ? `${min}–${max}` : min ? `${min}+` : max ? `≤${max}` : t("t_any");

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t("t_f_price")}
        className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-left text-sm text-ink outline-none transition-colors focus:border-brand-400"
      >
        <span className={`truncate ${min || max ? "" : "text-ink-muted"}`}>{summary}</span>
        <ChevronDown size={14} className={`shrink-0 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("t_f_price")}
          className="absolute left-0 top-full z-30 mt-1 w-64 rounded-[var(--radius-control)] border border-line bg-surface p-3 shadow-lift"
        >
          <div className="flex items-center gap-2">
            <PriceInput value={min} onChange={(v) => onChange(v, max)} label={t("t_f_price_min")} />
            <span className="text-ink-muted">–</span>
            <PriceInput value={max} onChange={(v) => onChange(min, v)} label={t("t_f_price_max")} />
          </div>
          {/* States the filter's semantics where they apply: teachers price in
              different units, so bounds run on the per-hour equivalent. */}
          <p className="mt-2 text-[11px] leading-snug text-ink-muted">{t("t_price_equiv_note")}</p>
        </div>
      )}
    </div>
  );
}

/**
 * OptionSelect pre-filled with the strings every filter here shares, so adding
 * a filter is one element rather than six repeated props.
 */
function Picker({
  options,
  groups,
  value,
  onChange,
  label,
  allowAny = true,
}: {
  options: (Option & { group?: string })[];
  groups?: Option[];
  value: string;
  onChange: (slug: string) => void;
  label: string;
  allowAny?: boolean;
}) {
  const { t } = useI18n();

  return (
    <OptionSelect
      options={options}
      groups={groups}
      value={value}
      onChange={onChange}
      anyLabel={t("t_any")}
      allowAny={allowAny}
      label={label}
      searchPlaceholder={t("t_opt_search_ph")}
      emptyText={t("t_opt_no_match")}
    />
  );
}

/**
 * A price bound, typed rather than picked from fixed steps.
 *
 * The native spinners are hidden: they are tiny, they invite click-stepping
 * through a range that runs to three figures, and they sit where the unit
 * belongs. The unit is shown instead, because a bare "40" in a directory that
 * quotes hourly rates is ambiguous.
 *
 * Anything nonsensical is dropped by normalisePrice when the URL is parsed, so
 * the input does not need to police what is typed while it is being typed.
 */
function PriceInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const { t } = useI18n();

  return (
    <div className="relative flex-1">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="w-full appearance-none rounded-[var(--radius-control)] border border-line bg-surface py-2 pl-3 pr-14 text-sm text-ink outline-none transition-colors focus:border-brand-400 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-ink-muted">
        {t("t_price_unit_exact")}
      </span>
    </div>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">{label}</span>
      {children}
    </label>
  );
}
