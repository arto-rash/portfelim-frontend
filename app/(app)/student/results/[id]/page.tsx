"use client";

import { FigureView } from "@/components/figures/FigureView";
import { VennAnswerView } from "@/components/figures/VennAnswerInput";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { api, ApiError, type StudentSubmissionDetail } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { AnswerReview } from "@/components/AnswerReview";
import { Content } from "@/components/Content";
import { CodeLanguage } from "@/components/CodeLanguage";
import { codeLanguageAt } from "@/lib/codeLanguage";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";

function ResultDetail() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useI18n();

  const [detail, setDetail] = useState<StudentSubmissionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .studentSubmission(id)
      .then(setDetail)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Not found."));
  }, [id]);

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-ink-muted">{error}</div>
    );
  }
  if (!detail) return <SkeletonRows />;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Link href="/student" className="text-sm text-ink-muted hover:text-ink">
        ← {t("student_home_title")}
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{detail.quiz_title}</h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            {detail.submitted_at ? new Date(detail.submitted_at).toLocaleString() : ""}
          </p>
        </div>
        <div className="rounded-xl bg-brand-50 px-4 py-2 text-center">
          <div className="font-display text-xl font-bold text-brand-700">
            {detail.total} / {detail.total_max}
          </div>
          {!detail.fully_graded && <div className="text-[11px] text-ink-muted">{t("partially_graded")}</div>}
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {detail.questions.map((q, qi) => (
          <CodeLanguage key={q.id} lang={codeLanguageAt(detail.questions, qi)}>
          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="font-medium text-ink">
                <span className="mr-2 rounded bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-ink-secondary">
                  Q{qi + 1}
                </span>
                <Content source={q.prompt} />
                {q.figure && <FigureView figure={q.figure} className="mt-3" />}
              </div>
              {q.type !== "open" ? (
                q.is_correct ? (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 text-xs font-medium text-success">
                    <Check size={12} /> {q.points}
                  </span>
                ) : (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-danger-bg px-2 py-0.5 text-xs font-medium text-danger">
                    <X size={12} /> {q.earned ?? 0} / {q.points}
                  </span>
                )
              ) : (
                <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                  {q.awarded !== null ? `${q.awarded} / ${q.points}` : t("awaiting_grade")}
                </span>
              )}
            </div>

            {q.type !== "open" ? (
              <AnswerReview q={q} />
            ) : (
              <div className="mt-3 space-y-2 text-sm">
                <div className="rounded-lg bg-surface-muted px-3 py-2">
                  <div className="text-xs font-medium text-ink-muted">{t("your_answer")}</div>
                  {q.meta?.venn_input && q.figure?.kind === "venn" ? (
                    <div className="mt-1">
                      <VennAnswerView figure={q.figure} value={q.student_text} />
                    </div>
                  ) : (
                    <p className="mt-0.5 whitespace-pre-wrap text-ink">{q.student_text || "–"}</p>
                  )}
                </div>
                {q.feedback && (
                  <div className="rounded-lg bg-brand-50 px-3 py-2">
                    <div className="text-xs font-medium text-brand-700">{t("feedback_label")}</div>
                    <p className="mt-0.5 text-ink">{q.feedback}</p>
                  </div>
                )}
                {q.correct_answer && (
                  <div className="rounded-lg bg-success-bg px-3 py-2">
                    <div className="text-xs font-medium text-success">{t("answer_key_label")}</div>
                    <div className="mt-0.5 text-ink">
                      <Content source={q.correct_answer} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {q.explanation && (
              <div className="mt-3 border-t border-line pt-2 text-sm text-ink-secondary">
                <span className="text-xs font-medium text-ink-muted">{t("explanation_label")}: </span>
                <Content source={q.explanation} />
              </div>
            )}
          </div>
          </CodeLanguage>
        ))}
      </div>
    </div>
  );
}

export default function StudentResultPage() {
  return (
    <RequireRole roles={["student"]}>
      <ResultDetail />
    </RequireRole>
  );
}
