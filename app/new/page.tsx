"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError, type Resource } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/RequireAuth";

const LANGUAGES = ["Azerbaijani", "Russian", "English", "Turkish", "Arabic", "French", "German", "Spanish"];
const AUTO = "auto";
const OTHER = "__other__";

function NewExam() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { t } = useI18n();

  const [title, setTitle] = useState("");
  const [langChoice, setLangChoice] = useState(AUTO);
  const [customLang, setCustomLang] = useState("");
  const language = (langChoice === OTHER ? customLang : langChoice).trim();
  const [numMcq, setNumMcq] = useState<number | "">(5);
  const [numOpen, setNumOpen] = useState<number | "">(3);
  const [numVariants, setNumVariants] = useState<number | "">(1);
  const [instructions, setInstructions] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    api.listResources().then(setResources).catch(() => {});
  }, []);

  const mcq = numMcq === "" ? 0 : numMcq;
  const open = numOpen === "" ? 0 : numOpen;
  const variants = numVariants === "" ? 1 : numVariants;
  const perVariant = Math.max(1, mcq + open);
  const cost = perVariant * variants;
  const notEnough = (user?.credits ?? 0) < cost;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mcq + open < 1) {
      setError("Request at least one question.");
      return;
    }

    if (langChoice === OTHER && !customLang.trim()) {
      setError("Please specify the language.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("language", language);
      fd.append("num_mcq", String(mcq));
      fd.append("num_open", String(open));
      if (instructions) fd.append("instructions", instructions);
      fd.append("num_variants", String(variants));
      files.forEach((f) => fd.append("files[]", f));
      selectedIds.forEach((id) => fd.append("document_ids[]", String(id)));

      await api.createSet(fd);
      await refresh();
      router.push("/dashboard"); // generation runs in the background; status shows there
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setError(Object.values(err.errors).flat().join(" "));
      } else {
        setError(err instanceof ApiError ? err.message : "Generation failed. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">{t("new_exam")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("new_exam_sub")}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

        <div>
          <label className="block text-sm font-medium text-slate-700">{t("exam_title")}</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Biology — Chapter 4 Quiz"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">{t("test_language")}</label>
          <select
            value={langChoice}
            onChange={(e) => setLangChoice(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-500"
          >
            <option value={AUTO}>{t("auto_detect")}</option>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
            <option value={OTHER}>{t("other_lang")}</option>
          </select>
          {langChoice === OTHER && (
            <input
              type="text"
              required
              value={customLang}
              onChange={(e) => setCustomLang(e.target.value)}
              placeholder={t("specify_language")}
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
            />
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">{t("mcq_count")}</label>
            <input
              type="number"
              min={0}
              max={50}
              value={numMcq}
              onChange={(e) => setNumMcq(e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value))))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">{t("open_count")}</label>
            <input
              type="number"
              min={0}
              max={50}
              value={numOpen}
              onChange={(e) => setNumOpen(e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value))))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            {t("num_variants")} <span className="font-normal text-slate-400">({t("num_variants_hint")})</span>
          </label>
          <input
            type="number"
            min={1}
            max={10}
            value={numVariants}
            onChange={(e) =>
              setNumVariants(e.target.value === "" ? "" : Math.min(10, Math.max(1, Math.floor(Number(e.target.value)))))
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
          />
          {variants > 1 && (
            <p className="mt-1 text-xs text-slate-400">
              Creates Variant 1…{variants}. Cost is charged per variant.
            </p>
          )}
        </div>

        {resources.length > 0 && (
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-slate-700">{t("choose_resources")}</label>
              <Link href="/resources" className="text-xs text-indigo-600 hover:underline">
                {t("manage")}
              </Link>
            </div>
            <div className="mt-1 max-h-44 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {resources.map((r) => (
                <label
                  key={r.id}
                  className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(r.id)}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id),
                      )
                    }
                    className="h-4 w-4 accent-indigo-600"
                  />
                  <span className="truncate text-slate-700">{r.title || r.original_name}</span>
                  {r.is_global && (
                    <span className="rounded bg-amber-100 px-1 text-xs text-amber-800">shared</span>
                  )}
                </label>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700">
            {t("upload_material")}{" "}
            <span className="font-normal text-slate-400">(images, PDF, DOCX, PPTX)</span>
          </label>
          <input
            type="file"
            multiple
            accept="image/*,application/pdf,.docx,.pptx"
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            className="mt-1 w-full rounded-lg border border-dashed border-slate-300 px-3 py-6 text-sm text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-indigo-700"
          />
          {files.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-slate-500">
              {files.map((f, i) => (
                <li key={i}>📎 {f.name}</li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            {t("extra_instructions")} <span className="font-normal text-slate-400">({t("optional")})</span>
          </label>
          <textarea
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            rows={3}
            placeholder="e.g. Focus on chapter 4, target 9th-grade level, mix easy and hard questions."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-between rounded-lg bg-slate-100 px-4 py-3 text-sm">
          <span className="text-slate-600">
            {t("cost")}:{" "}
            <strong>
              {cost} {t("credits")}
            </strong>{" "}
            · {t("you_have")} {user?.credits ?? 0}
          </span>
          {notEnough && <span className="text-red-600">{t("not_enough")}</span>}
        </div>

        <button
          type="submit"
          disabled={submitting || notEnough}
          className="w-full rounded-lg bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? t("generating") : t("generate")}
        </button>
      </form>
    </div>
  );
}

export default function NewExamPage() {
  return (
    <RequireAuth>
      <NewExam />
    </RequireAuth>
  );
}
