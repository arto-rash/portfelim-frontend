"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, FileText, Trash2 } from "lucide-react";
import { api, downloadGroupZip, type QuestionSet, type QuestionType } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { DownloadMenu } from "@/components/DownloadMenu";
import { RetryButton } from "@/components/RetryButton";
import { ShareButton } from "@/components/ShareButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { StaggerItem, StaggerList } from "@/components/ui/motion";
import { FEATURES } from "@/lib/features";
import { QUESTION_TYPES } from "@/lib/blueprint";
import { progressFraction } from "@/lib/oneBox";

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

  /** "12 qapalı · 3 açıq · 5 doğru/yanlış": every type the set has, in the one-box's words. */
  const typeLine = (set: QuestionSet) => {
    const counts: Partial<Record<QuestionType, number>> = set.type_counts ?? { mcq: set.num_mcq, open: set.num_open };
    return QUESTION_TYPES.filter((type) => (counts[type] ?? 0) > 0)
      .map((type) => `${counts[type]} ${t(`nb_t_${type}` as MessageKey)}`)
      .join(" · ");
  };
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
        const ready = g.variants.find((v) => v.status === "completed");
        const processing = g.variants.some((v) => v.status === "processing");
        // The variant being made right now, with how far it has got.
        const making = g.variants.find((v) => v.status === "processing" && v.progress);

        return (
          <StaggerItem key={g.key}>
            <div className="flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card transition-shadow hover:shadow-lift">
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0 flex-1 font-semibold text-ink">{first.title}</span>
                {processing && (
                  <Badge tone="warning" className="shrink-0 animate-pulse">
                    {t("preparing")}
                  </Badge>
                )}
                {/* In the corner, apart from the everyday actions below. */}
                <button
                  onClick={() => deleteGroup(g)}
                  aria-label={t("delete")}
                  title={t("delete")}
                  className="-m-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:text-danger md:min-h-8 md:min-w-8"
                >
                  <Trash2 size={16} aria-hidden />
                </button>
              </div>
              {making?.progress && making.progress.stage !== "plan" && (
                <div className="mt-2">
                  <p className="text-xs font-medium tabular-nums text-ink-secondary">
                    {multi ? `${t("variants").charAt(0).toUpperCase()}${t("variants").slice(1)} ${making.variant_number} · ` : ""}
                    {making.progress.stage === "write"
                      ? t("nb_prog_written")
                          .replace("{done}", String(making.progress.done))
                          .replace("{total}", String(making.progress.total))
                      : t(making.progress.stage === "pictures" ? "nb_prog_pictures" : "nb_prog_checking")}
                  </p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-[width] duration-700 ease-out"
                      style={{ width: `${Math.round(progressFraction(making.progress) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
              <p className="mt-1 text-sm text-ink-muted">
                {multi ? `${g.variants.length} ${t("variants")} · ` : ""}
                {LANGUAGE_NATIVE[first.language] ?? first.language} ·{" "}
                {first.questions_count ?? first.num_mcq + first.num_open} {t("questions")}
              </p>

              {multi && typeLine(ready ?? first) && <p className="mt-1 text-xs text-ink-muted">{typeLine(ready ?? first)}</p>}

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
                  {[typeLine(first), FEATURES.credits ? `${first.credits_spent} ${t("credits")}` : ""].filter(Boolean).join(" · ")}
                </p>
              )}

              <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-4 text-sm">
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

                {/* A new test modelled on this one ("like my X, but…"). */}
                {ready && (
                  <Link
                    href={`/new?like=${ready.id}${purpose === "homework" ? "&purpose=homework" : ""}`}
                    className="font-medium text-brand-600 hover:underline"
                  >
                    {t("like_make")}
                  </Link>
                )}
                {groupId && anyReady && (
                  <ShareButton groupId={groupId} hasOpenQuestions={first.num_open > 0} />
                )}
              </div>
            </div>
          </StaggerItem>
        );
      })}
    </StaggerList>
  );
}
