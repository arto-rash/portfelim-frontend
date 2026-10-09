"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, ImagePlus, X } from "lucide-react";
import { api, ApiError, type PaperExam } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { grayOf, jpegOf, signal } from "@/lib/omr/browser";
import { PPM, readPhoto, type PageRead, type SheetLayout } from "@/lib/omr/read";
import { Button } from "@/components/ui/Button";

/**
 * Reading answer sheets with the phone's camera (or from pictures): hold a
 * sheet in view and it is read, graded and saved by itself — a beep, a green
 * tick and the score — then the next one. It stops only to ask about a mark
 * it is not sure of, showing that part of the sheet, and (for sheets printed
 * without a name) offers to type the name it shows.
 */

type Saved = { sheetNo: number; name: string; total: number; max: number; graded: boolean; nameCrop?: string; code: string; page: number; read: PageRead["read"]; submissionId: number };
type Review = { result: PageRead; choices: Record<string, Record<string, number | string | null>> };

export function Scanner({ exam, onSaved, onClose }: { exam: PaperExam; onSaved: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const [mode, setMode] = useState<"camera" | "files">("camera");
  const [cameraError, setCameraError] = useState(false);
  const [status, setStatus] = useState<"looking" | "saving">("looking");
  const [hint, setHint] = useState<string | null>(null);
  const [last, setLast] = useState<Saved | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [fileQueue, setFileQueue] = useState<{ done: number; total: number; failed: number } | null>(null);
  const recent = useRef(new Map<string, number>());
  const busy = useRef(false);

  const layouts = exam.layouts ?? {};
  const anyLayout = Object.values(layouts)[0] as SheetLayout | undefined;
  const sheetByCode = new Map(exam.sheets.map((s) => [s.code, s]));
  const layoutFor = useCallback(
    (code: string): SheetLayout | null => {
      const s = exam.sheets.find((x) => x.code === code);
      return s ? ((exam.layouts ?? {})[String(s.question_set_id)] ?? null) : null;
    },
    [exam],
  );

  /** Saves a read page; returns false when it could not. */
  const save = useCallback(
    async (result: PageRead, read: PageRead["read"], name?: string) => {
      setStatus("saving");
      const sheet = sheetByCode.get(result.code)!;
      const layout = layoutFor(result.code)!;
      try {
        const res = await api.scanPaper(exam.id, { code: result.code, page: result.page, read, image: jpegOf(result.sheet, 0.7), name });
        const nb = layout.name_box;
        const nameCrop = !sheet.student_name && result.page === 1 ? jpegOf(result.sheet, 0.8, { x: (nb.x - 2) * PPM, y: (nb.y - 4) * PPM, w: (nb.w + 4) * PPM, h: (nb.h + 6) * PPM }) : undefined;
        setLast({ sheetNo: sheet.number, name: res.student_name, total: res.total, max: res.total_max, graded: res.fully_graded, nameCrop, code: result.code, page: result.page, read, submissionId: res.submission_id });
        setNameDraft("");
        recent.current.set(`${result.code}:${result.page}`, Date.now());
        signal(true);
        onSaved();
        return true;
      } catch (err) {
        setHint(err instanceof ApiError ? err.message : t("scan_save_failed"));
        signal(false);
        return false;
      } finally {
        setStatus("looking");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exam.id, layoutFor, onSaved],
  );

  /** One picture: read it, then save it — or ask about what is unsure first. */
  const handle = useCallback(
    async (pic: CanvasImageSource, fromCamera: boolean): Promise<"saved" | "review" | "none"> => {
      if (!anyLayout) return "none";
      const gray = grayOf(pic as never, fromCamera ? 1600 : 2400);
      if (!gray) return "none";
      const result = readPhoto(gray, layoutFor, anyLayout);
      if (typeof result === "string") {
        if (!fromCamera || result !== "no-sheet") setHint(t(`scan_err_${result.replace("-", "_")}` as never));
        return "none";
      }
      const key = `${result.code}:${result.page}`;
      if (fromCamera && Date.now() - (recent.current.get(key) ?? 0) < 8000) {
        setHint(t("scan_already"));
        return "none";
      }
      setHint(null);
      if (result.doubts.length) {
        signal(false);
        setReview({ result, choices: JSON.parse(JSON.stringify(result.read)) });
        return "review";
      }
      return (await save(result, result.read)) ? "saved" : "none";
    },
    [anyLayout, layoutFor, save, t],
  );

  // The camera: the back one, as sharp as it gives; a look every moment while nothing else is going on.
  useEffect(() => {
    if (mode !== "camera") return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let live = true;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then((s) => {
        if (!live) return s.getTracks().forEach((tr) => tr.stop());
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
        const tick = async () => {
          if (!live) return;
          if (!busy.current && video.current && video.current.readyState >= 2) {
            busy.current = true;
            try {
              await handle(video.current, true);
            } finally {
              busy.current = false;
            }
          }
          timer = setTimeout(tick, 350);
        };
        timer = setTimeout(tick, 600);
      })
      .catch(() => live && setCameraError(true));
    if (!navigator.mediaDevices) setTimeout(() => live && setCameraError(true), 0);
    return () => {
      live = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [mode, handle]);

  // While a question is being asked, the camera waits.
  useEffect(() => {
    busy.current = !!review;
  }, [review]);

  async function readFiles(files: FileList | null) {
    if (!files?.length) return;
    setMode("files");
    let failed = 0;
    setFileQueue({ done: 0, total: files.length, failed: 0 });
    for (let i = 0; i < files.length; i++) {
      try {
        const bitmap = await createImageBitmap(files[i]);
        const out = await handle(bitmap, false);
        if (out === "review") {
          // Wait for the teacher's answer before the next picture.
          await new Promise<void>((resolve) => {
            const check = setInterval(() => {
              if (!document.querySelector("[data-scan-review]")) {
                clearInterval(check);
                resolve();
              }
            }, 200);
          });
        } else if (out === "none") failed++;
      } catch {
        failed++;
      }
      setFileQueue({ done: i + 1, total: files.length, failed });
    }
  }

  async function finishReview(skip = false) {
    if (!review) return;
    const r = review;
    setReview(null);
    if (!skip) await save(r.result, r.choices);
  }

  async function saveName() {
    if (!last || !nameDraft.trim()) return;
    const res = await api.scanPaper(exam.id, { code: last.code, page: last.page, read: last.read, name: nameDraft.trim() }).catch(() => null);
    if (res) {
      setLast({ ...last, name: res.student_name, nameCrop: undefined });
      onSaved();
    }
  }

  const doubtText = (reason: "two" | "faint") => t(reason === "two" ? "scan_doubt_two" : "scan_doubt_faint");

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{exam.title}</div>
          <div className="text-xs text-white/60">{t("scan_count").replace("{n}", String(exam.sheets.filter((s) => s.read).length)).replace("{total}", String(exam.sheets.length))}</div>
        </div>
        <button type="button" onClick={onClose} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
          {t("scan_done")}
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        {mode === "camera" && !cameraError ? (
          <>
            <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
            {/* Where to hold the sheet. */}
            <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-dashed border-white/60" />
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            {cameraError && mode === "camera" && <p className="max-w-sm text-sm text-white/80">{t("scan_no_camera")}</p>}
            {fileQueue && (
              <p className="text-sm text-white/80">
                {t("scan_files_progress").replace("{done}", String(fileQueue.done)).replace("{total}", String(fileQueue.total))}
                {fileQueue.failed > 0 && ` · ${t("scan_files_failed").replace("{n}", String(fileQueue.failed))}`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* What just happened, and what to do now. */}
      <div className="space-y-2 bg-slate-900 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <p className="text-center text-sm text-white/80" aria-live="polite">
          {status === "saving" ? t("scan_saving") : hint ?? t(mode === "camera" ? "scan_hold" : "scan_files_hint")}
        </p>
        {last && (
          <div className="rounded-xl bg-emerald-500/15 p-3 ring-1 ring-emerald-400/40">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={20} className="shrink-0 text-emerald-400" />
              <div className="min-w-0 flex-1 truncate text-sm font-semibold">{last.name}</div>
              <div className="text-lg font-bold tabular-nums">
                {last.total} / {last.max}
              </div>
            </div>
            {!last.graded && <p className="mt-1 text-xs text-white/70">{t("scan_written_later")}</p>}
            {last.nameCrop && (
              <div className="mt-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- a picture made here, from the sheet */}
                <img src={last.nameCrop} alt={t("scan_name_crop")} className="w-full rounded bg-white" />
                <div className="mt-2 flex gap-2">
                  <input
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder={t("scan_type_name")}
                    className="min-w-0 flex-1 rounded-lg bg-white px-3 py-2 text-sm text-slate-900 outline-none"
                  />
                  <button type="button" onClick={saveName} disabled={!nameDraft.trim()} className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
                    {t("scan_save_name")}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
        <div className="flex gap-2">
          {mode !== "camera" && (
            <Button className="flex-1" onClick={() => (setCameraError(false), setMode("camera"))}>
              <Camera size={16} /> {t("scan_camera")}
            </Button>
          )}
          <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2.5 text-sm font-medium hover:bg-white/20">
            <ImagePlus size={16} /> {t("scan_files")}
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void readFiles(e.target.files)} />
          </label>
        </div>
      </div>

      {/* A mark it is not sure of: that part of the sheet, and a plain question. */}
      {review && (
        <div data-scan-review className="absolute inset-0 z-10 flex items-end bg-black/60 sm:items-center sm:justify-center">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 text-slate-900 sm:max-w-md sm:rounded-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{t("scan_check_title")}</h2>
              <button type="button" onClick={() => finishReview(true)} aria-label={t("close")} className="p-1 text-slate-400">
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              {t("scan_sheet_no").replace("{n}", String(sheetByCode.get(review.result.code)?.number ?? "?"))}
              {sheetByCode.get(review.result.code)?.student_name ? ` · ${sheetByCode.get(review.result.code)?.student_name}` : ""}
            </p>
            {review.result.doubts.map((d) => {
              const layout = layoutFor(review.result.code)!;
              const block = layout.blocks.find((b) => b.qid === d.qid)!;
              const field = block.fields.find((f) => f.key === d.key)!;
              const crop = jpegOf(review.result.sheet, 0.85, { x: (block.x - 3) * PPM, y: (block.y - 1) * PPM, w: (block.w + 4) * PPM, h: (block.h + 2) * PPM });
              const chosen = review.choices[String(d.qid)]?.[d.key] ?? null;
              const pick = (v: number | string | null) =>
                setReview({ ...review, choices: { ...review.choices, [String(d.qid)]: { ...review.choices[String(d.qid)], [d.key]: v } } });
              return (
                <div key={`${d.qid}:${d.key}`} className="mt-3 rounded-xl border border-slate-200 p-3">
                  <div className="text-sm font-medium">
                    {t("scan_question").replace("{n}", String(d.n))}
                    {block.type === "grid" ? ` · ${field.label}` : ""}: {doubtText(d.reason)}
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a picture made here, from the sheet */}
                  <img src={crop} alt="" className="mt-2 w-full rounded border border-slate-100" />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {field.bubbles.map((b) => (
                      <button
                        key={String(b.v)}
                        type="button"
                        onClick={() => pick(b.v)}
                        className={`h-10 min-w-10 rounded-full border px-3 text-sm font-semibold ${chosen === b.v ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300"}`}
                      >
                        {b.label}
                      </button>
                    ))}
                    <button type="button" onClick={() => pick(null)} className={`h-10 rounded-full border px-3 text-sm ${chosen === null ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300"}`}>
                      {t("scan_blank")}
                    </button>
                  </div>
                </div>
              );
            })}
            <Button className="mt-4 w-full" onClick={() => finishReview()}>
              {t("scan_save")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
