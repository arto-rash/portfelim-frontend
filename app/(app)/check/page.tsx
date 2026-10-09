"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, ChevronRight, FileQuestion } from "lucide-react";
import { api, ApiError, type QuestionSet } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * Checking written tests from photos: earlier checks, and one way to start a
 * new one — say which test it is (one of yours, or one made elsewhere).
 * Opened from a test's results (?group=), it starts for that test at once.
 */
function Checks() {
  const { t } = useI18n();
  const router = useRouter();
  const group = useSearchParams().get("group");
  const [checks, setChecks] = useState<Awaited<ReturnType<typeof api.photoChecks>> | null>(null);
  const [choosing, setChoosing] = useState(false);

  useEffect(() => {
    let live = true;
    api.photoChecks().then(
      (list) => live && setChecks(list),
      () => live && setChecks([]),
    );
    return () => {
      live = false;
    };
  }, []);

  // From a test's results: straight to checking that test.
  useEffect(() => {
    if (!group) return;
    let live = true;
    api
      .listSets()
      .then((sets) => sets.filter((s) => s.group_id === group && s.status === "completed").sort((a, b) => a.variant_number - b.variant_number)[0])
      .then((set) => (set && live ? api.startPhotoCheck({ question_set_id: set.id }) : null))
      .then((check) => check && live && router.replace(`/check/${check.id}`))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [group, router]);

  return (
    <FadeIn className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("check_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("check_intro")}</p>
      <Button size="lg" className="mt-5 w-full sm:w-auto" onClick={() => setChoosing(true)}>
        <Camera size={18} /> {t("check_new")}
      </Button>

      <div className="mt-8">
        {checks === null ? (
          <SkeletonRows />
        ) : checks.length === 0 ? (
          <EmptyState icon={Camera} title={t("check_none")} description={t("check_none_hint")} />
        ) : (
          <>
            <h2 className="mb-2 text-sm font-semibold text-ink-secondary">{t("check_earlier")}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
              {checks.map((c) => (
                <li key={c.id}>
                  <Link href={`/check/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-subtle">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-ink">{c.title}</div>
                      <div className="text-xs text-ink-muted">
                        {t("check_n_papers").replace("{n}", String(c.papers_count))} · {new Date(c.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-ink-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <Modal open={choosing} onClose={() => setChoosing(false)} title={t("check_which")}>
        <WhichTest onStarted={(id) => router.push(`/check/${id}`)} />
      </Modal>
    </FadeIn>
  );
}

/** One of the teacher's tests (graded by its key), or a test made elsewhere (graded by the AI). */
function WhichTest({ onStarted }: { onStarted: (id: number) => void }) {
  const { t } = useI18n();
  const [sets, setSets] = useState<QuestionSet[] | null>(null);
  const [filter, setFilter] = useState("");
  const [other, setOther] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listSets().then(
      (all) => setSets(all.filter((s) => s.status === "completed")),
      () => setSets([]),
    );
  }, []);
  const shown = useMemo(() => (sets ?? []).filter((s) => s.title.toLowerCase().includes(filter.toLowerCase())).slice(0, 50), [sets, filter]);

  async function start(data: { question_set_id?: number; title?: string }) {
    setBusy(true);
    setError(null);
    try {
      onStarted((await api.startPhotoCheck(data)).id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "…");
      setBusy(false);
    }
  }

  if (other) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) void start({ title: title.trim() });
        }}
      >
        <p className="text-sm text-ink-secondary">{t("check_other_hint")}</p>
        <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("check_other_title")} className="mt-3" />
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        <div className="mt-4 flex justify-between gap-2">
          <Button type="button" variant="ghost" onClick={() => setOther(false)}>
            ← {t("check_back")}
          </Button>
          <Button type="submit" disabled={busy || !title.trim()}>
            {t("check_start")}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div>
      <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("check_find_test")} className="mt-0" />
      <ul className="mt-2 max-h-72 space-y-0.5 overflow-y-auto">
        {sets === null ? (
          <li className="px-3 py-2 text-sm text-ink-muted">…</li>
        ) : (
          shown.map((s) => (
            <li key={s.id}>
              <button type="button" disabled={busy} onClick={() => start({ question_set_id: s.id })} className="w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-surface-subtle disabled:opacity-50">
                <span className="font-medium text-ink">{s.title}</span>
                {s.variant_number > 1 && (
                  <span className="text-ink-muted">
                    {" "}
                    · {t("an_variant")} {s.variant_number}
                  </span>
                )}
              </button>
            </li>
          ))
        )}
      </ul>
      <button type="button" onClick={() => setOther(true)} className="mt-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-line-strong px-3 py-3 text-left hover:bg-surface-subtle">
        <FileQuestion size={20} className="shrink-0 text-ink-muted" />
        <span>
          <span className="block text-sm font-medium text-ink">{t("check_other")}</span>
          <span className="block text-xs text-ink-muted">{t("check_other_short")}</span>
        </span>
      </button>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}

export default function CheckPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Suspense fallback={<SkeletonRows />}>
        <Checks />
      </Suspense>
    </RequireRole>
  );
}
