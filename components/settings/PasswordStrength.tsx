"use client";

import { useI18n } from "@/lib/i18n";

/** Heuristic 4-level strength meter (length + character classes). */
export function passwordScore(password: string): number {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password) && /[^a-zA-Z0-9]/.test(password)) score++;
  return Math.min(score, 4);
}

const COLORS = ["", "bg-danger", "bg-warning", "bg-info", "bg-success"];

export function PasswordStrength({ password }: { password: string }) {
  const { t } = useI18n();
  const score = passwordScore(password);
  const labels = ["", t("pw_weak"), t("pw_fair"), t("pw_good"), t("pw_strong")];

  if (!password) return null;

  return (
    <div className="mt-2">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((level) => (
          <span
            key={level}
            className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
              score >= level ? COLORS[score] : "bg-surface-subtle"
            }`}
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-ink-muted">{labels[score]}</p>
    </div>
  );
}
