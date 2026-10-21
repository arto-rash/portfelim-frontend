"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { GraduationCap, Plus, Users } from "lucide-react";
import { api, ApiError, type Classroom } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { useI18n } from "@/lib/i18n";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { RosterPanel } from "@/components/classes/RosterPanel";

const field = "mt-1 w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-brand-500";
const label = "block text-sm font-medium text-ink-secondary";

function ClassesTab() {
  const { t } = useI18n();
  const [classes, setClasses] = useState<Classroom[] | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setClasses(await api.classrooms());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!classes) return <SkeletonRows />;

  return (
    <div className="py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">{t("classes_sub")}</p>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus size={14} /> {t("new_class")}
        </button>
      </div>

      {classes.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={GraduationCap}
            title={t("classes_empty")}
            description={t("classes_empty_hint")}
            action={{ label: t("new_class"), onClick: () => setModalOpen(true) }}
          />
        </div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {classes.map((c) => (
            <Link
              key={c.id}
              href={`/classes/${c.id}`}
              className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold text-ink">{c.name}</div>
                  {c.subject && <div className="mt-0.5 text-sm text-ink-muted">{c.subject}</div>}
                </div>
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-surface-subtle px-2.5 py-1 text-xs font-medium text-ink-secondary">
                  <Users size={12} /> {c.students_count ?? 0}
                </span>
              </div>
              <div className="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
                {t("class_code_label")}:{" "}
                <code className="font-semibold tracking-wider text-ink">{c.join_code}</code>
              </div>
            </Link>
          ))}
        </div>
      )}

      {modalOpen && (
        <ClassModal
          onClose={() => setModalOpen(false)}
          onSaved={async () => {
            setModalOpen(false);
            await load();
          }}
        />
      )}
    </div>
  );
}

function ClassModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.createClassroom({ name, subject: subject || null });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-ink">{t("new_class")}</h2>
        <form onSubmit={submit} className="mt-4 space-y-4">
          {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}
          <div>
            <label className={label}>{t("class_name_label")}</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("class_name_ph")}
              className={field}
            />
          </div>
          <div>
            <label className={label}>{t("job_subject")}</label>
            <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className={field} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-ink-secondary hover:bg-surface-muted">
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {busy ? t("saving") : t("create")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ClassesPage() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(searchParams.get("tab") === "students" ? "students" : "classes");

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("classes_title")}</h1>
      <div className="mt-4">
        <Tabs
          tabs={[
            { id: "classes", label: t("classes_tab") },
            { id: "students", label: t("students_tab") },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>
      {tab === "classes" ? <ClassesTab /> : <RosterPanel />}
    </div>
  );
}

export default function Page() {
  return (
    <RequireRole roles={["teacher"]}>
      <Suspense fallback={<SkeletonRows />}>
        <ClassesPage />
      </Suspense>
    </RequireRole>
  );
}
