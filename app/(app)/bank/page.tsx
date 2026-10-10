"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronDown, ChevronRight, Library, Plus, Search, Shapes, X } from "lucide-react";
import { api, ApiError, type BankQuestion, type BankTest, type QuestionSet } from "@/lib/api";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { Content } from "@/components/Content";
import { CodeLanguage } from "@/components/CodeLanguage";
import { codeLanguageAt, questionCodeLanguage } from "@/lib/codeLanguage";
import { FigureView } from "@/components/figures/FigureView";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * The question bank, the way a teacher remembers questions: by the test they
 * were in. Tests open to their questions; typing searches them all. A
 * question is one or two lines until opened; a "+" chooses it; one bar at the
 * bottom takes the chosen ones into a test — a new one, or one that exists
 * (straight into it when the bank was opened from a test).
 */

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

function Bank() {
  const { t } = useI18n();
  const router = useRouter();
  const into = Number(useSearchParams().get("into")) || null;

  const [subjects, setSubjects] = useState<string[]>([]);
  const [subject, setSubject] = useState<string | null>(null);
  const [tests, setTests] = useState<BankTest[] | null>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<{ items: BankQuestion[]; total: number } | null>(null);
  const [picked, setPicked] = useState<Map<number, BankQuestion>>(new Map());
  const [target, setTarget] = useState<QuestionSet | null>(null);
  const [sheet, setSheet] = useState<"picked" | "add" | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.questionBankFacets().then((f) => setSubjects(f.subjects), () => {});
    if (into) api.getSet(into).then(setTarget, () => {});
  }, [into]);

  useEffect(() => {
    let live = true;
    api.questionBankTests(subject ?? undefined, into ?? undefined).then(
      (list) => live && setTests(list),
      () => live && setTests([]),
    );
    return () => {
      live = false;
    };
  }, [subject, into]);

  // Typing settles for a moment before the search runs.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!search) return;
    let live = true;
    api.questionBank({ q: search, subject: subject ?? undefined, exclude_set: into ?? undefined }).then(
      (res) => live && setFound({ items: res.data, total: res.total }),
      () => live && setFound({ items: [], total: 0 }),
    );
    return () => {
      live = false;
    };
  }, [search, subject, into]);

  const toggle = (q: BankQuestion) =>
    setPicked((m) => {
      const next = new Map(m);
      if (next.has(q.id)) next.delete(q.id);
      else next.set(q.id, q);
      return next;
    });
  const pickAll = (list: BankQuestion[]) =>
    setPicked((m) => {
      const next = new Map(m);
      const all = list.every((q) => next.has(q.id));
      for (const q of list) {
        if (all) next.delete(q.id);
        else next.set(q.id, q);
      }
      return next;
    });

  async function addTo(setId: number) {
    setBusy(true);
    try {
      await api.addQuestionsToSet(setId, [...picked.keys()]);
      router.push(`/sets/${setId}`);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "…");
      setBusy(false);
    }
  }

  async function makeNew(title: string) {
    setBusy(true);
    try {
      router.push(`/sets/${(await api.newSetFromQuestions(title, [...picked.keys()])).id}`);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "…");
      setBusy(false);
    }
  }

  const searching = search !== "";
  // A test's variants are one test here.
  const groups = useMemo(() => {
    const by = new Map<string, BankTest[]>();
    for (const test of tests ?? []) {
      const key = test.group_id ?? `set-${test.id}`;
      by.set(key, [...(by.get(key) ?? []), test]);
    }
    return [...by.values()].map((v) => v.sort((a, b) => a.variant_number - b.variant_number));
  }, [tests]);

  return (
    <FadeIn className="mx-auto max-w-3xl px-4 py-8 pb-36">
      {into && (
        <Link href={`/sets/${into}`} className="text-sm text-ink-muted hover:text-ink">
          ← {t("bank_back_to_test")}
        </Link>
      )}
      <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">{t("bank_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{into && target ? t("bank_into").replace("{title}", target.title) : t("bank_intro_short")}</p>

      {/* Search, and the subjects as one row of chips — all the narrowing there is. */}
      <label className="relative mt-5 block">
        <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("bank_search")} className="mt-0 h-11 pl-10 pr-9" aria-label={t("bank_search")} />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label={t("bank_clear")} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink">
            <X size={16} />
          </button>
        )}
      </label>
      {subjects.length > 1 && (
        <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1">
          {[null, ...subjects].map((s) => (
            <button
              key={s ?? "all"}
              type="button"
              onClick={() => setSubject(s)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${subject === s ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-ink-secondary hover:border-line-strong"}`}
            >
              {s ?? t("bank_all")}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5">
        {searching ? (
          found === null ? (
            <SkeletonRows />
          ) : found.items.length === 0 ? (
            <EmptyState icon={Search} title={t("bank_none_found")} />
          ) : (
            <>
              <p className="mb-2 text-xs text-ink-muted">{t("bank_found").replace("{n}", String(found.total))}</p>
              <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
                {/* Found one by one, away from their test: each question's own code language. */}
                {found.items.map((q) => (
                  <CodeLanguage key={q.id} lang={questionCodeLanguage(q)}>
                    <QuestionRow q={q} picked={picked.has(q.id)} onToggle={() => toggle(q)} from={q.question_set.title} />
                  </CodeLanguage>
                ))}
              </ul>
            </>
          )
        ) : tests === null ? (
          <SkeletonRows />
        ) : tests.length === 0 ? (
          <EmptyState icon={Library} title={t("bank_empty")} description={t("bank_empty_hint")} />
        ) : (
          <ul className="space-y-2">
            {groups.map((variants) => (
              <TestGroup key={variants[0].id} variants={variants} picked={picked} onToggle={toggle} onPickAll={pickAll} />
            ))}
          </ul>
        )}
      </div>

      {/* The chosen ones: how many, and the one thing to do with them. Clear of the WhatsApp button. */}
      {picked.size > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-30 pl-4 pr-20 md:bottom-4 md:pl-64 lg:pr-24">
          <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-xl border border-line bg-surface p-2.5 pl-4 shadow-card">
            <button type="button" onClick={() => setSheet("picked")} className="min-w-0 text-left text-sm font-medium text-ink hover:text-brand-700">
              {t("bank_picked").replace("{n}", String(picked.size))} <span className="text-xs font-normal text-brand-600">{t("bank_see")}</span>
            </button>
            <Button className="ml-auto shrink-0" onClick={() => (into ? addTo(into) : setSheet("add"))} disabled={busy}>
              {into ? t("bank_add_here") : t("bank_add_to_test")}
            </Button>
          </div>
        </div>
      )}

      <Modal open={sheet === "picked"} onClose={() => setSheet(null)} title={t("bank_picked").replace("{n}", String(picked.size))}>
        <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
          {[...picked.values()].map((q) => (
            <li key={q.id} className="flex items-start gap-2 py-2 text-sm">
              <div className="line-clamp-2 min-w-0 flex-1 text-ink">
                <CodeLanguage lang={questionCodeLanguage(q)}>
                  <Content source={q.prompt} />
                </CodeLanguage>
              </div>
              <button type="button" onClick={() => toggle(q)} aria-label={t("bank_remove")} className="shrink-0 p-1 text-ink-muted hover:text-danger">
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      </Modal>

      <Modal open={sheet === "add"} onClose={() => setSheet(null)} title={t("bank_add_to_test")}>
        <AddTo onNew={makeNew} onExisting={addTo} busy={busy} />
      </Modal>
    </FadeIn>
  );
}

/** A test (all its variants), closed to one line; opened, its questions. */
function TestGroup({ variants, picked, onToggle, onPickAll }: { variants: BankTest[]; picked: Map<number, BankQuestion>; onToggle: (q: BankQuestion) => void; onPickAll: (list: BankQuestion[]) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [byVariant, setByVariant] = useState<BankQuestion[][] | null>(null);
  const test = variants[0];
  const all = byVariant?.flat() ?? [];
  const chosen = all.filter((q) => picked.has(q.id)).length;

  function toggleOpen() {
    setOpen((o) => !o);
    if (!byVariant)
      Promise.all(variants.map((v) => api.questionBank({ set: v.id }).then((res) => res.data))).then(setByVariant, () => setByVariant([]));
  }

  const meta = [
    test.subject,
    test.grade ? t("bank_grade_n").replace("{n}", test.grade) : null,
    t("bank_n_questions").replace("{n}", String(test.questions_count)),
    variants.length > 1 ? t("bank_n_variants").replace("{n}", String(variants.length)) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
      <button type="button" onClick={toggleOpen} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-subtle">
        {open ? <ChevronDown size={18} className="shrink-0 text-ink-muted" /> : <ChevronRight size={18} className="shrink-0 text-ink-muted" />}
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium text-ink">{test.title}</div>
          <div className="truncate text-xs text-ink-muted">{meta}</div>
        </div>
        {chosen > 0 && <span className="shrink-0 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-medium text-white">{chosen}</span>}
      </button>
      {open && (
        <div className="border-t border-line">
          {byVariant === null ? (
            <div className="p-4">
              <SkeletonRows />
            </div>
          ) : (
            byVariant.map((questions, vi) => (
              <div key={variants[vi].id}>
                <div className="flex items-center justify-between px-4 pt-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{variants.length > 1 ? `${t("an_variant")} ${variants[vi].variant_number}` : ""}</span>
                  <button type="button" onClick={() => onPickAll(questions)} className="text-xs font-medium text-brand-600 hover:underline">
                    {questions.every((q) => picked.has(q.id)) ? t("bank_unpick_all") : t("bank_pick_all")}
                  </button>
                </div>
                <ul className="divide-y divide-line">
                  {questions.map((q, i) => (
                    <CodeLanguage key={q.id} lang={codeLanguageAt(questions, i)}>
                      <QuestionRow q={q} n={i + 1} picked={picked.has(q.id)} onToggle={() => onToggle(q)} />
                    </CodeLanguage>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      )}
    </li>
  );
}

/** A question in two lines; opened, all of it with its answer. The "+" chooses it. */
function QuestionRow({ q, n, picked, onToggle, from }: { q: BankQuestion; n?: number; picked: boolean; onToggle: () => void; from?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const options = Array.isArray(q.options) ? q.options : [];
  const choice = q.type === "mcq" || q.type === "true_false";

  return (
    <li className={picked ? "bg-brand-50/50" : ""}>
      <div className="flex items-start gap-3 px-4 py-3">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={picked}
          aria-label={picked ? t("bank_remove") : t("bank_pick")}
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors ${picked ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong text-ink-secondary hover:border-brand-400 hover:text-brand-600"}`}
        >
          {picked ? <Check size={16} /> : <Plus size={16} />}
        </button>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-w-0 flex-1 text-left">
          <div className={`text-sm text-ink ${open ? "" : "line-clamp-2"}`}>
            {n !== undefined && <span className="mr-1 text-ink-muted">{n}.</span>}
            <Content source={q.prompt} />
          </div>
          {!open && (
            <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-muted">
              <span>{t(`qt_${q.type}` as MessageKey)}</span>
              {q.figure && (
                <span className="inline-flex items-center gap-0.5">
                  <Shapes size={11} /> {t("bank_has_figure")}
                </span>
              )}
              {from && <span className="truncate">· {from}</span>}
            </div>
          )}
        </button>
      </div>
      {open && (
        <div className="space-y-2 px-4 pb-4 pl-[3.75rem] text-sm">
          {q.figure && <FigureView figure={q.figure} className="max-w-[360px]" />}
          {choice ? (
            <ul className="space-y-0.5">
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
          ) : (
            q.answer && (
              <div className="text-ink-secondary">
                <span className="text-xs text-ink-muted">{t("answer_key_label")}: </span>
                <Content source={q.answer} />
              </div>
            )
          )}
          {from && <p className="text-xs text-ink-muted">{from}</p>}
        </div>
      )}
    </li>
  );
}

/** Where the chosen questions go: a new test (just a name), or one of the teacher's tests. */
function AddTo({ onNew, onExisting, busy }: { onNew: (title: string) => void; onExisting: (id: number) => void; busy: boolean }) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [sets, setSets] = useState<QuestionSet[] | null>(null);
  const [filter, setFilter] = useState("");
  useEffect(() => {
    api.listSets().then(
      (all) => setSets(all.filter((s) => s.status === "completed")),
      () => setSets([]),
    );
  }, []);
  const shown = useMemo(() => (sets ?? []).filter((s) => s.title.toLowerCase().includes(filter.toLowerCase())).slice(0, 40), [sets, filter]);

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) onNew(title.trim());
        }}
      >
        <div className="text-sm font-medium text-ink">{t("bank_new_test")}</div>
        <div className="mt-2 flex gap-2">
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("bank_new_title")} className="mt-0 flex-1" />
          <Button type="submit" disabled={busy || !title.trim()}>
            {t("bank_create")}
          </Button>
        </div>
      </form>
      <div>
        <div className="text-sm font-medium text-ink">{t("bank_existing_test")}</div>
        <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("bank_find_test")} className="mt-2" />
        <ul className="mt-2 max-h-64 space-y-0.5 overflow-y-auto">
          {sets === null ? (
            <li className="text-sm text-ink-muted">…</li>
          ) : (
            shown.map((s) => (
              <li key={s.id}>
                <button type="button" disabled={busy} onClick={() => onExisting(s.id)} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-subtle disabled:opacity-50">
                  <span className="text-ink">{s.title}</span>
                  {s.variant_number > 1 && (
                    <span className="text-ink-muted">
                      {" "}
                      · {t("an_variant")} {s.variant_number}
                    </span>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}

export default function BankPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Suspense fallback={<SkeletonRows />}>
        <Bank />
      </Suspense>
    </RequireRole>
  );
}
