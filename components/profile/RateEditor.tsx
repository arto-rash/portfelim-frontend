"use client";

import { useId, useState } from "react";
import type { RateUnit, TeacherRate, TeachingMode } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { priceLabel } from "@/lib/priceLabel";
import { Chips } from "@/components/ui/Chips";
import { Field } from "@/components/ui/Field";
import { UnitInput } from "@/components/ui/UnitInput";

/**
 * One teaching mode's price, in the unit the teacher actually sells in.
 *
 * Shared between onboarding step 4 and the profile editor so the two can
 * never drift. The card asks in decision order: how you charge (by the hour,
 * per lesson, or a monthly plan), how much, then only what that unit needs —
 * a lesson needs its length, a plan needs the length and how many lessons a
 * month buys. Under the fields sits the exact line students will see on the
 * public card, with the ≈/saat equivalent search compares on, so a teacher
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
/** One to four lessons a week — the shapes almost every monthly plan takes. */
export const LESSONS_PRESETS = [4, 8, 12, 16];

/**
 * A new price starts as a monthly plan (12 lessons of 60 minutes): that is how
 * most tutors here sell, and an hourly price confused teachers who charge by
 * the month. Prices already saved keep their own unit.
 */
export function emptyRateDraft(): RateDraft {
  return { price: "", unit: "month", duration: "60", lessons: "12" };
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

/**
 * "1,5" -> "1.5": digits and one point, two decimals, six integer digits (the
 * server caps at 100000). AZ/RU keyboards and the iOS decimal pad type ",".
 */
function sanitizeDecimal(raw: string): string {
  const s = raw.replace(",", ".").replace(/[^\d.]/g, "");
  const [int = "", ...rest] = s.split(".");
  const intClean = int.replace(/^0+(?=\d)/, "").slice(0, 6);
  if (rest.length === 0) return intClean;

  return `${intClean}.${rest.join("").slice(0, 2)}`;
}

/** Digits only, no leading zeros, three digits at most (300 is the largest legal value). */
function sanitizeInt(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 3);
}

/**
 * Preset chips plus a "Başqa" chip that reveals exactly one input — the
 * donation-form pattern. The revealed box stays open while the teacher types,
 * even when the digits so far happen to equal a preset ("4" on the way to
 * "40"): that preset lights up, the box does not vanish under the cursor.
 */
function PresetOrCustom({
  label,
  ariaLabel,
  presets,
  chipUnit,
  suffix,
  value,
  onChange,
  min,
  max,
  rangeText,
  hint,
}: {
  label: string;
  ariaLabel: string;
  presets: readonly number[];
  /** Appended to every preset chip: "60 dəq", "8 dərs". */
  chipUnit: string;
  /** Pinned inside the custom box: "dəq", "dərs/ay". */
  suffix: string;
  value: string;
  onChange: (v: string) => void;
  min: number;
  max: number;
  /** Doubles as the neutral hint under an empty custom box and the error when out of range. */
  rangeText: string;
  hint?: string;
}) {
  const { t } = useI18n();
  const inputId = useId();
  const isPresetValue = (v: string) => v !== "" && presets.includes(Number(v));
  // A saved custom value opens the box on mount; from then on the box is the
  // teacher's to close by picking a preset, never by emptying it. Focus only
  // follows a click on "Başqa" — a box that opened because a saved value was
  // loaded must not steal focus from the top of the page.
  const [customOpen, setCustomOpen] = useState(() => value !== "" && !isPresetValue(value));
  const [focusCustom, setFocusCustom] = useState(false);

  const n = Number(value);
  const isPreset = isPresetValue(value);
  const showCustom = customOpen || (value !== "" && !isPreset);
  const chipValue = isPreset ? value : showCustom ? "custom" : "";
  const outOfRange = value !== "" && (n < min || n > max);

  const options = [
    ...presets.map((p) => ({ id: String(p), label: `${p} ${chipUnit}` })),
    { id: "custom", label: t("rate_other") },
  ];

  return (
    <Field
      label={label}
      htmlFor={showCustom ? inputId : undefined}
      hint={showCustom && value === "" ? rangeText : hint}
      error={outOfRange ? rangeText : null}
    >
      <div className="mt-1 space-y-2">
        <Chips
          ariaLabel={ariaLabel}
          options={options}
          value={chipValue}
          onChange={(id) => {
            if (id === "custom") {
              onChange("");
              setCustomOpen(true);
              setFocusCustom(true);
            } else {
              onChange(id);
              setCustomOpen(false);
            }
          }}
        />
        {showCustom && (
          <UnitInput
            id={inputId}
            inputMode="numeric"
            autoFocus={focusCustom}
            suffix={suffix}
            invalid={outOfRange}
            aria-label={ariaLabel}
            value={value}
            onChange={(e) => {
              setCustomOpen(true);
              onChange(sanitizeInt(e.target.value));
            }}
            className="w-full sm:max-w-[10rem]"
          />
        )}
      </div>
    </Field>
  );
}

