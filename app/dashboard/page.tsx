"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, downloadGroupZip, type QuestionSet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/RequireAuth";
import { BuyCreditsButton } from "@/components/BuyCreditsButton";
import { DownloadMenu } from "@/components/DownloadMenu";
import { ShareButton } from "@/components/ShareButton";
import { useConfirm } from "@/components/ConfirmProvider";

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

function Dashboard() {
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
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t("your_exams")}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.credits ?? 0} {t("credits_remaining")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <BuyCreditsButton />
          <Link
            href="/new"
            className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
          >
            + {t("nav_new_exam")}
          </Link>
        </div>
      </div>

      {loading ? (
        <p className="mt-10 text-slate-400">{t("loading")}</p>
      ) : error ? (
        <p className="mt-10 text-red-600">{error}</p>
      ) : groups.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-slate-600">{t("no_exams")}</p>
          <Link
            href="/new"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
          >
            {t("create_first")}
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => {
            const first = g.variants[0];
            const multi = g.variants.length > 1;
            const groupId = first.group_id;
            const anyReady = g.variants.some((v) => v.status === "completed");
            const processing = g.variants.some((v) => v.status === "processing");

            return (
              <div key={g.key} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-slate-900">{first.title}</span>
                  {processing && (
                    <span className="shrink-0 animate-pulse rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                      {t("preparing")}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {multi ? `${g.variants.length} ${t("variants")} · ` : ""}
                  {first.language} · {first.questions_count ?? first.num_mcq + first.num_open} {t("questions")}
                </p>

                {multi ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {g.variants.map((v) =>
                      v.status === "completed" ? (
                        <Link
                          key={v.id}
                          href={`/sets/${v.id}`}
                          className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          {t("variants")} {v.variant_number}
                        </Link>
                      ) : (
                        <span
                          key={v.id}
                          title={v.error_message ?? ""}
                          className={`rounded-md border px-2 py-1 text-xs font-medium ${
                            v.status === "failed"
                              ? "border-red-200 text-red-600"
                              : "border-amber-200 text-amber-600"
                          }`}
                        >
                          {t("variants")} {v.variant_number} {v.status === "failed" ? "✕" : "⏳"}
                        </span>
                      ),
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">
                    {first.num_mcq} MCQ · {first.num_open} open · {first.credits_spent} credits
                  </p>
                )}

                <div className="mt-4 flex items-center gap-3 text-sm">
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
                    <Link href={`/sets/${first.id}`} className="font-medium text-indigo-600 hover:underline">
                      {t("open_edit")}
                    </Link>
                  ) : first.status === "failed" ? (
                    <span className="text-red-600" title={first.error_message ?? ""}>
                      {t("failed_status")}
                    </span>
                  ) : (
                    <span className="text-amber-600">{t("preparing")}</span>
                  )}

                  {groupId && anyReady && <ShareButton groupId={groupId} />}
                  <button onClick={() => deleteGroup(g)} className="text-slate-400 hover:text-red-600">
                    {t("delete")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  );
}
