"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, FileText, ListChecks } from "lucide-react";
import { api, ApiError, type MaterialKind, type Resource } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { Card } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/Field";
import { FileInput } from "@/components/ui/FileInput";
import { FadeIn } from "@/components/ui/motion";
import { FEATURES } from "@/lib/features";

const LANGUAGES = ["Azerbaijani", "Russian", "English", "Turkish", "Arabic", "French", "German", "Spanish"];
const AUTO = "auto";

function NewMaterial() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { t } = useI18n();

  const [kind, setKind] = useState<MaterialKind>("lesson_plan");
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState(AUTO);
  const [instructions, setInstructions] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.listResources().then(setResources).catch(() => {});
  }, []);

  const kinds: { id: MaterialKind; icon: typeof BookOpen; label: string; hint: string }[] = [
    { id: "lesson_plan", icon: BookOpen, label: t("kind_lesson_plan"), hint: t("kind_lesson_plan_hint") },
    { id: "worksheet", icon: ListChecks, label: t("kind_worksheet"), hint: t("kind_worksheet_hint") },
    { id: "notes", icon: FileText, label: t("kind_notes"), hint: t("kind_notes_hint") },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("kind", kind);
      fd.append("language", language);
      if (instructions) fd.append("instructions", instructions);
      files.forEach((f) => fd.append("files[]", f));
      selectedIds.forEach((id) => fd.append("document_ids[]", String(id)));

      await api.createMaterial(fd);
      await refresh();
      router.push("/materials");
    } catch (err) {
      if (err instanceof ApiError && err.errors) setError(Object.values(err.errors).flat().join(" "));
      else setError(err instanceof ApiError ? err.message : "Generation failed. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <FadeIn className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("new_material")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("new_material_sub")}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

        {/* Kind */}
        <div className="grid gap-2 sm:grid-cols-3">
          {kinds.map((k) => {
            const Icon = k.icon;
            const active = kind === k.id;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => setKind(k.id)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  active ? "border-brand-600 bg-brand-50" : "border-line hover:border-line-strong"
                }`}
              >
                <Icon size={18} className={active ? "text-brand-600" : "text-ink-muted"} />
                <div className={`mt-2 text-sm font-semibold ${active ? "text-brand-900" : "text-ink"}`}>{k.label}</div>
                <div className="mt-0.5 text-xs text-ink-muted">{k.hint}</div>
              </button>
            );
          })}
        </div>

        <Card className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-ink-secondary">{t("material_title_label")}</label>
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("material_title_ph")} />
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-secondary">{t("test_language")}</label>
            <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value={AUTO}>{t("auto_detect")}</option>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </div>

          {resources.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-ink-secondary">{t("choose_resources")}</label>
                <Link href="/materials?tab=resources" className="text-xs text-brand-600 hover:underline">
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
                      className="h-4 w-4 accent-[var(--brand-600)]"
                    />
                    <span className="truncate">{r.title || r.original_name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-ink-secondary">{t("upload_files")}</label>
            <div className="mt-1">
              <FileInput
                multiple
                accept="image/*,application/pdf,.docx,.pptx"
                label={t("choose_files")}
                onFiles={(list) => setFiles((prev) => [...prev, ...list])}
              />
            </div>
            {files.length > 0 && (
              <p className="mt-1 text-xs text-ink-muted">
                {files.map((f) => f.name).join(", ")}{" "}
                <button type="button" onClick={() => setFiles([])} className="text-danger hover:underline">
                  ✕
                </button>
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-secondary">{t("extra_instructions")}</label>
            <Textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder={t("material_instructions_ph")}
            />
          </div>
        </Card>

        <button
          type="submit"
          disabled={submitting || !title.trim()}
          className="w-full rounded-lg bg-brand-600 py-3 font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
        >
          {submitting
            ? t("generating")
            : FEATURES.credits
              ? `${t("generate_material_cta")} (${t("material_cost_hint")})`
              : t("generate_material_cta")}
        </button>
        {FEATURES.credits && (
          <p className="text-center text-xs text-ink-muted">
            {t("credits")}: {user?.credits ?? 0}
          </p>
        )}
      </form>
    </FadeIn>
  );
}

export default function NewMaterialPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <NewMaterial />
    </RequireRole>
  );
}
