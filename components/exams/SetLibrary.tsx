"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, FileText } from "lucide-react";
import { api, downloadGroupZip, type QuestionSet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { DownloadMenu } from "@/components/DownloadMenu";
import { RetryButton } from "@/components/RetryButton";
import { ShareButton } from "@/components/ShareButton";
import { PaperButton } from "@/components/paper/PaperButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { StaggerItem, StaggerList } from "@/components/ui/motion";
import { FEATURES } from "@/lib/features";

// The API stores the generation language as an English name; show the
// native name regardless of UI language (standard for language labels).
const LANGUAGE_NATIVE: Record<string, string> = {
  Azerbaijani: "Azərbaycanca",
  Russian: "Русский",
  English: "English",
};

type Group = { key: string; variants: QuestionSet[] };

function groupSets(sets: QuestionSet[]): Group[] {
  const map = new Map<string, QuestionSet[]>();
  for (const s of sets) {
    const key = s.group_id || `single-${s.id}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(s);
  }
  return [...map.entries()].map(([key, variants]) => ({
    key,
    variants: [...variants].sort((a, b) => a.variant_number - b.variant_number),
  }));
}

/** The generated-sets grid (exam or homework library), with generation polling. */
export function SetLibrary({ purpose, newHref }: { purpose: "exam" | "homework"; newHref: string }) {
  const { refresh } = useAuth();
  const { t } = useI18n();
  const confirm = useConfirm();
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setSets(await api.listSets(purpose));
    } catch {
      setError("Could not load.");
    } finally {
      setLoading(false);
    }
  }, [purpose]);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(() => groupSets(sets), [sets]);
  const anyProcessing = useMemo(() => sets.some((s) => s.status === "processing"), [sets]);

  // Poll while anything is still generating; refresh credits when it settles.
  useEffect(() => {
    if (!anyProcessing) return;
    const id = setInterval(() => {
      api
        .listSets(purpose)
        .then((s) => {
          setSets(s);
          if (!s.some((x) => x.status === "processing")) refresh();
        })
        .catch(() => {});
    }, 4000);
    return () => clearInterval(id);
  }, [anyProcessing, refresh, purpose]);

  const router = useRouter();
  const [copying, setCopying] = useState<number | null>(null);
  /** A copy of the whole test (every variant) to change freely; it opens at once. */
  async function copyGroup(first: QuestionSet) {
    setCopying(first.id);
    try {
      const copy = await api.copySet(first.id);
      router.push(`/sets/${copy.id}`);
    } catch {
      setCopying(null);
    }
  }

  async function deleteGroup(g: Group) {
    if (!(await confirm({ message: t("confirm_delete"), confirmLabel: t("delete"), danger: true }))) return;
    await Promise.all(g.variants.map((v) => api.deleteSet(v.id)));
    setSets((prev) => prev.filter((s) => !g.variants.some((v) => v.id === s.id)));
  }

  if (loading) {
    return (
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error) return <p className="mt-10 text-danger">{error}</p>;

  if (groups.length === 0) {
    return (
      <EmptyState
        className="mt-8"
        icon={purpose === "homework" ? BookOpen : FileText}
        title={purpose === "homework" ? t("no_homework") : t("no_exams")}
        description={purpose === "homework" ? t("no_homework_hint") : undefined}
        action={{ label: t("create_first"), href: newHref }}
      />
    );
  }

  return (
    <StaggerList className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((g) => {
        const first = g.variants[0];
        const multi = g.variants.length > 1;
        const groupId = first.group_id;
        const anyReady = g.variants.some((v) => v.status === "completed");
        const processing = g.variants.some((v) => v.status === "processing");

        return (
          <StaggerItem key={g.key}>
            <div className="flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card transition-shadow hover:shadow-lift">
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold text-ink">{first.title}</span>
                {processing && (
                  <Badge tone="warning" className="shrink-0 animate-pulse">
                    {t("preparing")}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-sm text-ink-muted">
                {multi ? `${g.variants.length} ${t("variants")} · ` : ""}
                {LANGUAGE_NATIVE[first.language] ?? first.language} ·{" "}
                {first.questions_count ?? first.num_mcq + first.num_open} {t("questions")}
              </p>

              {multi ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {g.variants.map((v) =>
                    v.status === "completed" ? (
                      <Link
                        key={v.id}
                        href={`/sets/${v.id}`}
                        className="rounded-md border border-line px-2 py-1 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-subtle"
                      >
                        {t("variants")} {v.variant_number}
                      </Link>
                    ) : v.status === "failed" ? (
                      <span
                        key={v.id}
                        className="inline-flex items-center gap-1 rounded-md border border-danger/30 px-2 py-1 text-xs font-medium text-danger"
                      >
                        <span title={v.error_message ?? ""}>
                          {t("variants")} {v.variant_number} ✕
                        </span>
                        <RetryButton id={v.id} onDone={load} compact />
                      </span>
                    ) : (
                      <span
                        key={v.id}
                        title={v.error_message ?? ""}
                        className="rounded-md border border-warning/30 px-2 py-1 text-xs font-medium text-warning"
                      >
                        {t("variants")} {v.variant_number} ⏳
                      </span>
                    ),
                  )}
                </div>
              ) : (
                <p className="mt-1 text-xs text-ink-muted">
                  {first.num_mcq} {t("qt_mcq")} · {first.num_open} {t("qt_open")}
                  {FEATURES.credits ? ` · ${first.credits_spent} ${t("credits")}` : ""}
                </p>
              )}

              <div className="mt-auto flex items-center gap-3 pt-4 text-sm">
                {multi ? (
                  groupId &&
                  anyReady && (
                    <DownloadMenu
                      label={t("download_all")}
                      onSelect={(f) => downloadGroupZip(groupId, f, `${first.title || "exam"}-variants-${f}.zip`)}
                    />
                  )
                ) : first.status === "completed" ? (
                  <Link href={`/sets/${first.id}`} className="font-medium text-brand-600 hover:underline">
                    {t("open_edit")}
                  </Link>
                ) : first.status === "failed" ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="text-danger" title={first.error_message ?? ""}>
                      {t("failed_status")}
                    </span>
                    <RetryButton id={first.id} onDone={load} />
                  </span>
                ) : (
                  <span className="text-warning">{t("preparing")}</span>
                )}

                {groupId && anyReady && (
                  <ShareButton groupId={groupId} hasOpenQuestions={first.num_open > 0} />
                )}
                {groupId && anyReady && <PaperButton groupId={groupId} title={first.title} />}
                {anyReady && (
                  <button onClick={() => copyGroup(first)} disabled={copying !== null} className="text-ink-muted transition-colors hover:text-brand-600 disabled:opacity-50">
                    {copying === first.id ? "…" : t("copy_set")}
                  </button>
                )}
                <button onClick={() => deleteGroup(g)} className="text-ink-muted transition-colors hover:text-danger">
                  {t("delete")}
                </button>
              </div>
            </div>
          </StaggerItem>
        );
      })}
    </StaggerList>
  );
}
