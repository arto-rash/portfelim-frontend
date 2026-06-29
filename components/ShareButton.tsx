"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiError, type Quiz } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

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
        className="font-medium text-indigo-600 hover:underline"
      >
        {busy ? "…" : t("share")}
      </button>

      {open && quiz && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-slate-900">{t("share_title")}</h2>
            <p className="mt-1 text-sm text-slate-500">{t("share_sub")}</p>

            <label className="mt-4 block text-xs font-medium text-slate-500">{t("link_label")}</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                readOnly
                value={link}
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600"
              />
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(link);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {copied ? t("copied") : t("copy")}
              </button>
            </div>

            <label className="mt-3 block text-xs font-medium text-slate-500">{t("password")}</label>
            <div className="mt-1 rounded-lg bg-slate-50 py-3 text-center">
              <div className="text-2xl font-bold tracking-widest text-slate-900">{quiz.code}</div>
            </div>

            <label className="mt-3 block text-xs font-medium text-slate-500">{t("link_expires")}</label>
            <select
              value={selection}
              onChange={(e) => onSelect(e.target.value)}
              disabled={busy}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              {presets.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
              <option value="custom">{t("expiry_custom")}</option>
            </select>
            {selection === "custom" && (
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="datetime-local"
                  min={minDateTime}
                  value={customDateTime}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
                <button
                  onClick={applyCustom}
                  disabled={!customDateTime}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {t("set_btn")}
                </button>
              </div>
            )}
            <p className="mt-1 text-xs text-slate-400">{busy ? t("updating") : expiryText}</p>

            <div className="mt-4 flex justify-between">
              <Link href="/quizzes" className="text-sm font-medium text-indigo-600 hover:underline">
                {t("view_results")} →
              </Link>
              <button onClick={() => setOpen(false)} className="text-sm text-slate-500 hover:text-slate-900">
                {t("close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
