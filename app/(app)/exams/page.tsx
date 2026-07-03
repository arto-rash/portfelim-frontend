"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { api, downloadGroupZip, type QuestionSet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { BuyCreditsButton } from "@/components/BuyCreditsButton";
import { DownloadMenu } from "@/components/DownloadMenu";
import { ShareButton } from "@/components/ShareButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { FadeIn, StaggerItem, StaggerList } from "@/components/ui/motion";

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

function Exams() {
  const { user, refresh } = useAuth();
  const { t } = useI18n();
  const confirm = useConfirm();
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setSets(await api.listSets());
    } catch {
      setError("Could not load your exams.");
    } finally {
      setLoading(false);
    }
  }, []);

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
        .listSets()
        .then((s) => {
          setSets(s);
          if (!s.some((x) => x.status === "processing")) refresh();
        })
        .catch(() => {});
    }, 4000);
    return () => clearInterval(id);
  }, [anyProcessing, refresh]);

  async function deleteGroup(g: Group) {
    if (!(await confirm({ message: t("confirm_delete"), confirmLabel: t("delete"), danger: true }))) return;
    await Promise.all(g.variants.map((v) => api.deleteSet(v.id)));
    setSets((prev) => prev.filter((s) => !g.variants.some((v) => v.id === s.id)));
  }

  return (
    <FadeIn className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("your_exams")}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {user?.credits ?? 0} {t("credits_remaining")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <BuyCreditsButton />
          <Button href="/new">+ {t("nav_new_exam")}</Button>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <p className="mt-10 text-danger">{error}</p>
      ) : groups.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={FileText}
          title={t("no_exams")}
          action={{ label: t("create_first"), href: "/new" }}
        />
      ) : (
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
                    {first.language} · {first.questions_count ?? first.num_mcq + first.num_open}{" "}
                    {t("questions")}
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
                        ) : (
                          <span
                            key={v.id}
                            title={v.error_message ?? ""}
                            className={`rounded-md border px-2 py-1 text-xs font-medium ${
                              v.status === "failed"
                                ? "border-danger/30 text-danger"
                                : "border-warning/30 text-warning"
                            }`}
                          >
                            {t("variants")} {v.variant_number} {v.status === "failed" ? "✕" : "⏳"}
                          </span>
                        ),
                      )}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-ink-muted">
                      {first.num_mcq} MCQ · {first.num_open} open · {first.credits_spent} credits
                    </p>
                  )}

                  <div className="mt-auto flex items-center gap-3 pt-4 text-sm">
                    {multi ? (
                      groupId &&
                      anyReady && (
                        <DownloadMenu
                          label={t("download_all")}
                          onSelect={(f) =>
                            downloadGroupZip(groupId, f, `${first.title || "exam"}-variants-${f}.zip`)
                          }
                        />
                      )
                    ) : first.status === "completed" ? (
                      <Link href={`/sets/${first.id}`} className="font-medium text-brand-600 hover:underline">
                        {t("open_edit")}
                      </Link>
                    ) : first.status === "failed" ? (
                      <span className="text-danger" title={first.error_message ?? ""}>
                        {t("failed_status")}
                      </span>
                    ) : (
                      <span className="text-warning">{t("preparing")}</span>
                    )}

                    {groupId && anyReady && <ShareButton groupId={groupId} />}
                    <button onClick={() => deleteGroup(g)} className="text-ink-muted transition-colors hover:text-danger">
                      {t("delete")}
                    </button>
                  </div>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}
    </FadeIn>
  );
}

export default function ExamsPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Exams />
    </RequireRole>
  );
}
