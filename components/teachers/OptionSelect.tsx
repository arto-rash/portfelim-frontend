"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import type { TaxonomyOption as Option } from "@/lib/api";

type GroupedOption = Option & { group?: string };

/**
 * Single-select that you can type into.
 *
 * A native <select> cannot be searched — on a 25-city list that means scrolling
 * a dropdown hunting for "Mingəçevir". This keeps the one-choice semantics and
 * adds a filter field.
 *
 * The search box only appears once the list is long enough to need it
 * (SEARCH_THRESHOLD). A four-option "sort by" dropdown with a search field in
 * it looks broken, and typing to find one of four things is slower than reading
 * them. Every control still looks identical either way — the box appears, the
 * chrome does not change.
 *
 * Matching is accent-insensitive, so "mingecevir" finds "Mingəçevir" and
 * "olcme" finds "Ölçmə". Azerbaijani labels are full of diacritics that nobody
 * wants to reach for mid-search.
 */

const SEARCH_THRESHOLD = 8;

export function OptionSelect({
  options,
  groups,
  value,
  onChange,
  anyLabel,
  allowAny = true,
  label,
  searchPlaceholder,
  emptyText,
  className = "",
}: {
  options: GroupedOption[];
  /**
   * Section headers, in display order. When given, options carrying a matching
   * `group` render under that header — but only while the list is unfiltered:
   * once the visitor types, results come back flat, because headers between
   * three surviving matches are noise, not orientation.
   */
  groups?: Option[];
  /** "" means no choice — rendered as anyLabel. */
  value: string;
  onChange: (slug: string) => void;
  anyLabel: string;
  /**
   * Whether the "any" row is offered. Filters clear to nothing, so they need
   * it; a sort always has a value, and offering "Hamısı" there invites a
   * choice that means nothing.
   */
  allowAny?: boolean;
  /** Accessible name; the field's visible label lives outside this component. */
  label: string;
  searchPlaceholder: string;
  emptyText: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);

  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const searchable = options.length >= SEARCH_THRESHOLD;

  // The "any" entry is a real row so that clearing is reachable by keyboard and
  // does not need separate handling.
  const rows = useMemo<GroupedOption[]>(
    () => (allowAny ? [{ slug: "", label: anyLabel }, ...options] : [...options]),
    [options, anyLabel, allowAny],
  );

  const matches = useMemo(() => {
    const needle = fold(query);

    return needle ? rows.filter((o) => fold(o.label).includes(needle)) : rows;
  }, [rows, query]);

  const active = matches.length ? Math.min(highlight, matches.length - 1) : -1;
  const current = rows.find((o) => o.slug === value) ?? rows[0];

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);

    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Focus goes to the search field when there is one, so typing works straight
  // away rather than after a second click.
  useEffect(() => {
    if (open && searchable) searchRef.current?.focus();
  }, [open, searchable]);

  function choose(slug: string) {
    onChange(slug);
    setOpen(false);
    setQuery("");
    setHighlight(0);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);

        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlight((h) => (matches.length ? (h + step + matches.length) % matches.length : 0));
    } else if (event.key === "Enter" || (event.key === " " && !open)) {
      event.preventDefault();
      if (open && active >= 0) choose(matches[active].slug);
      else setOpen(true);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  function renderRow(option: GroupedOption, index: number) {
    const on = option.slug === value;

    return (
      <li
        key={option.slug || "__any"}
        role="option"
        aria-selected={on}
        // mousedown, not click: it fires before the search input's
        // blur, so the menu is still mounted when the pick lands.
        onMouseDown={(e) => {
          e.preventDefault();
          choose(option.slug);
        }}
        onMouseEnter={() => setHighlight(index)}
        className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm ${
          index === active ? "bg-brand-50" : ""
        } ${on ? "font-medium text-brand-700" : "text-ink"} ${
          option.slug ? "" : "text-ink-muted"
        }`}
      >
        {option.label}
        {on && <Check size={14} className="shrink-0" />}
      </li>
    );
  }

  /**
   * Headers interleaved with rows, with each row keeping its index in
   * `matches` — the keyboard model never sees the headers, so arrows and
   * Enter work identically grouped or flat.
   */
  function renderGrouped(list: GroupedOption[], sections: Option[]) {
    const indexOf = new Map(list.map((o, i) => [o.slug, i]));
    const out: React.ReactNode[] = [];

    // The "any" row stays first, outside every section.
    const any = list.find((o) => o.slug === "");
    if (any) out.push(renderRow(any, indexOf.get("") ?? 0));

    for (const section of sections) {
      const members = list.filter((o) => o.group === section.slug);
      if (members.length === 0) continue;
      out.push(
        <li
          key={`__group-${section.slug}`}
          role="presentation"
          className="px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted"
        >
          {section.label}
        </li>,
      );
      for (const option of members) {
        out.push(renderRow(option, indexOf.get(option.slug) ?? 0));
      }
    }

    return out;
  }

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onKeyDown}
        className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-left text-sm text-ink outline-none transition-colors focus:border-brand-400"
      >
        <span className={`truncate ${value ? "" : "text-ink-muted"}`}>{current.label}</span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-[var(--radius-control)] border border-line bg-surface shadow-lg">
          {searchable && (
            <div className="relative border-b border-line">
              <Search
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
                aria-hidden
              />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlight(0);
                }}
                onKeyDown={onKeyDown}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-controls={listId}
                className="w-full bg-transparent py-2 pl-8 pr-2 text-sm text-ink outline-none"
              />
            </div>
          )}

          <ul id={listId} role="listbox" aria-label={label} className="max-h-60 overflow-auto py-1">
            {matches.length === 0 && (
              <li className="px-3 py-2 text-sm text-ink-muted">{emptyText}</li>
            )}

            {groups && !query
              ? renderGrouped(matches, groups)
              : matches.map((option, index) => renderRow(option, index))}
          </ul>
        </div>
      )}
    </div>
  );
}

/**
 * Lowercase and strip diacritics, so search ignores both case and accents.
 * "ə" and "ı" are letters of their own, not accented ones — Unicode has
 * nothing to strip from them — so they are mapped by hand: "semkir" finds
 * "Şəmkir", "sumqayit" finds "Sumqayıt".
 */
function fold(value: string): string {
  return value
    .toLocaleLowerCase("az")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ə/g, "e")
    .replace(/ı/g, "i");
}
