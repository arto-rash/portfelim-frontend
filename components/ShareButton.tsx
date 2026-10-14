"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError, FAIR_PLAY, type Classroom, type FairPlayKey, type Quiz } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";

/**
 * Share/assign an exam group: to a class (members only, no password by
 * default) or as a public link (password by default). One share per audience
 * — the backend is idempotent, so every settings change just re-shares.
 */
export function ShareButton({
  groupId,
  hasOpenQuestions = false,
  className = "font-medium text-brand-600 hover:underline",
  icon,
}: {
  groupId: string;
  hasOpenQuestions?: boolean;
  /** The trigger's look (a link-like text by default). */
  className?: string;
  icon?: React.ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [classes, setClasses] = useState<Classroom[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // Form state — resent in full on every change (idempotent per audience).
  const [audience, setAudience] = useState<string>("link"); // "link" | classroom id
  const [passwordRequired, setPasswordRequired] = useState<boolean | null>(null); // null = backend default
  const [showResults, setShowResults] = useState(true);
  // null = "don't change" — so re-sharing on modal open never resets a teacher's
  // saved choice (the backend only overwrites ai_grading when sent non-null).
  const [aiGrading, setAiGrading] = useState<boolean | null>(null);
  const [expirySelection, setExpirySelection] = useState("60");
  const [customExpiry, setCustomExpiry] = useState("");
  const [opensSelection, setOpensSelection] = useState<"now" | "custom">("now");
  const [customOpens, setCustomOpens] = useState("");
  const [durationSelection, setDurationSelection] = useState("none"); // minutes | "none"

  useEffect(() => {
    if (FEATURES.classes && open && classes === null) {
      api.classrooms().then(setClasses).catch(() => setClasses([]));
    }
  }, [open, classes]);

  async function share(overrides: {
    audience?: string;
    passwordRequired?: boolean | null;
    showResults?: boolean;
    aiGrading?: boolean | null;
    expirySelection?: string;
    customExpiry?: string;
    opensSelection?: "now" | "custom";
    customOpens?: string;
    durationSelection?: string;
    /** A fair-play switch just flipped; the others stay as saved. */
    fair?: Partial<Record<FairPlayKey, boolean>>;
  } = {}) {
    const aud = overrides.audience ?? audience;
    const pw = overrides.passwordRequired !== undefined ? overrides.passwordRequired : passwordRequired;
    const results = overrides.showResults ?? showResults;
    const ai = overrides.aiGrading !== undefined ? overrides.aiGrading : aiGrading;
    const expiry = overrides.expirySelection ?? expirySelection;
    const expiryAt = overrides.customExpiry ?? customExpiry;
    const opens = overrides.opensSelection ?? opensSelection;
    const opensAt = overrides.customOpens ?? customOpens;
    const duration = overrides.durationSelection ?? durationSelection;

    setBusy(true);
    try {
      const q = await api.shareGroup(groupId, {
        classroom_id: aud === "link" ? null : Number(aud),
        expires_in_minutes: expiry === "never" || expiry === "custom" ? null : Number(expiry),
        expires_at: expiry === "custom" && expiryAt ? new Date(expiryAt).toISOString() : null,
        opens_at: opens === "custom" && opensAt ? new Date(opensAt).toISOString() : null,
        duration_minutes: duration === "none" ? null : Number(duration),
        password_required: pw,
        show_results: results,
        ai_grading: ai,
        ...overrides.fair,
      });
      setQuiz(q);
      // Mirror the server's resolved state so the toggles show reality.
      setPasswordRequired(q.password_required ?? null);
      setShowResults(q.show_results ?? true);
      setAiGrading(q.ai_grading ?? false);
      setDurationSelection(q.duration_minutes ? String(q.duration_minutes) : "none");
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Could not share.");
    } finally {
      setBusy(false);
    }
  }

  function openModal() {
    setOpen(true);
    if (!quiz) share();
  }

  function onAudienceChange(value: string) {
    setAudience(value);
    // Reset the password default for the new audience (backend decides).
    setPasswordRequired(null);
    share({ audience: value, passwordRequired: null });
  }

  const link = quiz && typeof window !== "undefined" ? `${window.location.origin}/quiz/${quiz.id}` : "";
  const expiryText = quiz?.expires_at
    ? `${t("expires_prefix")} ${new Date(quiz.expires_at).toLocaleString()}`
    : t("never_expires");
  const minDateTime = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  const presets = [
    { value: "60", label: t("expiry_1h") },
    { value: "180", label: t("expiry_3h") },
    { value: "1440", label: t("expiry_1d") },
    { value: "10080", label: t("expiry_1w") },
    { value: "never", label: t("expiry_never") },
  ];

  return (
    <>
      <button onClick={openModal} disabled={busy} className={className}>
        {icon}
        {busy && !open ? "…" : t("share")}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={t("share_title")}>
        {quiz ? (
          <>
            {/* Audience — class shares only exist while classes are enabled */}
            {FEATURES.classes && (
              <>
                <Field label={t("share_audience")}>
                  <Select value={audience} onChange={(e) => onAudienceChange(e.target.value)} disabled={busy}>
                    <option value="link">{t("audience_link")}</option>
                    {(classes ?? []).map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {t("audience_class")}: {c.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                {audience !== "link" && (
                  <p className="mt-1 text-xs text-ink-muted">{t("audience_class_hint")}</p>
                )}
              </>
            )}

            {/* Link */}
            <label className="mt-4 block text-xs font-medium text-ink-muted">{t("link_label")}</label>
            <div className="mt-1 flex items-center gap-2">
              <Input readOnly value={link} className="mt-0 flex-1 text-xs" />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  navigator.clipboard?.writeText(link);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? t("copied") : t("copy")}
              </Button>
            </div>

            {/* Password */}
            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm text-ink-secondary">{t("password_toggle")}</span>
              <Switch
                checked={quiz.password_required ?? true}
                onChange={(checked) => {
                  setPasswordRequired(checked);
                  share({ passwordRequired: checked });
                }}
                disabled={busy}
              />
            </div>
            {quiz.password_required && (
              <div className="mt-2 rounded-[var(--radius-control)] bg-surface-subtle py-3 text-center">
                <div className="font-display text-2xl font-bold tracking-widest text-ink">{quiz.code}</div>
              </div>
            )}

            {/* Schedule */}
            <div className="mt-4">
              <Field
                label={t("opens_label")}
                hint={quiz.opens_at ? `${t("opens_prefix")} ${new Date(quiz.opens_at).toLocaleString()}` : undefined}
              >
                <Select
                  value={opensSelection}
                  onChange={(e) => {
                    const v = e.target.value as "now" | "custom";
                    setOpensSelection(v);
                    if (v === "now") share({ opensSelection: "now" });
                  }}
                  disabled={busy}
                >
                  <option value="now">{t("opens_now")}</option>
                  <option value="custom">{t("opens_scheduled")}</option>
                </Select>
              </Field>
              {opensSelection === "custom" && (
                <div className="mt-2 flex items-center gap-2">
                  <Input
                    type="datetime-local"
                    min={minDateTime}
                    value={customOpens}
                    onChange={(e) => setCustomOpens(e.target.value)}
                    className="mt-0 flex-1"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => share({ opensSelection: "custom" })}
                    disabled={!customOpens}
                  >
                    {t("set_btn")}
                  </Button>
                </div>
              )}
            </div>

            {/* Expiry */}
            <div className="mt-3">
              <Field label={t("link_expires")} hint={busy ? t("updating") : expiryText}>
                <Select
                  value={expirySelection}
                  onChange={(e) => {
                    const v = e.target.value;
                    setExpirySelection(v);
                    if (v !== "custom") share({ expirySelection: v });
                  }}
                  disabled={busy}
                >
                  {presets.map((preset) => (
                    <option key={preset.value} value={preset.value}>
                      {preset.label}
                    </option>
                  ))}
                  <option value="custom">{t("expiry_custom")}</option>
                </Select>
              </Field>
            </div>
            {expirySelection === "custom" && (
              <div className="mt-2 flex items-center gap-2">
                <Input
                  type="datetime-local"
                  min={minDateTime}
                  value={customExpiry}
                  onChange={(e) => setCustomExpiry(e.target.value)}
                  className="mt-0 flex-1"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => share({ expirySelection: "custom" })}
                  disabled={!customExpiry}
                >
                  {t("set_btn")}
                </Button>
              </div>
            )}

            {/* Time limit per attempt */}
            <div className="mt-3">
              <Field label={t("duration_label")} hint={t("duration_hint")}>
                <Select
                  value={durationSelection}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDurationSelection(v);
                    share({ durationSelection: v });
                  }}
                  disabled={busy}
                >
                  <option value="none">{t("duration_none")}</option>
                  {[10, 15, 20, 30, 45, 60, 90, 120, 180].map((m) => (
                    <option key={m} value={String(m)}>
                      {m} {t("duration_minutes_suffix")}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {/* Results visibility */}
            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm text-ink-secondary">{t("show_results_toggle")}</span>
              <Switch
                checked={quiz.show_results ?? true}
                onChange={(checked) => {
                  setShowResults(checked);
                  share({ showResults: checked });
                }}
                disabled={busy}
              />
            </div>

            {/* Fair writing: folded to one line saying what is on; the defaults already do the sensible thing. */}
            <details className="mt-5 border-t border-line pt-3">
              <summary className="cursor-pointer list-none text-sm text-ink-secondary">
                <span className="font-medium text-ink">{t("fair_title")}</span>
                <span className="ml-2 text-xs text-ink-muted">
                  {FAIR_PLAY.filter((k) => quiz[k]).map((k) => t(`fair_${k}`)).join(" · ") || t("fair_none_on")}
                </span>
                <span className="ml-1 text-xs text-brand-600">{t("fair_change")}</span>
              </summary>
              {FAIR_PLAY.map((key) => (
                <div key={key} className="mt-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm text-ink-secondary">{t(`fair_${key}`)}</div>
                    <div className="text-xs text-ink-muted">{t(`fair_${key}_hint`)}</div>
                  </div>
                  <Switch checked={quiz[key] ?? false} onChange={(checked) => share({ fair: { [key]: checked } })} disabled={busy} />
                </div>
              ))}
              <p className="mt-3 text-xs text-ink-muted">{t("fair_note")}</p>
            </details>

            {/* AI grading (only meaningful with open questions) */}
            {hasOpenQuestions && (
              <div className="mt-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm text-ink-secondary">{t("ai_grading_toggle")}</div>
                  <div className="text-xs text-ink-muted">{t("ai_grading_hint")}</div>
                </div>
                <Switch
                  checked={quiz.ai_grading ?? false}
                  onChange={(checked) => {
                    setAiGrading(checked);
                    share({ aiGrading: checked });
                  }}
                  disabled={busy}
                />
              </div>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-line pt-3">
              <Link
                href={quiz.kind === "homework" ? "/homework?tab=shared" : "/exams?tab=shared"}
                className="text-sm font-medium text-brand-600 hover:underline"
              >
                {t("view_results")} <ChevronRight size={14} className="inline align-[-0.2em]" />
              </Link>
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                {t("close")}
              </Button>
            </div>
          </>
        ) : (
          <p className="py-8 text-center text-sm text-ink-muted">…</p>
        )}
      </Modal>
    </>
  );
}
