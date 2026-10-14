"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Camera, Clock, Link2, Users, Trash2 } from "lucide-react";
import { api, type Quiz } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { useI18n } from "@/lib/i18n";
import { useConfirm } from "@/components/ConfirmProvider";
import { Badge } from "@/components/ui/Badge";
import { SkeletonRows } from "@/components/ui/Skeleton";

function StatusBadge({ q }: { q: Quiz }) {
  const { t } = useI18n();
  const expired = q.expires_at !== null && new Date(q.expires_at) < new Date();
  const scheduled = !!q.opens_at && new Date(q.opens_at) > new Date();

  if (!q.is_open) return <Badge tone="neutral" size="sm">{t("closed_status")}</Badge>;
  if (expired) return <Badge tone="danger" size="sm">{t("expired_status")}</Badge>;
  if (scheduled) return <Badge tone="warning" size="sm" icon={<Clock size={11} />}>{t("scheduled_status")}</Badge>;
  return <Badge tone="success" size="sm">{t("open_status")}</Badge>;
}

/** Shares/assignments list for one kind (the old /quizzes page, per tab). */
export function SharedList({ kind }: { kind: "exam" | "homework" }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const [quizzes, setQuizzes] = useState<Quiz[] | null>(null);

  const load = useCallback(async () => {
    setQuizzes(await api.listQuizzes(kind));
  }, [kind]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(q: Quiz) {
    const updated = await api.toggleQuiz(q.id, !q.is_open);
    setQuizzes((prev) => (prev ?? []).map((x) => (x.id === q.id ? { ...x, is_open: updated.is_open } : x)));
  }

  async function remove(id: number) {
    if (!(await confirm({ message: t("confirm_delete_quiz"), confirmLabel: t("delete"), danger: true }))) return;
    await api.deleteQuiz(id);
    setQuizzes((prev) => (prev ?? []).filter((q) => q.id !== id));
  }

  if (!quizzes) return <SkeletonRows />;

  if (quizzes.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-line-strong p-10 text-center text-ink-muted">
        {t("no_quizzes")}
      </div>
    );
  }

  return (
    <ul className="mt-6 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface shadow-card">
      {quizzes.map((q) => (
        <li key={q.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <Link href={`/quizzes/${q.id}`} className="font-medium text-ink hover:text-brand-600">
              {q.title}
            </Link>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-muted">
              <span className="flex items-center gap-1">
                {q.photo ? (
                  <>
                    <Camera size={11} /> {t("check_title")}
                  </>
                ) : FEATURES.classes && q.classroom ? (
                  <>
                    <Users size={11} /> {q.classroom.name}
                  </>
                ) : (
                  <>
                    <Link2 size={11} /> {t("audience_link")}
                  </>
                )}
              </span>
              {q.password_required && !q.photo && (
                <span>
                  {t("password")}: <span className="font-mono font-semibold tracking-wider">{q.code}</span>
                </span>
              )}
              {q.opens_at && new Date(q.opens_at) > new Date() && (
                <span>
                  {t("opens_prefix")} {new Date(q.opens_at).toLocaleString()}
                </span>
              )}
              <span>
                {q.submissions_count ?? 0} {t("submissions")}
              </span>
            </p>
          </div>
          {!q.photo && (
            <button onClick={() => toggle(q)}>
              <StatusBadge q={q} />
            </button>
          )}
          <Link href={`/quizzes/${q.id}`} className="text-sm font-medium text-brand-600 hover:underline">
            {t("results")}
          </Link>
          <button
            onClick={() => remove(q.id)}
            aria-label={t("delete")}
            title={t("delete")}
            className="-m-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-ink-muted hover:text-danger md:min-h-8 md:min-w-8"
          >
            <Trash2 size={16} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
