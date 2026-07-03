"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { api, ApiError, type Quiz } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";

export function ShareButton({ groupId }: { groupId: string }) {
  const { t } = useI18n();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selection, setSelection] = useState("60"); // preset minutes, "never", or "custom"
  const [customDateTime, setCustomDateTime] = useState("");

  const presets = [
    { value: "60", label: t("expiry_1h") },
    { value: "180", label: t("expiry_3h") },
    { value: "1440", label: t("expiry_1d") },
    { value: "10080", label: t("expiry_1w") },
    { value: "never", label: t("expiry_never") },
  ];

  async function share(expiry: { minutes?: number | null; at?: string | null }) {
    setBusy(true);
    try {
      const q = await api.shareGroup(groupId, expiry);
      setQuiz(q);
      setOpen(true);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Could not share.");
    } finally {
      setBusy(false);
    }
  }

  function onSelect(value: string) {
    setSelection(value);
    if (value === "custom") return;
    share({ minutes: value === "never" ? null : Number(value) });
  }

  function applyCustom() {
    if (!customDateTime) return;
    share({ at: new Date(customDateTime).toISOString() });
  }

  const link = quiz && typeof window !== "undefined" ? `${window.location.origin}/quiz/${quiz.id}` : "";
  const expiryText = quiz?.expires_at
    ? `${t("expires_prefix")} ${new Date(quiz.expires_at).toLocaleString()}`
    : t("never_expires");
  const minDateTime = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  return (
    <>
      <button
        onClick={() => share({ minutes: 60 })}
        disabled={busy}
        className="font-medium text-brand-600 hover:underline"
      >
        {busy ? "…" : t("share")}
      </button>

      <Modal open={open && quiz !== null} onClose={() => setOpen(false)} title={t("share_title")}>
        {quiz && (
          <>
            <p className="text-sm text-ink-muted">{t("share_sub")}</p>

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

            <label className="mt-3 block text-xs font-medium text-ink-muted">{t("password")}</label>
            <div className="mt-1 rounded-[var(--radius-control)] bg-surface-subtle py-3 text-center">
              <div className="font-display text-2xl font-bold tracking-widest text-ink">{quiz.code}</div>
            </div>

            <div className="mt-3">
              <Field label={t("link_expires")} hint={busy ? t("updating") : expiryText}>
                <Select value={selection} onChange={(e) => onSelect(e.target.value)} disabled={busy}>
                  {presets.map((preset) => (
                    <option key={preset.value} value={preset.value}>
                      {preset.label}
                    </option>
                  ))}
                  <option value="custom">{t("expiry_custom")}</option>
                </Select>
              </Field>
            </div>
            {selection === "custom" && (
              <div className="mt-2 flex items-center gap-2">
                <Input
                  type="datetime-local"
                  min={minDateTime}
                  value={customDateTime}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                  className="mt-0 flex-1"
                />
                <Button variant="secondary" size="sm" onClick={applyCustom} disabled={!customDateTime}>
                  {t("set_btn")}
                </Button>
              </div>
            )}

            <div className="mt-4 flex items-center justify-between">
              <Link href="/quizzes" className="text-sm font-medium text-brand-600 hover:underline">
                {t("view_results")} <ChevronRight size={14} className="inline align-[-0.2em]" />
              </Link>
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                {t("close")}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
