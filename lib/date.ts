/** Zero-dependency date helpers for the calendar (Monday-first weeks). */

export function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

export function addDays(d: Date, days: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}

/** Monday of the week containing `d`. */
export function startOfWeek(d: Date): Date {
  const day = d.getDay(); // 0=Sun … 6=Sat
  return startOfDay(addDays(d, day === 0 ? -6 : 1 - day));
}

/** 6x7 grid of days covering the month view (Monday-first). */
export function monthMatrix(year: number, month: number): Date[][] {
  const first = startOfWeek(new Date(year, month, 1));
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(first, week * 7 + day)),
  );
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

export function fmtTime(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** Local-time value for <input type="datetime-local">. */
export function toLocalInput(d: Date): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** date-only value for <input type="date">. */
export function toDateInput(d: Date): string {
  return toLocalInput(d).slice(0, 10);
}

// ---- Localised date formatting ------------------------------------------
// Chromium's ICU ships incomplete Azerbaijani calendar data (month renders as
// "M07", weekday falls back to English), so for `az` we format from explicit
// names. `ru`/`en` format correctly via Intl, so we delegate to it there.
const AZ_MONTHS_LONG = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun", "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];
const AZ_MONTHS_SHORT = ["Yan", "Fev", "Mar", "Apr", "May", "İyn", "İyl", "Avq", "Sen", "Okt", "Noy", "Dek"];
const AZ_WEEKDAYS_LONG = ["Bazar", "Bazar ertəsi", "Çərşənbə axşamı", "Çərşənbə", "Cümə axşamı", "Cümə", "Şənbə"];
const AZ_WEEKDAYS_SHORT = ["Baz", "B.e", "Ç.a", "Çər", "C.a", "Cüm", "Şən"];

type DateParts = {
  weekday?: "short" | "long";
  day?: "numeric";
  month?: "short" | "long";
  year?: "numeric";
};

/** Locale-aware date formatter that renders `az` correctly regardless of ICU. */
export function fmtDate(d: Date, lang: string, opts: DateParts): string {
  if (lang !== "az") return d.toLocaleDateString(lang, opts);

  const weekday = opts.weekday
    ? (opts.weekday === "long" ? AZ_WEEKDAYS_LONG : AZ_WEEKDAYS_SHORT)[d.getDay()]
    : "";

  const rest: string[] = [];
  if (opts.day) rest.push(String(d.getDate()));
  if (opts.month) rest.push((opts.month === "long" ? AZ_MONTHS_LONG : AZ_MONTHS_SHORT)[d.getMonth()]);
  if (opts.year) rest.push(String(d.getFullYear()));
  const tail = rest.join(" ");

  return weekday && tail ? `${weekday}, ${tail}` : weekday || tail;
}

// ---- Baku business time ---------------------------------------------------
// The API sends UTC instants; the business runs on Azerbaijan time (UTC+4, no
// DST). Admin and analytics screens read in Baku time whatever zone the
// viewer's device is in, so "today", a picked date and a payment's day mean
// the same thing the server means (backend App\Support\LocalTime).
export const BAKU_TZ = "Asia/Baku";

const bakuDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: BAKU_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The Baku calendar day (Y-m-d) an instant falls on. */
export function bakuDay(at: Date | string): string {
  const parts = bakuDayFormat.formatToParts(typeof at === "string" ? new Date(at) : at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Today's date (Y-m-d) in Baku. */
export function bakuToday(now: Date = new Date()): string {
  return bakuDay(now);
}

/** A Y-m-d day as a local-midnight Date, for formatting — `new Date("2026-10-12")` is UTC midnight and shows the 11th west of Greenwich. */
export function dayToDate(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Y-m-d plus `days`, as a Y-m-d — pure calendar arithmetic, no zone involved. */
export function addDaysToDay(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** First day of the month `offset` months from the month of `day` (Y-m-d). */
export function monthStartOfDay(day: string, offset = 0): string {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 10);
}

/** An instant's date in Baku, e.g. "12.10.2026". */
export function fmtBakuDate(iso: string, lang: string): string {
  return new Date(iso).toLocaleDateString(lang, { timeZone: BAKU_TZ });
}

/** An instant's date and time in Baku, e.g. "12.10.2026, 01:30:00". */
export function fmtBakuDateTime(iso: string, lang: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Date(iso).toLocaleString(lang, { ...opts, timeZone: BAKU_TZ });
}
