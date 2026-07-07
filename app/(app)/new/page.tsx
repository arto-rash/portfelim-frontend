"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError, type Resource } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { FileInput } from "@/components/ui/FileInput";
import { FadeIn } from "@/components/ui/motion";

const LANGUAGES = ["Azerbaijani", "Russian", "English", "Turkish", "Arabic", "French", "German", "Spanish"];
const AUTO = "auto";
const OTHER = "__other__";

function NewExam() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refresh } = useAuth();
  const { t } = useI18n();

  // Same generator, two products: exams and homework (smaller by default).
  const purpose = searchParams.get("purpose") === "homework" ? "homework" : "exam";

  const [title, setTitle] = useState("");
  const [langChoice, setLangChoice] = useState(AUTO);
  const [customLang, setCustomLang] = useState("");
  const language = (langChoice === OTHER ? customLang : langChoice).trim();
  const [numMcq, setNumMcq] = useState<number | "">(purpose === "homework" ? 3 : 5);
  const [numOpen, setNumOpen] = useState<number | "">(purpose === "homework" ? 2 : 3);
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
      fd.append("purpose", purpose);
      fd.append("language", language);
      fd.append("num_mcq", String(mcq));
      fd.append("num_open", String(open));
      if (instructions) fd.append("instructions", instructions);
      fd.append("num_variants", String(variants));
      files.forEach((f) => fd.append("files[]", f));
      selectedIds.forEach((id) => fd.append("document_ids[]", String(id)));

      await api.createSet(fd);
      await refresh();
      // Generation runs in the background; status shows on the library page.
      router.push(purpose === "homework" ? "/homework" : "/exams");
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

  const stepBadge = (n: number) => (
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">
      {n}
    </span>
  );

  return (
    <FadeIn className="mx-auto max-w-2xl px-4 py-8 pb-28">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
        {purpose === "homework" ? t("new_homework") : t("new_exam")}
      </h1>
      <p className="mt-1 text-sm text-ink-muted">
        {purpose === "homework" ? t("new_homework_sub") : t("new_exam_sub")}
      </p>

      <form id="new-exam-form" onSubmit={handleSubmit} className="mt-6 space-y-5">
        {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

        {/* ① Material */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2.5 text-sm font-semibold text-ink">
            {stepBadge(1)} {t("step_material")}
          </h2>

          {resources.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-ink-secondary">{t("choose_resources")}</label>
                <Link href="/resources" className="text-xs text-brand-600 hover:underline">
                  {t("manage")}
                </Link>
              </div>
              <div className="mt-1 max-h-44 space-y-1 overflow-y-auto rounded-[var(--radius-control)] border border-line p-2">
                {resources.map((r) => (
                  <label
                    key={r.id}
                    className="flex items-center gap-2 rounded px-2 py-1 text-sm transition-colors hover:bg-surface-subtle"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(r.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id),
                        )
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span className="truncate text-ink-secondary">{r.title || r.original_name}</span>
                    {r.is_global && (
                      <span className="rounded bg-warning-bg px-1 text-xs text-warning">shared</span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          <Field
            label={`${t("upload_material")} (images, PDF, DOCX, PPTX)`}
          >
            <FileInput
              multiple
              accept="image/*,application/pdf,.docx,.pptx"
              label={t("choose_files")}
              files={files}
              onFiles={setFiles}
            />
          </Field>
        </Card>

        {/* ② Exam settings */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2.5 text-sm font-semibold text-ink">
            {stepBadge(2)} {t("step_settings")}
          </h2>

          <Field label={t("exam_title")}>
            <Input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("exam_title_ph")}
            />
          </Field>

          <Field label={t("test_language")}>
            <Select value={langChoice} onChange={(e) => setLangChoice(e.target.value)}>
              <option value={AUTO}>{t("auto_detect")}</option>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
              <option value={OTHER}>{t("other_lang")}</option>
            </Select>
            {langChoice === OTHER && (
              <Input
                type="text"
                required
                value={customLang}
                onChange={(e) => setCustomLang(e.target.value)}
                placeholder={t("specify_language")}
                className="mt-2"
              />
            )}
          </Field>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label={t("mcq_count")}>
              <Input
                type="number"
                min={0}
                max={50}
                value={numMcq}
                onChange={(e) =>
                  setNumMcq(e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value))))
                }
              />
            </Field>
            <Field label={t("open_count")}>
              <Input
                type="number"
                min={0}
                max={50}
                value={numOpen}
                onChange={(e) =>
                  setNumOpen(e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value))))
                }
              />
            </Field>
            <Field label={t("num_variants")} hint={variants > 1 ? t("num_variants_hint") : undefined}>
              <Input
                type="number"
                min={1}
                max={10}
                value={numVariants}
                onChange={(e) =>
                  setNumVariants(
                    e.target.value === ""
                      ? ""
                      : Math.min(10, Math.max(1, Math.floor(Number(e.target.value)))),
                  )
                }
              />
            </Field>
          </div>

          <Field label={`${t("extra_instructions")} (${t("optional")})`}>
            <Textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={3}
              placeholder="e.g. Focus on chapter 4, target 9th-grade level, mix easy and hard questions."
            />
          </Field>
        </Card>
      </form>

      {/* ③ Sticky cost + generate bar */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface/90 backdrop-blur lg:bottom-0 lg:left-60 lg:right-0">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="text-sm text-ink-secondary">
            {t("cost")}:{" "}
            <strong className="text-ink">
              {cost} {t("credits")}
            </strong>{" "}
            · {t("you_have")} {user?.credits ?? 0}
            {notEnough && <span className="ml-2 font-medium text-danger">{t("not_enough")}</span>}
          </div>
          <Button type="submit" form="new-exam-form" size="lg" loading={submitting} disabled={notEnough}>
            {submitting ? t("generating") : t("generate")}
          </Button>
        </div>
      </div>
    </FadeIn>
  );
}

export default function NewExamPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Suspense fallback={null}>
        <NewExam />
      </Suspense>
    </RequireRole>
  );
}
