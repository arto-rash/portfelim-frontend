"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { QuestionStats, QuizAnalysis } from "@/lib/api";
import { Content } from "@/components/Content";
import { CodeLanguage } from "@/components/CodeLanguage";
import { codeLanguageAt } from "@/lib/codeLanguage";
import { useI18n, type MessageKey } from "@/lib/i18n";

/**
 * A quiz's results read for the teacher: how the class did, which questions
 * were hard or easy, which wrong answer most fell for (the misconception to
 * teach again), which questions look broken, which skills are weak.
 */

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

const tone = (pct: number | null) =>
  pct === null ? "bg-slate-200" : pct >= 75 ? "bg-emerald-500" : pct >= 50 ? "bg-lime-500" : pct >= 30 ? "bg-amber-500" : "bg-red-500";

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "–" : `${String(Math.round(n)).replace(".", ",")}%`);

function minutes(seconds: number | null, t: (k: MessageKey) => string) {
  if (seconds === null) return "–";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m} ${t("minutes_short")}${s ? ` ${s} ${t("seconds_short")}` : ""}`;
}

export function QuizAnalysisView({ data }: { data: QuizAnalysis }) {
  const { t } = useI18n();
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const { summary, variants, skills } = data;
  const peak = Math.max(1, ...summary.distribution);

  if (!summary.submitted) return <p className="mt-6 text-sm text-slate-500">{t("no_submissions")}</p>;

  return (
    <div className="mt-6 space-y-6">
      {/* The class */}
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ["an_submitted", `${summary.submitted}${summary.started > summary.submitted ? ` / ${summary.started}` : ""}`],
            ["an_average", fmt(summary.average)],
            ["an_range", `${fmt(summary.lowest)} – ${fmt(summary.highest)}`],
            ["an_time", minutes(summary.median_seconds, t)],
          ] as [MessageKey, string][]
        ).map(([k, v]) => (
          <div key={k} className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-xs text-slate-500">{t(k)}</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{v}</div>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-slate-800">{t("an_distribution")}</h2>
        <div className="mt-3 flex h-28 items-end gap-1" role="img" aria-label={t("an_distribution")}>
          {summary.distribution.map((n, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] tabular-nums text-slate-500">{n || ""}</span>
              <div className={`w-full rounded-t ${tone(i * 10 + 5)}`} style={{ height: `${(n / peak) * 80}px`, minHeight: n ? 3 : 0 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1 text-[10px] text-slate-400">
          {summary.distribution.map((_, i) => (
            <span key={i} className="flex-1 text-center">
              {i * 10}
            </span>
          ))}
        </div>
      </section>

      {variants.length > 1 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-800">{t("an_variants")}</h2>
          <div className="mt-2 space-y-1.5">
            {variants.map((v) => (
              <Bar key={v.question_set_id} label={`${t("an_variant")} ${v.variant_number} · ${v.submissions}`} pct={v.average} />
            ))}
          </div>
        </section>
      )}

      {skills.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-800">{t("an_skills")}</h2>
          <p className="text-xs text-slate-500">{t("an_skills_hint")}</p>
          <div className="mt-2 space-y-1.5">
            {skills.map((s) => (
              <Bar key={s.skill} label={s.skill} pct={s.correct} />
            ))}
          </div>
        </section>
      )}

      {/* Question by question */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-800">{t("an_questions")}</h2>
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} className="accent-brand-600" />
            {t("an_only_flagged")}
          </label>
        </div>
        {variants.map((v) => {
          const shown = v.questions.filter((q) => !onlyFlagged || q.flags.length);
          return (
            <div key={v.question_set_id} className="mt-3 space-y-2">
              {variants.length > 1 && <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{`${t("an_variant")} ${v.variant_number}`}</div>}
              {shown.length === 0 && <p className="text-xs text-slate-500">{t("an_none_flagged")}</p>}
              {shown.map((q) => (
                <CodeLanguage key={q.id} lang={codeLanguageAt(v.questions, v.questions.indexOf(q))}>
                  <QuestionCard q={q} n={v.questions.indexOf(q) + 1} setId={v.question_set_id} />
                </CodeLanguage>
              ))}
            </div>
          );
        })}
      </section>
    </div>
  );
}

function Bar({ label, pct }: { label: string; pct: number | null }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-40 shrink-0 truncate text-slate-700 sm:w-56" title={label}>
        {label}
      </span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full ${tone(pct)}`} style={{ width: `${pct ?? 0}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right tabular-nums text-slate-600">{fmt(pct)}</span>
    </div>
  );
}

function QuestionCard({ q, n, setId }: { q: QuestionStats; n: number; setId: number }) {
  const { t } = useI18n();
  const total = (q.choices ?? []).reduce((a, b) => a + b, 0) + q.blank;
  return (
    <div className={`rounded-xl border bg-white p-4 ${q.flags.includes("suspicious") ? "border-red-200" : "border-slate-200"}`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{n}</span>
        <div className="min-w-0 flex-1 text-sm text-slate-800">
          <Content source={q.prompt} />
        </div>
        <div className="shrink-0 text-right">
          <div className="text-lg font-semibold tabular-nums text-slate-900">{fmt(q.correct)}</div>
          <div className="text-[11px] text-slate-500">{t("an_correct")}</div>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {q.flags.map((f) => (
          <span
            key={f}
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${f === "suspicious" ? "bg-red-100 text-red-700" : f === "hard" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700"}`}
          >
            {t(`an_flag_${f}`)}
          </span>
        ))}
        {q.skill && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{q.skill}</span>}
        {q.type === "open" && q.correct === null && <span className="text-[11px] text-slate-500">{t("an_open_wait")}</span>}
      </div>

      {q.choices && q.options && (
        <div className="mt-3 space-y-1">
          {q.options.map((opt, i) => {
            const count = q.choices![i] ?? 0;
            const right = i === q.correct_index;
            const trap = i === q.trap;
            return (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className={`w-5 shrink-0 font-semibold ${right ? "text-emerald-600" : trap ? "text-amber-600" : "text-slate-400"}`}>{LETTERS[i]}</span>
                <span className="min-w-0 flex-1 truncate text-slate-700">
                  <Content source={opt} />
                </span>
                <div className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-slate-100 sm:w-40">
                  <div className={`h-full ${right ? "bg-emerald-500" : trap ? "bg-amber-500" : "bg-slate-300"}`} style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
                </div>
                <span className="w-6 shrink-0 text-right tabular-nums text-slate-600">{count}</span>
              </div>
            );
          })}
          {q.blank > 0 && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="w-5 shrink-0">–</span>
              <span className="flex-1">{t("an_blank")}</span>
              <span className="w-6 text-right tabular-nums">{q.blank}</span>
            </div>
          )}
        </div>
      )}

      {q.trap !== null && (
        <p className="mt-2 text-xs text-amber-800">
          {t("an_trap").replace("{letter}", LETTERS[q.trap] ?? "?").replace("{n}", String(q.choices?.[q.trap] ?? 0))}
        </p>
      )}
      {q.flags.includes("suspicious") && (
        <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-red-50 px-2.5 py-2 text-xs text-red-800">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>
            {t("an_suspicious_hint")}{" "}
            <Link href={`/sets/${setId}`} className="font-semibold underline">
              {t("an_fix_key")}
            </Link>
          </span>
        </div>
      )}
    </div>
  );
}
