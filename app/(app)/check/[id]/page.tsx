"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, Check, ImagePlus, Loader2, Minus, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { api, ApiError, photoPage, type PaperItem, type PhotoCheck, type PhotoPaper } from "@/lib/api";
import { shrinkPhoto } from "@/lib/photo";
import { useI18n } from "@/lib/i18n";
import { useConfirm } from "@/components/ConfirmProvider";
import { Content } from "@/components/Content";
import { RequireRole } from "@/components/RequireRole";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

/**
 * One check: photograph a student's paper (one or more pages), send it, and
 * the next one — each paper is read in the background and shows its score
 * when ready. Tapping a paper shows what was read, question by question; the
 * teacher changes a letter or the points with a tap.
 */
function CheckView() {
  const { t } = useI18n();
  const id = Number(useParams<{ id: string }>().id);
  const [check, setCheck] = useState<PhotoCheck | null>(null);
  const [draft, setDraft] = useState<{ blob: Blob; url: string }[]>([]);
  const [name, setName] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openPaper, setOpenPaper] = useState<number | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  const load = useCallback(() => api.photoCheck(id).then(setCheck, () => {}), [id]);
  useEffect(() => {
    let live = true;
    api.photoCheck(id).then((c) => live && setCheck(c), () => {});
    return () => {
      live = false;
    };
  }, [id]);

  // While anything is being read, look again every few seconds.
  const reading = check?.papers.some((p) => p.status === "reading") ?? false;
  useEffect(() => {
    if (!reading) return;
    const timer = setInterval(() => void load(), 3000);
    return () => clearInterval(timer);
  }, [reading, load]);

  async function addPages(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const added = await Promise.all([...files].map(async (f) => {
      const blob = await shrinkPhoto(f);
      return { blob, url: URL.createObjectURL(blob) };
    }));
    setDraft((d) => [...d, ...added].slice(0, 8));
  }

  function clearDraft() {
    draft.forEach((d) => URL.revokeObjectURL(d.url));
    setDraft([]);
    setName("");
  }

  async function send() {
    setSending(true);
    setError(null);
    try {
      const paper = await api.addPhotoPaper(id, draft.map((d) => d.blob), name.trim() || undefined);
      setCheck((c) => (c ? { ...c, papers: [paper, ...c.papers] } : c));
      clearDraft();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("check_send_failed"));
    } finally {
      setSending(false);
    }
  }

  const replace = (paper: PhotoPaper) => setCheck((c) => (c ? { ...c, papers: c.papers.map((p) => (p.id === paper.id ? paper : p)) } : c));

  if (!check) return <SkeletonRows />;
  const paper = check.papers.find((p) => p.id === openPaper) ?? null;
  const cost = check.per_page * draft.length;

  return (
    <FadeIn className="mx-auto max-w-3xl px-4 py-8 pb-28">
      <Link href="/check" className="text-sm text-ink-muted hover:text-ink">
        ← {t("check_title")}
      </Link>
      <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">{check.title}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t(check.by_key ? "check_by_key" : "check_by_ai")}</p>

      {/* Hidden pickers: the phone's camera, or its photos. */}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => (void addPages(e.target.files), (e.target.value = ""))} />
      <input ref={gallery} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => (void addPages(e.target.files), (e.target.value = ""))} />

      {draft.length === 0 ? (
        <div className="mt-5 grid gap-2 sm:grid-cols-[2fr_1fr]">
          <Button size="lg" onClick={() => camera.current?.click()}>
            <Camera size={18} /> {t("check_shoot")}
          </Button>
          <Button size="lg" variant="secondary" onClick={() => gallery.current?.click()}>
            <ImagePlus size={18} /> {t("check_from_photos")}
          </Button>
          <p className="text-xs text-ink-muted sm:col-span-2">{t("check_shoot_hint")}</p>
        </div>
      ) : (
        // A student's pages, before sending: more pages, a name if wanted, then check.
        <div className="mt-5 rounded-[var(--radius-card)] border border-brand-200 bg-brand-50/40 p-4">
          <div className="text-sm font-medium text-ink">{t("check_pages").replace("{n}", String(draft.length))}</div>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {draft.map((d, i) => (
              <div key={d.url} className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element -- a photo just taken, not uploaded yet */}
                <img src={d.url} alt={`${i + 1}`} className="h-28 w-20 rounded-lg border border-line object-cover" />
                <button
                  type="button"
                  aria-label={t("bank_remove")}
                  onClick={() => setDraft((all) => all.filter((x) => x.url !== d.url))}
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-white p-0.5 text-ink-muted shadow ring-1 ring-line"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => camera.current?.click()} className="flex h-28 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong text-xs text-ink-muted hover:bg-surface">
              <Plus size={18} /> {t("check_add_page")}
            </button>
          </div>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("check_name_optional")} className="mt-3" />
          {error && <p className="mt-2 text-sm text-danger">{error}</p>}
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" onClick={clearDraft} disabled={sending}>
              {t("check_cancel")}
            </Button>
            <Button className="flex-1" onClick={send} disabled={sending}>
              {sending ? t("check_sending") : t("check_send")}
              {cost > 0 && !sending && <span className="ml-1 text-xs font-normal opacity-80">· {t("check_cost").replace("{n}", String(cost))}</span>}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-8">
        {check.papers.length > 0 && (
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-ink-secondary">{t("check_papers").replace("{n}", String(check.papers.length))}</h2>
            {check.quiz_id && (
              <Link href={`/quizzes/${check.quiz_id}`} className="text-sm font-medium text-brand-600 hover:underline">
                {t("view_results")} →
              </Link>
            )}
          </div>
        )}
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface empty:hidden">
          {check.papers.map((p) => (
            <li key={p.id}>
              <PaperRow paper={p} onOpen={() => setOpenPaper(p.id)} onRetry={() => api.retryPhotoPaper(id, p.id).then(replace, () => {})} />
            </li>
          ))}
        </ul>
      </div>

      <Modal open={!!paper && paper.status === "ready"} onClose={() => setOpenPaper(null)} title={paper?.student_name || t("check_no_name")}>
        {paper && <PaperReview checkId={id} paper={paper} onChange={replace} onDeleted={() => (setOpenPaper(null), void load())} />}
      </Modal>
    </FadeIn>
  );
}

function PaperRow({ paper, onOpen, onRetry }: { paper: PhotoPaper; onOpen: () => void; onRetry: () => void }) {
  const { t } = useI18n();
  if (paper.status === "reading") {
    return (
      <div className="flex items-center gap-3 px-4 py-3 text-sm">
        <Loader2 size={18} className="shrink-0 animate-spin text-brand-600" />
        <span className="flex-1 text-ink-secondary">{paper.student_name || t("check_no_name")}</span>
        <span className="text-xs text-ink-muted">{t("check_reading")}</span>
      </div>
    );
  }
  if (paper.status === "failed") {
    return (
      <div className="flex items-center gap-3 px-4 py-3 text-sm">
        <AlertTriangle size={18} className="shrink-0 text-amber-600" />
        <span className="min-w-0 flex-1 text-ink-secondary">{paper.error}</span>
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
          <RotateCcw size={14} /> {t("check_retry")}
        </button>
      </div>
    );
  }
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-surface-subtle">
      <Check size={18} className="shrink-0 text-emerald-600" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink">{paper.student_name || t("check_no_name")}</span>
        {paper.unsure > 0 && <span className="block text-xs text-amber-700">{t("check_unsure").replace("{n}", String(paper.unsure))}</span>}
      </span>
      <span className="text-base font-semibold tabular-nums text-ink">
        {fmt(paper.score)} / {fmt(paper.max_score)}
      </span>
    </button>
  );
}

