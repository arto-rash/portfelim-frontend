"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { GraduationCap, Users } from "lucide-react";
import { api, ApiError, type StudentClass } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { useI18n } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonRows } from "@/components/ui/Skeleton";

function Classes() {
  const { t } = useI18n();
  const searchParams = useSearchParams();

  const [classes, setClasses] = useState<StudentClass[] | null>(null);
  const [code, setCode] = useState(searchParams.get("join") ?? "");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setClasses(await api.studentClasses());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function join(e?: React.FormEvent) {
    e?.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await api.joinClass(code.trim());
      setMessage({ kind: "ok", text: `${t("joined_class")} ${result.classroom.name}` });
      setCode("");
      await load();
    } catch {
      setMessage({ kind: "error", text: t("class_code_invalid") });
    } finally {
      setBusy(false);
    }
  }

  if (!classes) return <SkeletonRows />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("my_classes")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("student_classes_sub")}</p>

      {/* Join by code */}
      <Card className="mt-5">
        <label className="block text-sm font-medium text-ink-secondary">{t("join_class_title")}</label>
        <form onSubmit={join} className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={t("class_code_ph")}
            className="w-44 rounded-lg border border-line px-3 py-2 text-sm font-semibold uppercase tracking-wider outline-none focus:border-brand-500"
          />
          <button
            type="submit"
            disabled={busy || !code.trim()}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? t("saving") : t("join_class_cta")}
          </button>
          {message && (
            <span className={`text-sm ${message.kind === "ok" ? "text-success" : "text-danger"}`}>
              {message.text}
            </span>
          )}
        </form>
        <p className="mt-2 text-xs text-ink-muted">{t("join_class_hint")}</p>
      </Card>

      {classes.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={GraduationCap} title={t("no_classes_yet")} description={t("join_class_hint")} />
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {classes.map((c) => (
            <div key={c.id} className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold text-ink">{c.name}</div>
                  {c.subject && <div className="mt-0.5 text-sm text-ink-muted">{c.subject}</div>}
                </div>
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
                  <Users size={12} /> {c.students_count}
                </span>
              </div>
              <div className="mt-3 border-t border-line pt-3 text-xs text-ink-muted">
                {t("with_teacher")} <span className="font-medium text-ink-secondary">{c.teacher}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function StudentClassesPage() {
  return (
    <RequireRole roles={["student"]}>
      <Suspense fallback={<SkeletonRows />}>
        <Classes />
      </Suspense>
    </RequireRole>
  );
}
