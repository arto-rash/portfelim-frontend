"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CircleAlert, Copy, FileText, MoreVertical, PencilLine, Share2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { api, downloadGroupZip, type QuestionSet, type QuestionType } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { DownloadMenu } from "@/components/DownloadMenu";
import { RetryButton } from "@/components/RetryButton";
import { ShareButton } from "@/components/ShareButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { Badge } from "@/components/ui/Badge";
import { Dropdown } from "@/components/ui/Dropdown";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { StaggerItem, StaggerList } from "@/components/ui/motion";
import { FEATURES } from "@/lib/features";
import { QUESTION_TYPES } from "@/lib/blueprint";
import { progressFraction } from "@/lib/oneBox";

// The API stores the generation language as an English name; show the
// native name regardless of UI language (standard for language labels).
export const LANGUAGE_NATIVE: Record<string, string> = {
  Azerbaijani: "Azərbaycanca",
  Russian: "Русский",
  English: "English",
};

type Group = { key: string; variants: QuestionSet[] };

/** A card's footer action: soft, thumb-sized, quieter than the page's one main button. */
const ACTION = "inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-3 font-semibold transition-colors md:min-h-9";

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

/** Tests shown before "Daha çox göstər". */
const PAGE = 24;

/** The generated-sets grid (exam or homework library), with generation polling. */
export function SetLibrary({ purpose, newHref }: { purpose: "exam" | "homework"; newHref: string }) {
  const { refresh } = useAuth();
  const { t } = useI18n();
  const confirm = useConfirm();
  const router = useRouter();
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // A long library: find a test by its title, and see it a page at a time.
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const load = useCallback(async () => {
    try {
      setSets(await api.listSets(purpose));
    } catch {
      setError(t("load_failed"));
    } finally {
      setLoading(false);
    }
  }, [purpose, t]);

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
        action={{ label: t(purpose === "homework" ? "create_first_homework" : "create_first"), href: newHref }}
      />
    );
  }

  const needle = query.trim().toLocaleLowerCase();
  const found = needle ? groups.filter((g) => g.variants.some((v) => (v.title || "").toLocaleLowerCase().includes(needle))) : groups;
  const visible = found.slice(0, limit);

  return (
    <>
    {groups.length > 9 && (
      <input
        type="search"
        value={query}
        onChange={(e) => (setQuery(e.target.value), setLimit(PAGE))}
        placeholder={t("library_search")}
        aria-label={t("library_search")}
        className="mt-6 min-h-11 w-full rounded-[var(--radius-control)] border border-line bg-white px-3 text-sm outline-none focus:border-brand-500 sm:max-w-sm md:min-h-9"
      />
    )}
    {found.length === 0 && <p className="mt-6 text-sm text-ink-muted">{t("library_none_match")}</p>}
    <StaggerList className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {visible.map((g) => {
        const first = g.variants[0];
        const multi = g.variants.length > 1;
        const groupId = first.group_id;
        const anyReady = g.variants.some((v) => v.status === "completed");
        const ready = g.variants.find((v) => v.status === "completed");
        const processing = g.variants.some((v) => v.status === "processing");
        // The variant being made right now, with how far it has got.
        const making = g.variants.find((v) => v.status === "processing" && v.progress);
        const openHref = ready ? `/sets/${ready.id}` : null;
        const likeHref = ready ? `/new?like=${ready.id}${purpose === "homework" ? "&purpose=homework" : ""}` : null;

        return (
          <StaggerItem key={g.key}>
            {/* The whole card opens the test (its title's link covers it); the
                buttons and the ⋯ menu sit above that, and deleting is two
                deliberate taps away, never next to where a finger opens it. */}
            <div className="relative flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card transition-shadow hover:border-brand-200 hover:shadow-lift">
              <div className="flex items-start justify-between gap-2">
                {openHref ? (
                  <Link href={openHref} className="min-w-0 flex-1 font-semibold text-ink after:absolute after:inset-0 after:rounded-[inherit] hover:text-brand-700">
                    {first.title}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 font-semibold text-ink">{first.title}</span>
                )}
                {processing && (
                  <Badge tone="warning" className="shrink-0 animate-pulse">
                    {t("preparing")}
                  </Badge>
                )}
                <div className="relative z-10 -m-2 shrink-0">
                  <Dropdown
                    trigger={
                      <button
                        type="button"
                        aria-label={t("more_actions")}
                        title={t("more_actions")}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink md:min-h-9 md:min-w-9"
                      >
                        <MoreVertical size={18} aria-hidden />
                      </button>
                    }
                    items={[
                      ...(likeHref ? [{ label: t("like_make"), icon: <Copy size={15} aria-hidden />, onSelect: () => router.push(likeHref) }, "separator" as const] : []),
                      { label: t("delete"), icon: <Trash2 size={15} aria-hidden />, danger: true, onSelect: () => deleteGroup(g) },
                    ]}
                  />
                </div>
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
                // Each variant one tap: big numbered squares, a failed one red with its retry.
                <div className="relative z-10 mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-medium text-ink-muted">{t("variants_label")}</span>
                  {g.variants.map((v) =>
                    v.status === "completed" ? (
                      <Link
                        key={v.id}
                        href={`/sets/${v.id}`}
                        aria-label={`${t("variants")} ${v.variant_number}`}
                        className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-surface-subtle px-2 text-sm font-semibold text-ink-secondary transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 md:h-9 md:min-w-9"
                      >
                        {v.variant_number}
                      </Link>
                    ) : v.status === "failed" ? (
                      <span
                        key={v.id}
                        title={v.error_message ?? ""}
                        className="inline-flex h-11 items-center gap-1 rounded-lg border border-danger/30 bg-danger-bg px-2 text-sm font-semibold text-danger md:h-9"
                      >
                        {v.variant_number}
                        <RetryButton id={v.id} onDone={load} compact />
                      </span>
                    ) : (
                      <span
                        key={v.id}
                        title={t("preparing")}
                        className="inline-flex h-11 min-w-11 animate-pulse items-center justify-center rounded-lg border border-warning/30 px-2 text-sm font-semibold text-warning md:h-9 md:min-w-9"
                      >
                        {v.variant_number}
                      </span>
                    ),
                  )}
                </div>
              ) : (
                <p className="mt-1 text-xs text-ink-muted">
                  {[typeLine(first), FEATURES.credits ? `${first.credits_spent} ${t("credits")}` : ""].filter(Boolean).join(" · ")}
                </p>
              )}

              <div className="mt-auto pt-4">
                <div className="relative z-10 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
                  {multi ? (
                    groupId &&
                    anyReady && (
                      <DownloadMenu
                        label={t("download_all")}
                        onSelect={(f) => downloadGroupZip(groupId, f, `${first.title || "exam"}-variants-${f}.zip`)}
                      />
                    )
                  ) : openHref ? (
                    <Link href={openHref} className={`${ACTION} bg-brand-50 text-brand-700 hover:bg-brand-100`}>
                      <PencilLine size={15} aria-hidden />
                      {t("open_edit")}
                    </Link>
                  ) : first.status === "failed" ? (
                    // The card's own actions: retry looks like "Aç və redaktə et", the state like "Paylaş", in red.
                    <>
                      <RetryButton id={first.id} onDone={load} className={`${ACTION} bg-brand-50 text-brand-700 hover:bg-brand-100`} />
                      <span className={`${ACTION} text-danger`} title={first.error_message ?? ""}>
                        <CircleAlert size={15} aria-hidden />
                        {t("failed_status")}
                      </span>
                    </>
                  ) : (
                    <span className="text-warning">{t("preparing")}</span>
                  )}
                  {groupId && anyReady && (
                    <ShareButton
                      groupId={groupId}
                      hasOpenQuestions={first.num_open > 0}
                      className={`${ACTION} text-ink-secondary hover:bg-surface-subtle hover:text-ink`}
                      icon={<Share2 size={15} aria-hidden />}
                    />
                  )}
                </div>
              </div>
            </div>
          </StaggerItem>
        );
      })}
    </StaggerList>
    {found.length > visible.length && (
      <div className="mt-6 flex justify-center">
        <button
          type="button"
          onClick={() => setLimit((n) => n + PAGE)}
          className="min-h-11 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink-secondary hover:bg-surface-subtle md:min-h-9"
        >
          {t("show_more")} ({found.length - visible.length})
        </button>
      </div>
    )}
    </>
  );
}
