"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, TriangleAlert } from "lucide-react";
import { api, avatarSrc, type AdminExamDetail, type MatchPair, type Question } from "@/lib/api";
import { bakuDay, dayToDate, fmtBakuDateTime, fmtDate } from "@/lib/date";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { Content } from "@/components/Content";
import { FigureView } from "@/components/figures/FigureView";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

function when(iso: string, lang: string): string {
  const day = fmtDate(dayToDate(bakuDay(iso)), lang, { day: "numeric", month: "short", year: "numeric" });
  return `${day}, ${fmtBakuDateTime(iso, lang, { hour: "2-digit", minute: "2-digit" })}`;
}

/** One question as the student would see it, with the key and the checks' marks. */
function QuestionCard({ q, n }: { q: Question; n: number }) {
  const { t } = useI18n();
  const options = q.options as string[];
  const several = q.meta?.ambiguous ?? [];

  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-md bg-surface-subtle px-2 py-0.5 font-semibold text-ink-secondary">Q{n}</span>
        <span className="text-ink-muted">{t(`qt_${q.type}` as MessageKey)}</span>
        <span className="ml-auto text-ink-muted">{t("admin_exam_points").replace("{n}", String(q.points))}</span>
      </div>

      {q.passage && (
        <div className="mt-3 rounded-lg bg-surface-subtle p-3 text-sm text-ink-secondary">
          <Content source={q.passage} />
        </div>
      )}
      <div className="mt-3 text-[15px] text-ink">
        <Content source={q.prompt} />
      </div>
      {q.figure && <FigureView figure={q.figure} className="mt-3" />}

      {(q.type === "mcq" || q.type === "true_false") && (
        <div className="mt-3 space-y-1.5">
          {options.map((opt, oi) => {
            const right = opt === q.answer;
            return (
              <div
                key={oi}
                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                  right ? "border-emerald-300 bg-emerald-50" : several.includes(LETTERS[oi]) ? "border-amber-300 bg-amber-50" : "border-line"
                }`}
              >
                <span className="w-4 shrink-0 text-ink-muted">{LETTERS[oi]}</span>
                <div className="min-w-0 flex-1">
                  <Content source={opt} />
                  {q.option_figures?.[oi] && <FigureView figure={q.option_figures[oi]} className="mt-2 max-w-48" />}
                </div>
                {right && <Check size={16} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden />}
              </div>
            );
          })}
        </div>
      )}

      {q.type === "matching" && (
        <div className="mt-3 space-y-1.5 text-sm">
          {(q.options as MatchPair[]).map((p, pi) => (
            <div key={pi} className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2">
              <Content source={p.l} />
              <span className="text-ink-muted">→</span>
              <Content source={p.r} />
            </div>
          ))}
        </div>
      )}

      {q.type === "ordering" && (
        <ol className="mt-3 list-decimal space-y-1.5 pl-6 text-sm">
          {options.map((o, oi) => (
            <li key={oi}>
              <Content source={o} />
            </li>
          ))}
        </ol>
      )}

      {(q.type === "fill_blank" || q.type === "open") && q.answer && (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm">
          <span className="font-medium text-emerald-800">{t(q.type === "open" ? "admin_exam_model_answer" : "admin_exam_answer")}: </span>
          <Content source={q.answer} />
          {(q.meta?.accept?.length ?? 0) > 0 && (
            <p className="mt-1 text-xs text-emerald-800">
              {t("admin_exam_also_accepted")} {q.meta?.accept?.join(", ")}
            </p>
          )}
        </div>
      )}
      {q.answer_figure && <FigureView figure={q.answer_figure} className="mt-3" />}

      {several.length > 1 ? (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
          <span>
            {t("key_several")} <span className="font-medium">{several.join(", ")}</span>
          </span>
        </p>
      ) : (
        q.meta?.check_key && (
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
            <span>
              {t("key_check_note")}
              {q.meta.key_suggestion && (
                <>
                  {" "}
                  {t("key_check_suggestion")} <Content source={q.meta.key_suggestion} />
                </>
              )}
            </span>
          </p>
        )
      )}

      {q.explanation && (
        <div className="mt-3 border-t border-line pt-3 text-sm text-ink-secondary">
          <span className="font-medium text-ink">{t("explanation_label")}: </span>
          <Content source={q.explanation} />
        </div>
      )}
    </div>
  );
}

function AdminExam() {
  const { t, lang } = useI18n();
  const id = Number(useParams<{ id: string }>().id);
  const [exam, setExam] = useState<AdminExamDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    let live = true;
    api
      .adminExam(id)
      .then((e) => {
        if (!live) return;
        setExam(e);
        // Open on the variant that was clicked.
        setTab(Math.max(0, e.variants.findIndex((v) => v.id === id)));
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id]);

  if (failed) return <p className="mx-auto max-w-3xl px-4 py-10 text-center text-sm text-ink-muted">{t("admin_no_exams")}</p>;
  if (!exam) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <SkeletonRows rows={6} />
      </div>
    );
  }

  const variant = exam.variants[tab] ?? exam.variants[0];

  return (
    <FadeIn className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/admin/exams" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft size={15} /> {t("admin_exams_title")}
      </Link>

      <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">{exam.title}</h1>
      {exam.instructions && <p className="mt-2 text-sm text-ink-secondary">“{exam.instructions}”</p>}
      <p className="mt-2 text-xs text-ink-muted">
        {[exam.subject, exam.grade, exam.language, exam.purpose === "homework" ? t("admin_exams_only_homework") : null].filter(Boolean).join(" · ")}
      </p>
      {exam.user && (
        <Link href={`/admin/users/${exam.user.id}`} className="mt-3 inline-flex min-h-11 items-center gap-2.5 rounded-lg hover:opacity-80">
          <Avatar name={exam.user.name} src={avatarSrc(exam.user.avatar_slug)} size="sm" />
          <span>
            <span className="block text-sm font-medium text-brand-700">{exam.user.name}</span>
            <span className="block text-xs text-ink-muted">{when(exam.created_at, lang)}</span>
          </span>
        </Link>
      )}

      {exam.variants.length > 1 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {exam.variants.map((v, vi) => (
            <button
              key={v.id}
              onClick={() => setTab(vi)}
              className={`min-h-11 rounded-full px-4 text-sm font-medium transition-colors ${
                vi === tab ? "bg-brand-600 text-white" : "border border-line bg-surface text-ink-secondary hover:bg-surface-subtle"
              }`}
            >
              {t("admin_exam_variant").replace("{n}", String(v.variant_number ?? vi + 1))}
            </button>
          ))}
        </div>
      )}

      {variant.status === "failed" && (
        <div className="mt-5 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">
          <Badge tone="danger" size="sm">
            {t("admin_exam_failed")}
          </Badge>{" "}
          {variant.error_message}
        </div>
      )}
      {variant.refine_instruction && (
        <p className="mt-4 text-sm text-ink-secondary">
          <span className="font-medium text-ink">{t("admin_exam_refined")}</span> “{variant.refine_instruction}”
        </p>
      )}

      <div className="mt-5 space-y-4">
        {variant.questions.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-muted">{t("admin_exam_no_questions")}</p>
        ) : (
          variant.questions.map((q, qi) => <QuestionCard key={q.id} q={q} n={qi + 1} />)
        )}
      </div>
    </FadeIn>
  );
}

export default function AdminExamPage() {
  return (
    <RequireAdmin>
      <AdminExam />
    </RequireAdmin>
  );
}
