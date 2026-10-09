"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Library, Search, SlidersHorizontal } from "lucide-react";
import { api, ApiError, type BankFilters, type BankQuestion, type QuestionSet, type QuestionType } from "@/lib/api";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { Content } from "@/components/Content";
import { FigureView } from "@/components/figures/FigureView";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * The question bank: every question the teacher has made, in any test,
 * found by what it says and filtered by subject, grade, type, skill. Chosen
 * questions are copied into a test (or a new one) — the original tests stay
 * as they were. Opened from a test (?into=), it adds straight to that test.
 */

const TYPES: QuestionType[] = ["mcq", "true_false", "fill_blank", "matching", "ordering", "open"];
const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

function Bank() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const into = Number(params.get("into")) || null;

  const [filters, setFilters] = useState<BankFilters>({});
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<BankQuestion[] | null>(null);
  const [page, setPage] = useState({ current: 1, last: 1, total: 0 });
  const [facets, setFacets] = useState<{ subjects: string[]; grades: string[]; skills: string[]; total: number } | null>(null);
  const [picked, setPicked] = useState<Map<number, BankQuestion>>(new Map());
  const [target, setTarget] = useState<QuestionSet | null>(null);
  const [busy, setBusy] = useState(false);
  const [choosing, setChoosing] = useState<"add" | "new" | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    api.questionBankFacets().then(setFacets, () => setFacets({ subjects: [], grades: [], skills: [], total: 0 }));
    if (into) api.getSet(into).then(setTarget, () => {});
  }, [into]);

  // Typing settles for a moment before the search runs.
  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.q === query ? f : { ...f, q: query || undefined })), 300);
    return () => clearTimeout(timer);
  }, [query]);

  // A new search starts from the first page.
  useEffect(() => {
    let live = true;
    api.questionBank({ ...filters, exclude_set: into ?? undefined, page: 1 }).then(
      (res) => {
        if (!live) return;
        setItems(res.data);
        setPage({ current: res.current_page, last: res.last_page, total: res.total });
      },
      () => live && setItems([]),
    );
    return () => {
      live = false;
    };
  }, [filters, into]);

  async function more() {
    const res = await api.questionBank({ ...filters, exclude_set: into ?? undefined, page: page.current + 1 });
    setItems((prev) => [...(prev ?? []), ...res.data]);
    setPage({ current: res.current_page, last: res.last_page, total: res.total });
  }

  const toggle = (q: BankQuestion) =>
    setPicked((m) => {
      const next = new Map(m);
      if (next.has(q.id)) next.delete(q.id);
      else next.set(q.id, q);
      return next;
    });
  const set = (patch: Partial<BankFilters>) => setFilters((f) => ({ ...f, ...patch }));

  async function addTo(setId: number) {
    setBusy(true);
    try {
      await api.addQuestionsToSet(setId, [...picked.keys()]);
      router.push(`/sets/${setId}`);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Could not add.");
      setBusy(false);
    }
  }

  async function makeNew(title: string) {
    setBusy(true);
    try {
      const created = await api.newSetFromQuestions(title, [...picked.keys()]);
      router.push(`/sets/${created.id}`);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Could not create.");
      setBusy(false);
    }
  }

  const filtered = Boolean(filters.q || filters.subject || filters.grade || filters.type || filters.skill || filters.figure);
  /** How many filters are set (shown on the phone's filter button). */
  const active = [filters.subject, filters.grade, filters.type, filters.skill, filters.figure].filter(Boolean).length;

  return (
    <FadeIn className="mx-auto max-w-5xl px-4 py-8 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("bank_title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {into && target ? t("bank_into").replace("{title}", target.title) : t("bank_intro").replace("{n}", String(facets?.total ?? "…"))}
          </p>
        </div>
        {into && (
          <Link href={`/sets/${into}`} className="text-sm text-ink-muted hover:text-ink">
            ← {t("bank_back_to_test")}
          </Link>
        )}
      </div>

      {/* Search first; on a phone the filters wait behind one button. */}
      <div className="mt-5 flex gap-2">
        <label className="relative block flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("bank_search")} className="mt-0 pl-9" aria-label={t("bank_search")} />
        </label>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm sm:hidden ${active ? "border-brand-400 bg-brand-50 text-brand-700" : "border-line-strong text-ink-secondary"}`}
        >
          <SlidersHorizontal size={15} /> {t("bank_filters")}
          {active > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[11px] text-white">{active}</span>}
        </button>
      </div>
      <div className={`${showFilters ? "grid" : "hidden"} mt-2 gap-2 sm:grid sm:grid-cols-3`}>
        <Select value={filters.subject ?? ""} onChange={(e) => set({ subject: e.target.value || undefined })} className="mt-0" aria-label={t("bank_subject")}>
          <option value="">{t("bank_any_subject")}</option>
          {facets?.subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select value={filters.grade ?? ""} onChange={(e) => set({ grade: e.target.value || undefined })} className="mt-0" aria-label={t("bank_grade")}>
          <option value="">{t("bank_any_grade")}</option>
          {facets?.grades.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </Select>
        <Select value={filters.type ?? ""} onChange={(e) => set({ type: (e.target.value as QuestionType) || undefined })} className="mt-0" aria-label={t("bank_type")}>
          <option value="">{t("bank_any_type")}</option>
          {TYPES.map((ty) => (
            <option key={ty} value={ty}>
              {t(`qt_${ty}` as MessageKey)}
            </option>
          ))}
        </Select>
      </div>
      <div className={`${showFilters ? "flex" : "hidden"} mt-2 flex-wrap items-center gap-3 text-sm sm:flex`}>
        {(facets?.skills.length ?? 0) > 0 && (
          <Select value={filters.skill ?? ""} onChange={(e) => set({ skill: e.target.value || undefined })} className="mt-0 max-w-xs" aria-label={t("bank_skill")}>
            <option value="">{t("bank_any_skill")}</option>
            {facets!.skills.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        )}
        <label className="flex items-center gap-1.5 text-ink-secondary">
          <input type="checkbox" checked={!!filters.figure} onChange={(e) => set({ figure: e.target.checked || undefined })} className="accent-brand-600" />
          {t("bank_with_figure")}
        </label>
      </div>
      {items && <p className="mt-2 text-xs text-ink-muted">{t("bank_found").replace("{n}", String(page.total))}</p>}

      {/* Questions */}
      <div className="mt-5 space-y-2">
        {items === null ? (
          <SkeletonCard />
        ) : items.length === 0 ? (
          <EmptyState icon={Library} title={filtered ? t("bank_none_found") : t("bank_empty")} description={filtered ? undefined : t("bank_empty_hint")} />
        ) : (
          items.map((q) => <BankCard key={q.id} q={q} picked={picked.has(q.id)} onToggle={() => toggle(q)} />)
        )}
      </div>
      {items && page.current < page.last && (
        <div className="mt-4 text-center">
          <Button variant="secondary" onClick={more}>
            {t("bank_more")}
          </Button>
        </div>
      )}

      {/* What to do with the chosen ones (clear of the WhatsApp button on the right). */}
      {picked.size > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-30 pl-4 pr-20 md:bottom-4 md:pl-64 lg:pr-24">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3 shadow-card">
            <span className="text-sm font-medium text-ink">{t("bank_picked").replace("{n}", String(picked.size))}</span>
            <button type="button" onClick={() => setPicked(new Map())} className="text-xs text-ink-muted hover:text-ink">
              {t("bank_clear")}
            </button>
            <span className="ml-auto flex flex-wrap gap-2">
              {into ? (
                <Button onClick={() => addTo(into)} disabled={busy}>
                  {t("bank_add_here")}
                </Button>
              ) : (
                <>
                  <Button variant="secondary" onClick={() => setChoosing("add")} disabled={busy}>
                    {t("bank_add_to_test")}
                  </Button>
                  <Button onClick={() => setChoosing("new")} disabled={busy}>
                    {t("bank_new_test")}
                  </Button>
                </>
              )}
            </span>
          </div>
        </div>
      )}

      <Modal open={choosing === "add"} onClose={() => setChoosing(null)} title={t("bank_add_to_test")}>
        <ChooseTest onChoose={(id) => addTo(id)} busy={busy} />
      </Modal>
      <Modal open={choosing === "new"} onClose={() => setChoosing(null)} title={t("bank_new_test")}>
        <NewTest onCreate={makeNew} busy={busy} />
      </Modal>
    </FadeIn>
  );
}

function BankCard({ q, picked, onToggle }: { q: BankQuestion; picked: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const options = Array.isArray(q.options) ? q.options : [];
  const choice = q.type === "mcq" || q.type === "true_false";
  return (
    <div className={`rounded-xl border bg-surface p-4 transition-colors ${picked ? "border-brand-400 ring-1 ring-brand-200" : "border-line"}`}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={picked}
          aria-label={t("bank_pick")}
          onClick={onToggle}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${picked ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white"}`}
        >
          {picked && <Check size={14} />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-sm text-ink">
            <Content source={q.prompt} />
          </div>
          {q.figure && <FigureView figure={q.figure} className="mt-2 max-w-[320px]" />}
          {choice && (
            <ul className="mt-2 space-y-0.5 text-sm">
              {options.map((o, i) => {
                const text = typeof o === "string" ? o : "";
                const right = text === q.answer;
                return (
                  <li key={i} className={`flex gap-1.5 ${right ? "font-medium text-emerald-700" : "text-ink-secondary"}`}>
                    <span className="w-4 shrink-0">{LETTERS[i]}</span>
                    <Content source={text} />
                  </li>
                );
              })}
            </ul>
          )}
          {!choice && q.answer && (
            <div className="mt-2 text-xs text-ink-muted">
              {t("answer_key_label")}: <Content source={q.answer} />
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
            <span className="rounded-full bg-slate-100 px-2 py-0.5">{t(`qt_${q.type}` as MessageKey)}</span>
            {q.meta?.skill && <span className="rounded-full bg-slate-100 px-2 py-0.5">{q.meta.skill}</span>}
            <Link href={`/sets/${q.question_set.id}`} className="truncate hover:text-brand-600 hover:underline">
              {q.question_set.title}
              {q.question_set.variant_number > 1 ? ` · ${t("an_variant")} ${q.question_set.variant_number}` : ""}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChooseTest({ onChoose, busy }: { onChoose: (id: number) => void; busy: boolean }) {
  const { t } = useI18n();
  const [sets, setSets] = useState<QuestionSet[] | null>(null);
  const [filter, setFilter] = useState("");
  useEffect(() => {
    api.listSets().then((all) => setSets(all.filter((s) => s.status === "completed")), () => setSets([]));
  }, []);
  const shown = useMemo(() => (sets ?? []).filter((s) => s.title.toLowerCase().includes(filter.toLowerCase())).slice(0, 50), [sets, filter]);
  return (
    <div>
      <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("bank_find_test")} className="mt-0" />
      <ul className="mt-3 max-h-80 space-y-1 overflow-y-auto">
        {sets === null ? (
          <li className="text-sm text-ink-muted">…</li>
        ) : (
          shown.map((s) => (
            <li key={s.id}>
              <button type="button" disabled={busy} onClick={() => onChoose(s.id)} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-subtle disabled:opacity-50">
                <span className="font-medium text-ink">{s.title}</span>
                {s.variant_number > 1 && <span className="text-ink-muted"> · {t("an_variant")} {s.variant_number}</span>}
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

function NewTest({ onCreate, busy }: { onCreate: (title: string) => void; busy: boolean }) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) onCreate(title.trim());
      }}
    >
      <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("bank_new_title")} className="mt-0" />
      <div className="mt-4 flex justify-end">
        <Button type="submit" disabled={busy || !title.trim()}>
          {t("bank_create")}
        </Button>
      </div>
    </form>
  );
}

export default function BankPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Suspense fallback={<SkeletonCard />}>
        <Bank />
      </Suspense>
    </RequireRole>
  );
}
