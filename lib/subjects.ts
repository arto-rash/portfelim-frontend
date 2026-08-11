/**
 * Capitalise a subject the way the API will store it.
 *
 * A teacher-typed subject is only capitalised server-side, on save. Until then
 * the picker showed it exactly as typed, so "elektronika" sat lowercase next to
 * "Robototexnika" and looked like the capitalisation had failed — when in fact
 * it just had not happened yet. Applying the same rule as it is typed makes the
 * chip show what will actually be stored.
 *
 * This is a deliberate mirror of CustomSubject::capitalise() in the backend.
 * The server remains the authority — this is presentation, and it must not
 * disagree with it. Change one, change the other.
 *
 * Only the first character is touched. Everything after it is left exactly as
 * typed, which is what keeps "3D modelləşdirmə" and "IT dəstək" intact —
 * title-casing would wreck both.
 */
export function capitaliseSubject(value: string): string {
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed === "") return "";

  const first = trimmed.slice(0, 1);
  const rest = trimmed.slice(1);

  // Azerbaijani case is not the Latin default: dotted i upper-cases to İ and
  // dotless ı to I. toLocaleUpperCase("az") gets both right, but the two are
  // spelled out so the rule survives a browser with thin locale data.
  const upper = first === "i" ? "İ" : first === "ı" ? "I" : first.toLocaleUpperCase("az");

  return upper + rest;
}

/**
 * Add a typed subject to the pending list, capitalised, without duplicating one
 * that is already there. Compared case-insensitively so "elektronika" typed
 * twice does not become two entries.
 */
export function addPendingSubject(pending: string[], typed: string): string[] {
  const label = capitaliseSubject(typed);
  if (label === "") return pending;

  const exists = pending.some((p) => p.toLocaleLowerCase("az") === label.toLocaleLowerCase("az"));

  return exists ? pending : [...pending, label];
}
