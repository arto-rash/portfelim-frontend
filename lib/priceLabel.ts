import type { RateUnit } from "@/lib/api";
import type { MessageKey } from "@/lib/i18n";

/**
 * A rate rendered the way its teacher sells it, plus the hourly-equivalent
 * hint that makes different shapes comparable at a glance — the supermarket
 * unit-price pattern applied to lessons:
 *
 *   hour    25 AZN/saat
 *   lesson  40 AZN/dərs · 90 dəq          ≈27 AZN/saat
 *   month   100 AZN/ay · 12 dərs          hər dərs 1 saat · ≈8 AZN/saat
 *
 * A monthly package also says how long each lesson is: without it the hourly
 * figure looks wrong (40 AZN for 8 lessons reads as 5/hour, but 8 two-hour
 * lessons really are 2.5).
 *
 * Mirror of landing/lib/priceLabel.ts, same message keys. The teacher
 * directory and the rate editor's live preview both come through here, so
 * what a teacher sees while typing is exactly what students see.
 *
 * Callers pass a translator because this is a lib file, not a component.
 */

type PriceKey = Extract<
  MessageKey,
  "t_price_unit_exact" | "t_price_unit_lesson" | "t_price_unit_month" | "t_price_min" | "t_price_lessons_short"
  | "t_price_each_lesson" | "t_price_hours"
>;
type PriceT = (key: PriceKey) => string;

/**
 * Structural superset of TeacherRate, so the editor can pass its unsaved
 * draft (strings as typed, hourly computed locally) without a cast.
 */
export type PriceLike = {
  unit: RateUnit;
  price_azn: string | number;
  duration_minutes?: number | string | null;
  lessons_per_month?: number | string | null;
  hourly_azn?: number | string | null;
};

/** "20.00" -> "20", "35.50" -> "35.5". Trailing zeros read as false precision. */
export function formatPrice(value: string | number): string {
  const n = Number(value);

  return Number.isFinite(n) ? String(Number(n.toFixed(2))) : String(value);
}

/** 120 -> "2 saat", 90 -> "90 dəq": whole hours read as hours, anything else in minutes. */
export function lessonLength(minutes: number, t: PriceT): string {
  return minutes % 60 === 0 ? `${minutes / 60} ${t("t_price_hours")}` : `${minutes} ${t("t_price_min")}`;
}

export function priceLabel(rate: PriceLike, t: PriceT): { main: string; hint: string | null } {
  const price = formatPrice(rate.price_azn);
  const hasHourly = rate.hourly_azn !== null && rate.hourly_azn !== undefined && rate.hourly_azn !== "";
  const hourly = hasHourly ? `≈${formatPrice(rate.hourly_azn as string | number)} ${t("t_price_unit_exact")}` : null;

  if (rate.unit === "lesson") {
    return {
      main: `${price} ${t("t_price_unit_lesson")} · ${rate.duration_minutes} ${t("t_price_min")}`,
      hint: hourly,
    };
  }

  if (rate.unit === "month") {
    const minutes = Number(rate.duration_minutes);
    const length = minutes > 0 ? `${t("t_price_each_lesson")} ${lessonLength(minutes, t)}` : null;

    return {
      main: `${price} ${t("t_price_unit_month")} · ${rate.lessons_per_month} ${t("t_price_lessons_short")}`,
      hint: [length, hourly].filter(Boolean).join(" · ") || null,
    };
  }

  return { main: `${price} ${t("t_price_unit_exact")}`, hint: null };
}
