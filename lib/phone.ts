/**
 * Phone number formatting for the contact fields.
 *
 * Deliberately not a full E.164 library. libphonenumber is ~500KB for metadata
 * this product does not need: essentially every number here is Azerbaijani, and
 * the handful that are not only need to be typed, grouped and dialled — not
 * validated against a carrier plan.
 *
 * What is here: the dialling codes plausible for this market, each with the
 * grouping locals actually read. Anything unrecognised still formats, just in
 * generic threes, and is never rejected — a number we cannot classify is far
 * more likely to be a country we did not list than a mistake.
 */

type Country = {
  /** Dialling code, without the +. */
  dial: string;
  /** ISO 3166-1 alpha-2, used to build the flag. */
  iso: string;
  /** Digit grouping after the dialling code. */
  groups: number[];
};

/**
 * Longest dial code wins when matching, so entries do not need a careful order
 * here — but Azerbaijan is first because it is the default and the common case.
 */
const COUNTRIES: Country[] = [
  { dial: "994", iso: "AZ", groups: [2, 3, 2, 2] },
  { dial: "90", iso: "TR", groups: [3, 3, 2, 2] },
  { dial: "7", iso: "RU", groups: [3, 3, 2, 2] },
  { dial: "995", iso: "GE", groups: [3, 2, 2, 2] },
  { dial: "98", iso: "IR", groups: [3, 3, 4] },
  { dial: "380", iso: "UA", groups: [2, 3, 2, 2] },
  { dial: "971", iso: "AE", groups: [2, 3, 4] },
  { dial: "966", iso: "SA", groups: [2, 3, 4] },
  { dial: "44", iso: "GB", groups: [4, 6] },
  { dial: "1", iso: "US", groups: [3, 3, 4] },
  { dial: "49", iso: "DE", groups: [3, 3, 4] },
  { dial: "33", iso: "FR", groups: [1, 2, 2, 2, 2] },
  { dial: "39", iso: "IT", groups: [3, 3, 4] },
  { dial: "48", iso: "PL", groups: [3, 3, 3] },
  { dial: "996", iso: "KG", groups: [3, 3, 3] },
  { dial: "998", iso: "UZ", groups: [2, 3, 2, 2] },
  { dial: "993", iso: "TM", groups: [2, 6] },
  { dial: "992", iso: "TJ", groups: [3, 3, 3] },
  { dial: "374", iso: "AM", groups: [2, 6] },
  { dial: "375", iso: "BY", groups: [2, 3, 2, 2] },
  { dial: "77", iso: "KZ", groups: [3, 3, 2, 2] },
];

/** The market this is built for; prefilled, and erasable like any other text. */
export const DEFAULT_DIAL = "+994";

/**
 * E.164 caps a full international number at 15 digits, dialling code included.
 * Used for codes not in the table below — a number longer than this is not a
 * phone number anywhere on earth.
 */
const E164_MAX_DIGITS = 15;

/** Digits only, with a leading + if the raw input had one. */
function parts(raw: string): { plus: boolean; digits: string } {
  return { plus: raw.trim().startsWith("+"), digits: raw.replace(/\D/g, "") };
}

/** The country whose dial code the digits begin with, longest match first. */
export function countryFor(raw: string): Country | null {
  const { digits } = parts(raw);
  if (!digits) return null;

  return (
    [...COUNTRIES]
      .sort((a, b) => b.dial.length - a.dial.length)
      .find((c) => digits.startsWith(c.dial)) ?? null
  );
}

/**
 * The flag for whatever country code has been typed so far, as an emoji built
 * from regional indicator letters.
 *
 * Returns null when nothing matches yet, so the caller can show a neutral
 * placeholder rather than a wrong flag — guessing here would be worse than
 * showing nothing.
 *
 * Note these render as plain letters ("AZ") on Windows, which has no flag
 * glyphs. That is a downgrade, not a break.
 */
export function flagFor(raw: string): string | null {
  const country = countryFor(raw);
  if (!country) return null;

  return String.fromCodePoint(
    ...[...country.iso].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65),
  );
}

/**
 * Group a number for reading: +994 10 312 06 65.
 *
 * Formats as far as the digits go and no further, so the number stays readable
 * while it is being typed rather than only once complete, and stops accepting
 * digits once the number is complete for its country — see maxDigitsFor.
 */
export function formatPhone(raw: string): string {
  const { plus, digits: typed } = parts(raw);
  if (!typed) return plus ? "+" : "";

  // Anything past a complete number is dropped rather than shown: an Azerbaijani
  // number is twelve digits including the code, and a field that accepts thirty
  // is not a phone field. Truncating here rather than with maxLength on the
  // input covers pasting too, and stays correct as the country changes
  // mid-typing.
  const digits = typed.slice(0, maxDigitsFor(typed));

  const country = countryFor(digits);
  if (!country) {
    // Unknown code: keep it readable in threes.
    return `${plus ? "+" : ""}${(digits.match(/.{1,3}/g) ?? []).join(" ")}`;
  }

  const rest = digits.slice(country.dial.length);
  const chunks: string[] = [];
  let at = 0;

  for (const size of country.groups) {
    if (at >= rest.length) break;
    chunks.push(rest.slice(at, at + size));
    at += size;
  }
  if (at < rest.length) {
    chunks.push(...(rest.slice(at).match(/.{1,3}/g) ?? []));
  }

  return `+${country.dial}${chunks.length ? ` ${chunks.join(" ")}` : ""}`;
}

/**
 * How many digits a complete number for this country has, or null if unknown.
 *
 * Derived from the grouping rather than stored separately: a number that does
 * not fit the grouping would be displayed wrongly anyway, so the two cannot
 * sensibly disagree. For a country whose national numbers genuinely vary in
 * length, the table entry is the cap — extend it there, not here.
 */
export function expectedLength(raw: string): number | null {
  const country = countryFor(raw);

  return country ? country.dial.length + country.groups.reduce((a, b) => a + b, 0) : null;
}

/** The most digits worth keeping for whatever code has been typed so far. */
export function maxDigitsFor(raw: string): number {
  return expectedLength(raw) ?? E164_MAX_DIGITS;
}

/**
 * Whether this is a whole number rather than one still being typed.
 *
 * For a known country that means exactly the expected digit count — an
 * Azerbaijani number is twelve digits including the code, and eleven is not a
 * number anyone can ring. For a code not in the table the best that can be said
 * is that real numbers are between 8 and 15 digits, so anything in that range
 * is accepted: refusing a country we simply did not list would be worse than
 * letting a rare one through.
 *
 * Blank is not incomplete — a field nobody has filled in is a separate
 * question, answered by `required` where it matters.
 */
export function isComplete(raw: string): boolean {
  const { digits } = parts(raw);
  if (!digits) return false;

  const exact = expectedLength(digits);

  return exact === null ? digits.length >= 8 && digits.length <= E164_MAX_DIGITS : digits.length === exact;
}

/** True when there is something typed that is not yet a whole number. */
export function isPartial(raw: string): boolean {
  return raw.replace(/\D/g, "") !== "" && !isComplete(raw);
}
