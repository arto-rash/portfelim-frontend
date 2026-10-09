"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Camera, CheckCircle2, Circle, Printer } from "lucide-react";
import { api, downloadPaperSheets, type PaperExam } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { Button } from "@/components/ui/Button";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";
import { Scanner } from "@/components/paper/Scanner";

/** A paper exam: read its sheets with the phone, see which are done, go to the results. */
function Paper() {
  const { t } = useI18n();
  const id = Number(useParams<{ id: string }>().id);
  const [exam, setExam] = useState<PaperExam | null>(null);
  const [scanning, setScanning] = useState(false);

  const load = useCallback(() => api.paperExam(id).then(setExam, () => setExam(null)), [id]);
  useEffect(() => {
    let live = true;
    api.paperExam(id).then((e) => live && setExam(e), () => {});
    return () => {
      live = false;
    };
  }, [id]);

  if (!exam) return <SkeletonCard />;
  const read = exam.sheets.filter((s) => s.read).length;

  return (
    <FadeIn className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/exams?tab=shared" className="text-sm text-ink-muted hover:text-ink">
        ← {t("all_quizzes")}
      </Link>
      <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">{exam.title}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("scan_count").replace("{n}", String(read)).replace("{total}", String(exam.sheets.length))}</p>

      <div className="mt-5 grid gap-2 sm:grid-cols-[2fr_1fr_1fr]">
        <Button size="lg" onClick={() => setScanning(true)}>
          <Camera size={18} /> {t("paper_read_sheets")}
        </Button>
        <Button variant="secondary" href={`/quizzes/${exam.id}`}>
          {t("view_results")}
        </Button>
        <Button variant="secondary" onClick={() => downloadPaperSheets(exam.id, `${exam.title} — ${t("paper_sheets_file")}.pdf`)}>
          <Printer size={15} /> {t("paper_print_sheets")}
        </Button>
      </div>
      <p className="mt-2 text-xs text-ink-muted">{t("paper_read_hint")}</p>

      <ul className="mt-6 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
        {exam.sheets.map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            {s.read ? <CheckCircle2 size={18} className="shrink-0 text-emerald-600" /> : <Circle size={18} className="shrink-0 text-ink-muted" />}
            <span className="w-8 shrink-0 tabular-nums text-ink-muted">№ {s.number}</span>
            <span className={`min-w-0 flex-1 truncate ${s.read ? "text-ink" : "text-ink-muted"}`}>{s.student_name ?? t("paper_no_name")}</span>
            {s.read ? (
              <span className="tabular-nums font-medium text-ink">
                {s.total} / {s.total_max}
                {s.fully_graded === false && <span className="ml-2 text-xs font-normal text-amber-700">{t("paper_to_grade")}</span>}
              </span>
            ) : (
              <span className="text-xs text-ink-muted">{t("paper_not_read")}</span>
            )}
          </li>
        ))}
      </ul>

      {scanning && <Scanner exam={exam} onSaved={() => void load()} onClose={() => setScanning(false)} />}
    </FadeIn>
  );
}

export default function PaperPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Paper />
    </RequireRole>
  );
}