const fmt = (n: number | null) => (n === null ? "–" : String(Math.round(n * 10) / 10).replace(".", ","));

/** What was read from a paper, question by question, and the teacher's corrections. */
function PaperReview({ checkId, paper, onChange, onDeleted }: { checkId: number; paper: PhotoPaper; onChange: (p: PhotoPaper) => void; onDeleted: () => void }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const [name, setName] = useState(paper.student_name ?? "");
  const [pages, setPages] = useState<string[]>([]);

  useEffect(() => {
    let live = true;
    const made: string[] = [];
    Promise.all(Array.from({ length: paper.pages }, (_, i) => photoPage(checkId, paper.id, i + 1).catch(() => ""))).then((urls) => {
      made.push(...urls);
      if (live) setPages(urls.filter(Boolean));
    });
    return () => {
      live = false;
      made.forEach((u) => u && URL.revokeObjectURL(u));
    };
  }, [checkId, paper.id, paper.pages]);

  const change = (items: { n: number; student_answer?: string; earned?: number }[]) => api.updatePhotoPaper(checkId, paper.id, { items }).then(onChange, () => {});
  const saveName = () => name.trim() !== (paper.student_name ?? "") && api.updatePhotoPaper(checkId, paper.id, { student_name: name.trim() || null }).then(onChange, () => {});

  async function remove() {
    if (!(await confirm({ message: t("check_delete_confirm"), confirmLabel: t("delete"), danger: true }))) return;
    await api.deletePhotoPaper(checkId, paper.id);
    onDeleted();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <label className="min-w-0 flex-1">
          <span className="text-xs text-ink-muted">{t("check_student")}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} placeholder={t("check_no_name")} className="mt-1" />
        </label>
        <div className="text-right">
          <div className="text-2xl font-bold tabular-nums text-ink">
            {fmt(paper.score)} / {fmt(paper.max_score)}
          </div>
        </div>
      </div>

      {pages.length > 0 && (
        <div className="flex gap-2 overflow-x-auto">
          {pages.map((u, i) => (
            <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- a private photo, fetched with the token */}
              <img src={u} alt={`${t("check_page")} ${i + 1}`} className="h-24 w-[4.5rem] rounded border border-line object-cover" />
            </a>
          ))}
        </div>
      )}

      <ul className="space-y-2">
        {paper.items.map((item) => (
          <ItemRow key={item.n} item={item} onAnswer={(a) => change([{ n: item.n, student_answer: a }])} onPoints={(e) => change([{ n: item.n, earned: e }])} />
        ))}
      </ul>

      <div className="flex justify-between border-t border-line pt-3">
        <button type="button" onClick={remove} className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-danger">
          <Trash2 size={14} /> {t("check_delete")}
        </button>
      </div>
    </div>
  );
}

