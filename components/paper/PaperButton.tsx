"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, FileText, Printer } from "lucide-react";
import { api, ApiError, downloadGroupZip, downloadPaperSheets, type PaperExam } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

/**
 * "Write it on paper": one question (who is writing — names, or just how
 * many), then what to print, then where to read the sheets back. Neighbours
 * get different variants by themselves; nothing else to set.
 */
export function PaperButton({ groupId, title }: { groupId: string; title: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState<"names" | "count">("names");
  const [names, setNames] = useState("");
  const [count, setCount] = useState(25);
  const [exam, setExam] = useState<PaperExam | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = names.split(/\r?\n/).map((n) => n.trim()).filter(Boolean);
  const ready = who === "names" ? list.length > 0 : count > 0;

  async function make() {
    setBusy(true);
    setError(null);
    try {
      setExam(await api.createPaper(groupId, who === "names" ? { title, names: list } : { title, count }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "…");
    } finally {
      setBusy(false);
    }
  }

  async function print(kind: "sheets" | "tests") {
    setBusy(true);
    try {
      if (kind === "sheets" && exam) await downloadPaperSheets(exam.id, `${title} — ${t("paper_sheets_file")}.pdf`);
      else await downloadGroupZip(groupId, "pdf", `${title} — ${t("paper_tests_file")}.zip`, true);
    } finally {
      setBusy(false);
    }
  }

  const close = () => {
    setOpen(false);
    setExam(null);
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="font-medium text-brand-600 hover:underline">
        {t("paper_button")}
      </button>

      <Modal open={open} onClose={close} title={exam ? t("paper_ready_title") : t("paper_title")}>
        {!exam ? (
          <div>
            <p className="text-sm text-ink-secondary">{t("paper_intro")}</p>

            <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("paper_who")}>
              {(["names", "count"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={who === k}
                  onClick={() => setWho(k)}
                  className={`rounded-xl border px-3 py-3 text-left text-sm ${who === k ? "border-brand-500 bg-brand-50 text-brand-800 ring-1 ring-brand-200" : "border-line bg-surface text-ink-secondary hover:border-line-strong"}`}
                >
                  <div className="font-semibold">{t(k === "names" ? "paper_by_names" : "paper_by_count")}</div>
                  <div className="mt-0.5 text-xs text-ink-muted">{t(k === "names" ? "paper_by_names_hint" : "paper_by_count_hint")}</div>
                </button>
              ))}
            </div>

            {who === "names" ? (
              <label className="mt-4 block">
                <span className="text-sm font-medium text-ink">{t("paper_names_label")}</span>
                <textarea
                  value={names}
                  onChange={(e) => setNames(e.target.value)}
                  rows={7}
                  placeholder={t("paper_names_example")}
                  className="mt-1 w-full rounded-lg border border-line-strong px-3 py-2 text-sm outline-none focus:border-brand-500"
                />
                <span className="text-xs text-ink-muted">{t("paper_names_count").replace("{n}", String(list.length))}</span>
              </label>
            ) : (
              <label className="mt-4 flex items-center gap-3">
                <span className="text-sm font-medium text-ink">{t("paper_count_label")}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={300}
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(300, Number(e.target.value) || 1)))}
                  className="w-24 rounded-lg border border-line-strong px-3 py-2 text-sm outline-none focus:border-brand-500"
                />
              </label>
            )}

            {error && <p className="mt-3 text-sm text-danger">{error}</p>}
            <Button className="mt-5 w-full" onClick={make} disabled={!ready || busy}>
              {busy ? "…" : t("paper_make")}
            </Button>
          </div>
        ) : (
          <div>
            <p className="text-sm text-ink-secondary">{t("paper_ready_intro").replace("{n}", String(exam.sheets.length))}</p>
            <ol className="mt-4 space-y-3">
              <li className="rounded-xl border border-line p-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Printer size={16} /> 1. {t("paper_step_print")}
                </div>
                {/* How many copies of each variant the pile needs. */}
                <p className="mt-1 text-xs text-ink-muted">
                  {Object.entries(
                    exam.sheets.reduce<Record<number, number>>((acc, s) => ({ ...acc, [s.question_set_id]: (acc[s.question_set_id] ?? 0) + 1 }), {}),
                  )
                    .map(([, n], i) => t("paper_copies").replace("{v}", String(i + 1)).replace("{n}", String(n)))
                    .join(" · ")}
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Button variant="secondary" onClick={() => print("tests")} disabled={busy}>
                    <FileText size={15} /> {t("paper_print_tests")}
                  </Button>
                  <Button onClick={() => print("sheets")} disabled={busy}>
                    <Printer size={15} /> {t("paper_print_sheets")}
                  </Button>
                </div>
              </li>
              <li className="rounded-xl border border-line p-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Camera size={16} /> 2. {t("paper_step_read")}
                </div>
                <p className="mt-1 text-xs text-ink-muted">{t("paper_step_read_hint")}</p>
                <Link href={`/paper/${exam.id}`} className="mt-2 inline-block text-sm font-medium text-brand-600 hover:underline">
                  {t("paper_go_read")} →
                </Link>
              </li>
            </ol>
          </div>
        )}
      </Modal>
    </>
  );
}
