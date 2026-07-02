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
