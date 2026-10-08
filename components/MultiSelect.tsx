"use client";

import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plus, X } from "lucide-react";

/**
 * Searchable multi-select.
 *
 * Replaces the wall of toggle pills this used to be. Showing the entire
 * vocabulary at once reads as "here are twenty things to consider" when the
 * teacher already knows they want two — and the taxonomy only grows, so the
 * wall gets worse over time while a search field stays the same size.
 *
 * Selected values stay visible as chips: the thing a teacher needs to check at
 * a glance is what they have picked, not what they have not.
 *
 * Options remain listed after selection (ticked) rather than being removed, so
 * the dropdown doubles as a review of the whole set and a mis-tap is undone in
 * the same place it happened.
 */

type Option = { slug: string; label: string; group?: string };

export function MultiSelect({
  options,
  groups,
  selected,
  onChange,
  placeholder,
  emptyText,
  disabled,
  onCreate,
  createLabel,
}: {
  options: Option[];
  /**
   * Section headers, in display order; options carrying a matching `group`
   * render under theirs. Headers only show while the list is unfiltered —
   * once the user types, results come back flat.
   */
  groups?: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  /** Shown when the query matches nothing and creating is not offered. */
  emptyText: string;
  disabled?: boolean;
  /** When given, an unmatched query can be added as a new option. */
  onCreate?: (label: string) => void;
  /** Prefix for the create row, e.g. "Add". */
  createLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);

  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const bySlug = useMemo(() => new Map(options.map((o) => [o.slug, o])), [options]);

  // Accent-insensitive so "olcme" finds "Ölçmə" — Azerbaijani labels are full
  // of diacritics that nobody wants to reach for mid-typing.
  const matches = useMemo(() => {
    const needle = fold(query);

    return needle ? options.filter((o) => fold(o.label).includes(needle)) : options;
  }, [options, query]);

  // A shrinking list must not leave the highlight pointing past the end.
  // Offered only when what was typed is not already an option — comparing
  // folded, so "sahmat" does not offer to create a second "Şahmat".
  const trimmed = query.trim();
  const canCreate =
    !!onCreate && trimmed !== "" && !options.some((o) => fold(o.label) === fold(trimmed));

  // The create row sits at index 0 when present, so the keyboard treats it as
  // just another row rather than a special case.
  const rowCount = matches.length + (canCreate ? 1 : 0);
  const active = rowCount ? Math.min(highlight, rowCount - 1) : -1;

  function pickRow(index: number) {
    if (canCreate && index === 0) {
      onCreate?.(trimmed);
      setQuery("");
      setHighlight(0);
      inputRef.current?.focus();

      return;
    }
    const option = matches[index - (canCreate ? 1 : 0)];
    if (option) toggle(option.slug);
  }

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);

    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function toggle(slug: string) {
    onChange(selected.includes(slug) ? selected.filter((s) => s !== slug) : [...selected, slug]);
    // The query is deliberately cleared: picking one subject is nearly always
    // followed by looking for an unrelated one, not by refining the same search.
    setQuery("");
    setHighlight(0);
    inputRef.current?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);

        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlight((h) => (rowCount ? (h + step + rowCount) % rowCount : 0));
    } else if (event.key === "Enter") {
      // Only swallow Enter when it is actually picking something — otherwise it
      // belongs to the surrounding form.
      if (open && active >= 0) {
        event.preventDefault();
        pickRow(active);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "Backspace" && query === "" && selected.length) {
      onChange(selected.slice(0, -1));
    }
  }

  return (
    <div ref={wrapRef} className="relative mt-1.5">
      <div
        onClick={() => {
          if (!disabled) {
            setOpen(true);
            inputRef.current?.focus();
          }
        }}
        className={`flex w-full flex-wrap items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
          disabled
            ? "border-slate-200 bg-slate-50"
            : open
              ? "border-brand-500 bg-white"
              : "border-slate-300 bg-white"
        }`}
      >
        {selected.map((slug) => (
          <span
            key={slug}
            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 py-1 pl-2.5 pr-1 text-xs font-medium text-white"
          >
            {bySlug.get(slug)?.label ?? slug}
            <button
              type="button"
              disabled={disabled}
              // stopPropagation so removing a chip does not also open the menu.
              onClick={(e) => {
                e.stopPropagation();
                onChange(selected.filter((s) => s !== slug));
              }}
              aria-label={`${bySlug.get(slug)?.label ?? slug} ✕`}
              className="grid h-4 w-4 place-items-center rounded transition-colors hover:bg-white/25"
            >
              <X size={12} />
            </button>
          </span>
        ))}

        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          disabled={disabled}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlight(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={selected.length ? "" : placeholder}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm outline-none disabled:cursor-not-allowed"
        />

        <ChevronDown
          size={16}
          className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable
          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {canCreate && (
            <li
              id={`${listId}-0`}
              role="option"
              aria-selected={false}
              onMouseDown={(e) => {
                e.preventDefault();
                pickRow(0);
              }}
              onMouseEnter={() => setHighlight(0)}
              className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm font-medium text-brand-700 ${
                active === 0 ? "bg-brand-50" : ""
              }`}
            >
              <Plus size={14} className="shrink-0" />
              {createLabel} «{trimmed}»
            </li>
          )}

          {matches.length === 0 && !canCreate && (
            <li className="px-3 py-2 text-sm text-slate-500">{emptyText}</li>
          )}

          {matches.map((option, matchIndex) => {
            const on = selected.includes(option.slug);
            const index = matchIndex + (canCreate ? 1 : 0);
            // A header lands wherever the group changes; matches preserves the
            // taxonomy's grouped order, so this is a boundary check, not a sort.
            const header =
              groups && !query && option.group &&
              (matchIndex === 0 || matches[matchIndex - 1].group !== option.group)
                ? groups.find((g) => g.slug === option.group)?.label
                : undefined;

            return (
              <Fragment key={option.slug}>
              {header && (
                <li
                  role="presentation"
                  className="px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400"
                >
                  {header}
                </li>
              )}
              <li
                id={`${listId}-${index}`}
                role="option"
                aria-selected={on}
                // onMouseDown, not onClick: mousedown fires before the input's
                // blur, so the menu is still mounted when the pick lands.
                onMouseDown={(e) => {
                  e.preventDefault();
                  pickRow(index);
                }}
                onMouseEnter={() => setHighlight(index)}
                className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm ${
                  index === active ? "bg-brand-50" : ""
                } ${on ? "font-medium text-brand-700" : "text-slate-700"}`}
              >
                {option.label}
                {on && <Check size={14} className="shrink-0" />}
              </li>
              </Fragment>
            );
          })}
        </ul>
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
