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
