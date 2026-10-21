/**
 * Units as each language's physics books spell them: Azerbaijani writes kq
 * and sm, Russian кг, см, м/с, Н. A figure without a language uses the SI
 * letters. Every physics drawing (machine, projectile, motion) spells its
 * units from here.
 */

export type UnitLang = "az" | "ru" | "en";

export const UNITS = {
  az: { N: "N", kg: "kq", m: "m", cm: "sm", s: "s", ms: "m/s", ms2: "m/s²", k: "N/m" },
  ru: { N: "Н", kg: "кг", m: "м", cm: "см", s: "с", ms: "м/с", ms2: "м/с²", k: "Н/м" },
  en: { N: "N", kg: "kg", m: "m", cm: "cm", s: "s", ms: "m/s", ms2: "m/s²", k: "N/m" },
} as const;

export type Units = (typeof UNITS)[UnitLang];

export const unitsFor = (lang: UnitLang | undefined): Units => UNITS[lang ?? "en"] ?? UNITS.en;