/** One question: what was read, whether it is right, and a tap to change it. */
function ItemRow({ item, onAnswer, onPoints }: { item: PaperItem; onAnswer: (a: string) => void; onPoints: (p: number) => void }) {
  const { t } = useI18n();
  const right = item.earned >= item.max && item.max > 0;
  const partly = item.earned > 0 && !right;
  const unsure = item.confidence < 0.7;
  const step = item.max <= 2 ? 0.5 : 1;
  // The controls only where they are wanted: on an unsure answer, or after "Fix".
  const [editing, setEditing] = useState(unsure);

  return (
    <li className={`rounded-xl border p-3 text-sm ${unsure ? "border-amber-300 bg-amber-50/60" : "border-line"}`}>
      <div className="flex items-start gap-2">
        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white ${right ? "bg-emerald-500" : partly ? "bg-amber-500" : "bg-red-400"}`}>
          {right ? <Check size={12} /> : partly ? <Minus size={12} /> : <X size={12} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-ink">
            <span className="text-ink-muted">{item.n}.</span> <Content source={item.question} />
          </div>
          <div className="mt-1 text-ink-secondary">
            <span className="text-xs text-ink-muted">{t("check_answered")}:</span> <span className="font-medium text-ink">{item.student_answer || "—"}</span>
            {!right && item.correct_answer && (
              <span className="ml-2 text-xs text-emerald-700">
                {t("check_correct")}: {item.correct_answer}
              </span>
            )}
          </div>
          {(unsure || item.note) && <div className="mt-1 text-xs text-amber-800">{unsure ? t("check_look") : ""}{item.note ? ` ${item.note}` : ""}</div>}
          {item.by === "ai" && <div className="mt-1 text-[11px] text-ink-muted">{t("check_by_ai_mark")}</div>}
        </div>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="tabular-nums text-ink-secondary">
            {fmt(item.earned)}/{fmt(item.max)}
          </span>
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} className="text-xs font-medium text-brand-600 hover:underline">
              {t("check_fix")}
            </button>
          )}
        </span>
      </div>

      {/* A choice question: the letters, to say what the student really marked. Anything else: the points. */}
      {!editing ? null : item.options?.length ? (
        <div className="mt-2 flex flex-wrap gap-1.5 pl-7">
          {item.options.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => onAnswer(l)}
              className={`h-9 min-w-9 rounded-full border px-2 text-sm font-semibold ${item.student_answer === l ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong text-ink-secondary hover:border-brand-400"}`}
            >
              {l}
            </button>
          ))}
          <button type="button" onClick={() => onAnswer("-")} className={`h-9 rounded-full border px-3 text-xs ${!item.student_answer || item.student_answer === "-" ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong text-ink-muted"}`}>
            {t("check_no_answer")}
          </button>
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-2 pl-7">
          <span className="text-xs text-ink-muted">{t("check_points")}</span>
          <button type="button" aria-label="−" onClick={() => onPoints(Math.max(0, item.earned - step))} className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong">
            <Minus size={14} />
          </button>
          <span className="w-10 text-center tabular-nums">{fmt(item.earned)}</span>
          <button type="button" aria-label="+" onClick={() => onPoints(Math.min(item.max, item.earned + step))} className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong">
            <Plus size={14} />
          </button>
          <button type="button" onClick={() => onPoints(right ? 0 : item.max)} className="ml-1 text-xs font-medium text-brand-600 hover:underline">
            {right ? t("check_mark_wrong") : t("check_mark_right")}
          </button>
        </div>
      )}
    </li>
  );
}

export default function CheckIdPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <CheckView />
    </RequireRole>
  );
}
