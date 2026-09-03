"use client";

import type { RateUnit, TeacherRate, TeachingMode } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

/**
 * One mode's price, in the unit the teacher actually sells in.
 *
 * Shared between onboarding step 4 and the profile editor so the two can
 * never drift. The unit select reveals what the unit needs: a lesson needs
 * its length, an abonement needs the length and how many lessons the month
 * buys. Under the fields, a live preview of exactly what students will see —
 * including the ≈/saat equivalent used for comparisons — so a teacher
 * understands how they'll rank before saving, not after.
 */

export type RateDraft = {
  price: string;
  unit: RateUnit;
  /** Minutes, as typed; "" while unset. */
  duration: string;
  /** Lessons per month, as typed; "" while unset. */
  lessons: string;
};

export const DURATION_PRESETS = [45, 60, 90, 120];

export function emptyRateDraft(): RateDraft {
  return { price: "", unit: "hour", duration: "", lessons: "" };
}

export function draftFromRate(rate: TeacherRate): RateDraft {
  return {
    price: String(Number(rate.price_azn)),
    unit: rate.unit ?? "hour",
    duration: rate.duration_minutes ? String(rate.duration_minutes) : "",
    lessons: rate.lessons_per_month ? String(rate.lessons_per_month) : "",
  };
}

/** The API payload for one mode, or null when the row is not filled in. */
export function draftToPayload(mode: string, d: RateDraft) {
  if (d.price.trim() === "") return null;

  return {
    mode: mode as TeachingMode,
    unit: d.unit,
    price_azn: Number(d.price),
    ...(d.unit !== "hour" ? { duration_minutes: Number(d.duration) || undefined } : {}),
    ...(d.unit === "month" ? { lessons_per_month: Number(d.lessons) || undefined } : {}),
  };
}

/** Mirrors the server's hourly_azn derivation for the live preview. */
function hourlyEquivalent(d: RateDraft): number | null {
  const price = Number(d.price);
  if (!price) return null;
  const dur = Number(d.duration);
  const lessons = Number(d.lessons);
  if (d.unit === "lesson") return dur > 0 ? price / (dur / 60) : null;
  if (d.unit === "month") return dur > 0 && lessons > 0 ? price / ((lessons * dur) / 60) : null;

  return price;
}

const inputCls =
  "rounded-lg border border-line bg-surface px-2 py-1 text-sm outline-none transition-colors focus:border-brand-400 disabled:bg-surface-muted disabled:text-ink-muted";

export function RateFields({
  draft,
  onChange,
  ariaPrefix,
}: {
  draft: RateDraft;
  onChange: (next: RateDraft) => void;
  ariaPrefix: string;
}) {
  const { t } = useI18n();

  const unitLabel: Record<RateUnit, string> = {
    hour: t("azn_per_hour"),
    lesson: t("rate_unit_lesson"),
    month: t("rate_unit_month"),
  };

  const equiv = hourlyEquivalent(draft);
  const needsDuration = draft.unit !== "hour";
  const isCustomDuration =
    draft.duration !== "" && !DURATION_PRESETS.includes(Number(draft.duration));

  return (
    <div className="flex-1 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="0.5"
          value={draft.price}
          onChange={(e) => onChange({ ...draft, price: e.target.value })}
          placeholder="0"
          aria-label={`${ariaPrefix}: ${t("rate_price")}`}
          className={`${inputCls} w-24`}
        />
        <select
          value={draft.unit}
          onChange={(e) => {
            const unit = e.target.value as RateUnit;
            // 60 is the sensible starting point the moment a duration becomes
            // relevant; the teacher adjusts from there rather than from "".
            onChange({
              ...draft,
              unit,
              duration: unit === "hour" ? "" : draft.duration || "60",
            });
          }}
          aria-label={`${ariaPrefix}: ${t("rate_unit")}`}
          className={`${inputCls} py-[5px]`}
        >
          {(Object.keys(unitLabel) as RateUnit[]).map((u) => (
            <option key={u} value={u}>
              {unitLabel[u]}
            </option>
          ))}
        </select>

        {draft.unit === "month" && (
          <label className="flex items-center gap-1.5 text-xs text-ink-muted">
            <input
              type="number"
              min={1}
              max={60}
              value={draft.lessons}
              onChange={(e) => onChange({ ...draft, lessons: e.target.value })}
              placeholder="12"
              aria-label={`${ariaPrefix}: ${t("rate_lessons_per_month")}`}
              className={`${inputCls} w-16`}
            />
            {t("rate_lessons_suffix")}
          </label>
        )}
      </div>

      {needsDuration && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ink-muted">{t("rate_duration")}:</span>
          {DURATION_PRESETS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              onClick={() => onChange({ ...draft, duration: String(minutes) })}
              className={`rounded-full border px-2 py-0.5 text-xs font-medium transition-colors ${
                Number(draft.duration) === minutes
                  ? "border-brand-300 bg-brand-50 text-brand-700"
                  : "border-line bg-surface text-ink-secondary hover:border-line-strong"
              }`}
            >
              {minutes}
            </button>
          ))}
          <input
            type="number"
            min={15}
            max={300}
            value={isCustomDuration ? draft.duration : ""}
            onChange={(e) => onChange({ ...draft, duration: e.target.value })}
            placeholder={t("rate_duration_custom")}
            aria-label={`${ariaPrefix}: ${t("rate_duration")}`}
            className={`${inputCls} w-20 px-2 py-0.5 text-xs`}
          />
          <span className="text-xs text-ink-muted">{t("t_price_min_unit")}</span>
        </div>
      )}

      {equiv !== null && draft.unit !== "hour" && (
        <p className="text-xs text-ink-muted">
          ≈{Number(equiv.toFixed(2))} {t("azn_per_hour")} — {t("rate_equiv_hint")}
        </p>
      )}
    </div>
  );
}
