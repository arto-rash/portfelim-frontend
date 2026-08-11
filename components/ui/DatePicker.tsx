"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * Date field with our own calendar.
 *
 * <input type="date"> hands the popup to the operating system: a grey Chrome
 * calendar on one machine, a wheel on iOS, a different thing again on Windows.
 * None of it can be styled — not the accent, not the radius, not the type — so
 * a form that otherwise matches the product opens something that plainly does
 * not belong to it.
 *
 * The field stays a real <input>, deliberately. The experience form marks its
 * start date `required` and leans on native constraint validation to block
 * submit, and a readonly control is barred from validation entirely — so the
 * input remains typable and the calendar is an alternative to typing, not a
 * replacement for it. Typing is also simply faster for a date years back,
 * which is most of what this form collects.
 *
 * Values in and out are ISO (yyyy-mm-dd), matching the API; only the display is
 * localised.
 */

type Props = {
  /** ISO yyyy-mm-dd, or "" when unset. */
  value: string;
  onChange: (iso: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  /** ISO bounds; days outside are shown but not selectable. */
  min?: string;
  max?: string;
};

/**
 * Month and weekday names, written out rather than asked of Intl.
 *
 * Intl.DateTimeFormat("az-AZ", { month: "long" }) does not return "Fevral". It
 * returns "M02" — the root-locale fallback — because Azerbaijani month names
 * are missing from the ICU data both in Node and in the browser. Russian and
 * English happen to work, but relying on Intl for one language and a table for
 * another is how you end up shipping "2024 M02" to exactly the audience this
 * product is built for.
 *
 * Written Monday-first, which is the week in all three locales here.
 */
const MONTHS: Record<string, string[]> = {
  az: ["Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun", "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"],
  ru: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

const WEEKDAYS: Record<string, string[]> = {
  az: ["B.e", "Ç.a", "Ç", "C.a", "C", "Ş", "B"],
  ru: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};

function names(lang: string): { months: string[]; weekdays: string[] } {
  return { months: MONTHS[lang] ?? MONTHS.az, weekdays: WEEKDAYS[lang] ?? WEEKDAYS.az };
}

export function DatePicker({ value, onChange, required, disabled, className = "", min, max }: Props) {
  const { t, lang } = useI18n();
  const { months, weekdays } = names(lang);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => startOfMonth(parseIso(value) ?? new Date()));

  /**
   * What is in the box while it is being typed into, and null the rest of the
   * time. The displayed text is otherwise derived straight from `value`, so a
   * change from outside — a form reset, or an edit modal reopening on another
   * row — shows up without a ref or an effect to keep the two in step.
   */
  const [buffer, setBuffer] = useState<string | null>(null);
  const text = buffer ?? toDisplay(value);

  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const gridId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);

    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const selected = parseIso(value);
  const today = startOfDay(new Date());
  const minDate = parseIso(min ?? "");
  const maxDate = parseIso(max ?? "");

  const monthLabel = `${months[view.getMonth()]} ${view.getFullYear()}`;

  /** Six rows of seven, Monday-first, including the neighbouring months' days. */
  const days = useMemo(() => {
    const first = startOfMonth(view);
    const lead = (first.getDay() + 6) % 7; // Sunday=0 -> Monday-first
    const start = new Date(first);
    start.setDate(first.getDate() - lead);

    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);

      return d;
    });
  }, [view]);

  function commitText(raw: string) {
    const parsed = parseTyped(raw);
    // Dropping the buffer is what makes an unparseable entry snap back: the
    // display falls through to `value`, so the box can never show a date the
    // form does not actually hold.
    setBuffer(null);

    if (parsed) {
      onChange(toIso(parsed));
      setView(startOfMonth(parsed));
    } else if (raw.trim() === "") {
      onChange("");
    }
  }

  function pick(day: Date) {
    if (outOfRange(day, minDate, maxDate)) return;
    onChange(toIso(day));
    setBuffer(null);
    setOpen(false);
    inputRef.current?.focus();
  }

  function shiftView(months: number) {
    setView((v) => {
      const next = new Date(v);
      next.setMonth(v.getMonth() + months);

      return next;
    });
  }

  return (
    <div ref={wrapRef} className="relative">
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        required={required}
        disabled={disabled}
        value={text}
        placeholder={displayHint(lang)}
        onChange={(e) => setBuffer(e.target.value)}
        onBlur={(e) => commitText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            // Commit the typed date without submitting the surrounding form.
            e.preventDefault();
            commitText(text);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setView(startOfMonth(parseIso(value) ?? new Date()));
            setOpen(true);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className={`w-full rounded-lg border border-slate-300 py-2 pl-3 pr-10 outline-none focus:border-brand-500 disabled:bg-slate-50 disabled:text-slate-400 ${className}`}
      />

      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpen((v) => !v);
          setView(startOfMonth(parseIso(value) ?? new Date()));
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? gridId : undefined}
        aria-label={t("pick_date")}
        className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-brand-600 disabled:cursor-not-allowed disabled:hover:bg-transparent"
      >
        <CalendarDays size={16} />
      </button>

      {open && !disabled && (
        <div
          id={gridId}
          role="dialog"
          aria-label={monthLabel}
          className="absolute z-30 mt-1 w-[17.5rem] rounded-xl border border-slate-200 bg-white p-3 shadow-lg"
        >
          <div className="flex items-center justify-between">
            <NavButton onClick={() => shiftView(-1)} label="‹">
              <ChevronLeft size={16} />
            </NavButton>
            <span className="text-sm font-semibold capitalize text-slate-800">{monthLabel}</span>
            <NavButton onClick={() => shiftView(1)} label="›">
              <ChevronRight size={16} />
            </NavButton>
          </div>

          <div className="mt-2 grid grid-cols-7 gap-0.5">
            {weekdays.map((w) => (
              <span
                key={w}
                className="grid h-7 place-items-center text-[11px] font-medium uppercase text-slate-400"
              >
                {w}
              </span>
            ))}

            {days.map((day) => {
              const inMonth = day.getMonth() === view.getMonth();
              const isSelected = !!selected && sameDay(day, selected);
              const isToday = sameDay(day, today);
              const blocked = outOfRange(day, minDate, maxDate);

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  disabled={blocked}
                  onClick={() => pick(day)}
                  aria-current={isToday ? "date" : undefined}
                  aria-pressed={isSelected}
                  className={[
                    "grid h-8 place-items-center rounded-md text-sm transition-colors",
                    isSelected
                      ? "bg-brand-600 font-semibold text-white"
                      : blocked
                        ? "cursor-not-allowed text-slate-300"
                        : inMonth
                          ? "text-slate-700 hover:bg-brand-50"
                          : "text-slate-300 hover:bg-slate-50",
                    // Today is outlined rather than filled, so it cannot be
                    // mistaken for the selected day.
                    isToday && !isSelected ? "ring-1 ring-inset ring-brand-400" : "",
                  ].join(" ")}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => pick(today)}
              className="rounded-md px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
            >
              {today.getDate()} {months[today.getMonth()]}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setBuffer(null);
                  setOpen(false);
                }}
                className="rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-slate-50 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NavButton({
  onClick,
  label,
  children,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-7 w-7 place-items-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
    >
      {children}
    </button>
  );
}

// ---- date helpers -------------------------------------------------------
// Everything is built from local Date parts rather than Date.parse, because
// `new Date("2024-03-15")` is parsed as UTC midnight and lands on the 14th for
// anyone west of Greenwich.

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

function outOfRange(day: Date, min: Date | null, max: Date | null): boolean {
  return (!!min && day < startOfDay(min)) || (!!max && day > startOfDay(max));
}

function parseIso(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!m) return null;

  const [, y, mo, d] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d));

  // Rejects 2024-02-31, which Date would roll forward into March.
  return date.getMonth() === Number(mo) - 1 ? date : null;
}

function toIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toDisplay(iso: string): string {
  const d = parseIso(iso);

  return d ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}` : "";
}

function displayHint(lang: string): string {
  return lang === "ru" ? "дд.мм.гггг" : lang === "en" ? "dd.mm.yyyy" : "gg.aa.iiii";
}

/** Accepts 15.03.2024, 15/03/2024, 15-03-2024 and 2024-03-15. */
function parseTyped(raw: string): Date | null {
  const value = raw.trim();
  if (!value) return null;

  const iso = parseIso(value);
  if (iso) return iso;

  const m = /^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/.exec(value);
  if (!m) return null;

  const [, d, mo, y] = m;

  return parseIso(`${y}-${pad(Number(mo))}-${pad(Number(d))}`);
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
