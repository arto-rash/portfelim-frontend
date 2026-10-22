import { formatNumber } from "./svg";

/**
 * What every astronomy drawing shares: the planets and their numbers, the
 * names a book prints (az/ru/en), and the Moon's lit part as we see it. The
 * backend keeps the same tables (App\Support\Astro).
 */

export type AstroLang = "az" | "ru" | "en";

/** The eight planets, from the Sun: a (AU), T (years), diameter (km), drawing colour. */
export const PLANETS = [
  { id: "mercury", a: 0.387, T: 0.241, d: 4879, color: "#9ca3af" },
  { id: "venus", a: 0.723, T: 0.615, d: 12104, color: "#e8c07d" },
  { id: "earth", a: 1, T: 1, d: 12756, color: "#3b82f6" },
  { id: "mars", a: 1.524, T: 1.881, d: 6792, color: "#dc5b3a" },
  { id: "jupiter", a: 5.203, T: 11.86, d: 142984, color: "#d6a26b" },
  { id: "saturn", a: 9.537, T: 29.45, d: 120536, color: "#e3c98b" },
  { id: "uranus", a: 19.19, T: 84.02, d: 51118, color: "#7dd3e8" },
  { id: "neptune", a: 30.07, T: 164.8, d: 49528, color: "#4f6fe0" },
] as const;

export const SUN_D = 1392700;

const NAMES = {
  az: {
    mercury: "Merkuri", venus: "Venera", earth: "Yer", mars: "Mars", jupiter: "Yupiter", saturn: "Saturn", uranus: "Uran", neptune: "Neptun",
    sun: "Günəş", moon: "Ay", sunlight: "Günəş şüaları", day: "Gündüz", night: "Gecə", equator: "Ekvator",
    polaris: "Qütb ulduzu", uma: "Böyük Ayı", umi: "Kiçik Ayı", cas: "Kassiopeya", north: "Şimal", zenith: "Zenit", horizon: "Üfüq",
    celequator: "Göy ekvatoru", pole: "Dünya qütbü", perihelion: "Perihel", aphelion: "Afel", umbra: "tam kölgə", penumbra: "yarımkölgə",
    solar: "Günəş tutulması", lunar: "Ay tutulması",
  },
  ru: {
    mercury: "Меркурий", venus: "Венера", earth: "Земля", mars: "Марс", jupiter: "Юпитер", saturn: "Сатурн", uranus: "Уран", neptune: "Нептун",
    sun: "Солнце", moon: "Луна", sunlight: "Солнечные лучи", day: "День", night: "Ночь", equator: "Экватор",
    polaris: "Полярная звезда", uma: "Большая Медведица", umi: "Малая Медведица", cas: "Кассиопея", north: "Север", zenith: "Зенит", horizon: "Горизонт",
    celequator: "Небесный экватор", pole: "Полюс мира", perihelion: "Перигелий", aphelion: "Афелий", umbra: "тень", penumbra: "полутень",
    solar: "Солнечное затмение", lunar: "Лунное затмение",
  },
  en: {
    mercury: "Mercury", venus: "Venus", earth: "Earth", mars: "Mars", jupiter: "Jupiter", saturn: "Saturn", uranus: "Uranus", neptune: "Neptune",
    sun: "Sun", moon: "Moon", sunlight: "Sunlight", day: "Day", night: "Night", equator: "Equator",
    polaris: "Polaris", uma: "Ursa Major", umi: "Ursa Minor", cas: "Cassiopeia", north: "North", zenith: "Zenith", horizon: "Horizon",
    celequator: "Celestial equator", pole: "Celestial pole", perihelion: "Perihelion", aphelion: "Aphelion", umbra: "umbra", penumbra: "penumbra",
    solar: "Solar eclipse", lunar: "Lunar eclipse",
  },
} as const;

export type AstroWord = keyof (typeof NAMES)["az"];

/** A name in the figure's language (Azerbaijani when it has none). */
export const astroName = (word: AstroWord, lang: AstroLang | undefined) => (NAMES[lang ?? "az"] ?? NAMES.az)[word];