function RateFields({
  draft,
  onChange,
  ariaPrefix,
}: {
  draft: RateDraft;
  onChange: (next: RateDraft) => void;
  ariaPrefix: string;
}) {
  const { t } = useI18n();
  const priceId = useId();

  const unitSuffix: Record<RateUnit, string> = {
    hour: t("azn_per_hour"),
    lesson: t("rate_unit_lesson"),
    month: t("rate_unit_month"),
  };
  // The default (monthly) comes first.
  const unitOptions: { id: RateUnit; label: string }[] = [
    { id: "month", label: t("rate_unit_month_label") },
    { id: "lesson", label: t("rate_unit_lesson_label") },
    { id: "hour", label: t("rate_unit_hour_label") },
  ];

  const switchUnit = (unit: RateUnit) =>
    onChange({
      ...draft,
      unit,
      // Seed the usual starting points the moment they become relevant, but
      // never overwrite something the teacher already typed — flipping units
      // while deciding must not cost them a value. The payload builder drops
      // whatever the chosen unit does not use.
      duration: unit === "hour" ? draft.duration : draft.duration || "60",
      lessons: unit === "month" ? draft.lessons || "12" : draft.lessons,
    });

  const price = Number(draft.price);
  const duration = Number(draft.duration);
  const lessons = Number(draft.lessons);
  const complete =
    price > 0 && (draft.unit === "hour" || duration > 0) && (draft.unit !== "month" || lessons > 0);
  const preview = complete
    ? priceLabel(
        {
          unit: draft.unit,
          price_azn: draft.price,
          duration_minutes: draft.duration,
          lessons_per_month: draft.lessons,
          hourly_azn: hourlyEquivalent(draft),
        },
        t,
      )
    : null;

  return (
    <div className="space-y-4">
      <Field label={t("rate_unit")}>
        <div className="mt-1">
          <Chips
            ariaLabel={`${ariaPrefix}: ${t("rate_unit")}`}
            options={unitOptions}
            value={draft.unit}
            onChange={switchUnit}
          />
        </div>
      </Field>

      <Field label={t("rate_price")} htmlFor={priceId}>
        <UnitInput
          id={priceId}
          inputMode="decimal"
          suffix={unitSuffix[draft.unit]}
          value={draft.price}
          onChange={(e) => onChange({ ...draft, price: sanitizeDecimal(e.target.value) })}
          className="w-full sm:max-w-[14rem]"
        />
      </Field>

      {draft.unit !== "hour" && (
        <PresetOrCustom
          label={t("rate_duration")}
          ariaLabel={`${ariaPrefix}: ${t("rate_duration")}`}
          presets={DURATION_PRESETS}
          chipUnit={t("t_price_min_unit")}
          suffix={t("t_price_min_unit")}
          value={draft.duration}
          onChange={(duration) => onChange({ ...draft, duration })}
          min={15}
          max={300}
          rangeText={t("rate_duration_range")}
        />
      )}

      {draft.unit === "month" && (
        <PresetOrCustom
          label={t("rate_lessons_per_month")}
          ariaLabel={`${ariaPrefix}: ${t("rate_lessons_per_month")}`}
          presets={LESSONS_PRESETS}
          chipUnit={t("rate_lessons_short")}
          suffix={t("rate_lessons_suffix")}
          value={draft.lessons}
          onChange={(lessons) => onChange({ ...draft, lessons })}
          min={1}
          max={60}
          rangeText={t("rate_lessons_range")}
          hint={t("rate_lessons_hint")}
        />
      )}

      {/* The same formatter the directory uses, fed the unsaved draft. */}
      <div className="rounded-[var(--radius-control)] bg-surface-subtle px-3 py-2">
        <p className="text-xs text-ink-muted">{t("rate_preview_title")}</p>
        {preview ? (
          <>
            <p className="mt-0.5 text-sm font-bold text-ink">
              {preview.main}
              {preview.hint && (
                <span className="ml-1.5 text-[11px] font-normal text-ink-muted">{preview.hint}</span>
              )}
            </p>
            {draft.unit !== "hour" && <p className="mt-0.5 text-xs text-ink-muted">{t("rate_equiv_hint")}</p>}
          </>
        ) : (
          <p className="mt-0.5 text-sm text-ink-muted">{t("rate_preview_empty")}</p>
        )}
      </div>
    </div>
  );
}

/**
 * One teaching mode as a card: the checkbox puts the mode on offer, and the
 * rate fields unfold beneath it. `value` null means "not offered"; `onChange`
 * null means the teacher just unticked it.
 */
export function RateModeCard({
  mode,
  value,
  onChange,
}: {
  mode: { slug: string; label: string };
  value: RateDraft | null;
  onChange: (next: RateDraft | null) => void;
}) {
  const id = useId();

  return (
    <div className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5">
      <label htmlFor={id} className="flex cursor-pointer items-center gap-3 text-sm text-ink">
        <input
          id={id}
          type="checkbox"
          checked={value !== null}
          onChange={(e) => onChange(e.target.checked ? emptyRateDraft() : null)}
          className="h-4 w-4 accent-brand-600"
        />
        <span className="font-medium">{mode.label}</span>
      </label>
      {value && (
        <div className="mt-3 border-t border-line pt-3">
          <RateFields draft={value} onChange={onChange} ariaPrefix={mode.label} />
        </div>
      )}
    </div>
  );
}