/** The Moon's phases, position 1 (new, between the Earth and the Sun) to 8, as the books name them. */
export const PHASES: Record<AstroLang, string[]> = {
  az: ["Yeni ay", "Böyüyən aypara", "İlk rüb", "Böyüyən ay", "Tam ay", "Azalan ay", "Son rüb", "Azalan aypara"],
  ru: ["Новолуние", "Растущий серп", "Первая четверть", "Растущая луна", "Полнолуние", "Убывающая луна", "Последняя четверть", "Убывающий серп"],
  en: ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"],
};

/** The Earth's four points on its orbit: the solstices and equinoxes, and the season each begins in the north. */
export const SEASON_DATES: Record<AstroLang, string[]> = {
  az: ["22 iyun", "23 sentyabr", "22 dekabr", "21 mart"],
  ru: ["22 июня", "23 сентября", "22 декабря", "21 марта"],
  en: ["22 June", "23 September", "22 December", "21 March"],
};
export const SEASONS: Record<AstroLang, string[]> = {
  az: ["Yay", "Payız", "Qış", "Yaz"],
  ru: ["Лето", "Осень", "Зима", "Весна"],
  en: ["Summer", "Autumn", "Winter", "Spring"],
};

/** Astronomy's own units, beside the physics ones (units.ts). */
export const ASTRO_UNITS = {
  az: { au: "a.v.", mkm: "mln km", y: "il", h: "saat", east: "ş.u.", west: "q.u." },
  ru: { au: "а. е.", mkm: "млн км", y: "лет", h: "ч", east: "в. д.", west: "з. д." },
  en: { au: "AU", mkm: "million km", y: "years", h: "h", east: "E", west: "W" },
} as const;
export const astroUnits = (lang: AstroLang | undefined) => ASTRO_UNITS[lang ?? "az"] ?? ASTRO_UNITS.az;

export const num = (n: number, places = 3) => formatNumber(Math.round(n * 10 ** places) / 10 ** places);

/** A positive number, or the fallback. */
export const pos = (n: unknown, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : fallback);

/** A finite number, or the fallback. */
export const finite = (n: unknown, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? n : fallback);

/** A longitude as the books write it: 45° ş.u., 75° q.u. */
export function longitude(deg: number, lang: AstroLang | undefined): string {
  const U = astroUnits(lang);
  const d = ((((deg + 180) % 360) + 360) % 360) - 180;
  if (Math.abs(d) < 1e-9 || Math.abs(Math.abs(d) - 180) < 1e-9) return `${num(Math.abs(d))}°`;
  return `${num(Math.abs(d))}° ${d > 0 ? U.east : U.west}`;
}

/**
 * The Moon as we see it at `angle` degrees from the Sun along its orbit (0
 * new, 90 first quarter, 180 full, 270 last quarter), seen from the
 * northern hemisphere: lit on the right while it grows. A dark disc with
 * the lit part over it.
 */
export function moonDisc(cx: number, cy: number, r: number, angle: number, dark = "#374151", lit = "#fde68a", stroke = "#1f2937"): string {
  const th = ((((angle % 360) + 360) % 360) * Math.PI) / 180;
  const waxing = th > 1e-9 && th < Math.PI - 1e-9 ? true : th > Math.PI + 1e-9 ? false : null;
  const parts = [`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${dark}"/>`];
  if (Math.abs(th - Math.PI) < 1e-9) parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${lit}"/>`);
  else if (waxing !== null) {
    const s = waxing ? 1 : -1;
    const xt = s * r * Math.cos(th);
    const rx = Math.abs(xt);
    parts.push(
      `<path d="M${cx} ${cy - r}A${r} ${r} 0 0 ${waxing ? 1 : 0} ${cx} ${cy + r}A${rx.toFixed(2)} ${r} 0 0 ${xt > 0 ? 0 : 1} ${cx} ${cy - r}Z" fill="${lit}"/>`,
    );
  }
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="1.2"/>`);
  return parts.join("");
}

/** The share of the Moon's disc we see lit at that angle from the Sun. */
export const litShare = (angle: number) => (1 - Math.cos((angle * Math.PI) / 180)) / 2;
