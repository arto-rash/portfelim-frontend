"use client";

import { useEffect, useMemo, useState } from "react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { diagramReady, loadDiagram, renderDiagram } from "@/lib/figures/diagram";
import { DIAGRAMS, diagramDef, type DiagramSubject } from "@/lib/figures/diagrams";
import type { DiagramFigure } from "@/lib/figures/types";
import { IconSegment } from "./kit/IconSegment";
import { KindTiles } from "./kit/KindTiles";
import { HEAD, tile } from "./kit/controls";

/**
 * A diagram from the library: choose the drawing (pictures, by subject),
 * then tap its parts — each tap numbers a part (in tap order; tapping again
 * takes the number off and closes the gap), or colours it in. Labels are
 * numbers (students name them), names, or empty boxes to write in.
 */

export const DIAGRAM_STARTER: DiagramFigure = { v: 1, kind: "diagram", id: "heart", numbered: [] };

const SUBJECTS: DiagramSubject[] = ["body", "plant", "cell", "lab"];

export function DiagramEditor({ figure, onChange }: { figure: DiagramFigure; onChange: (next: DiagramFigure) => void }) {
  const { t } = useI18n();
  const def = diagramDef(figure.id) ?? DIAGRAMS[0];
  const lang = figure.lang ?? "az";
  const [subject, setSubject] = useState<DiagramSubject>(def.subject);
  const [tap, setTap] = useState<"number" | "highlight">("number");
  const [loaded, setLoaded] = useState(0);
  const ready = diagramReady(figure);
  useEffect(() => {
    if (ready) return;
    let live = true;
    loadDiagram(figure).then(
      () => live && setLoaded((n) => n + 1),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [figure, ready]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `loaded` redraws once the art has arrived
  const rendered = useMemo(() => (ready ? renderDiagram(figure) : null), [figure, ready, loaded]);

  const set = (patch: Partial<DiagramFigure>) => onChange({ ...figure, ...patch });
  const numbered = figure.numbered ?? [];
  /** Numbers 1, 2, 3… in the order kept: no gaps after one is taken off. */
  const renumber = (list: { part: string }[]) => list.map((x, i) => ({ part: x.part, n: i + 1 }));

  const toggle = (part: string) => {
    if (tap === "highlight") {
      const hl = figure.highlight ?? [];
      const next = hl.includes(part) ? hl.filter((h) => h !== part) : [...hl, part];
      return set({ highlight: next.length ? next : undefined });
    }
    const has = numbered.some((x) => x.part === part);
    set({ numbered: renumber(has ? numbered.filter((x) => x.part !== part) : [...numbered, { part }]) });
  };

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const hit = (e.target as Element).closest?.("[data-el]")?.getAttribute("data-el") ?? "";
    const [what, part] = hit.split(":");
    // A part of the drawing, or a label already on it (tapping a label takes its number off).
    if ((what === "part" || what === "label") && part) toggle(part);
  };

  const choose = (id: string) => {
    if (id === figure.id) return;
    onChange({ v: 1, kind: "diagram", id, numbered: [], ...(figure.labels ? { labels: figure.labels } : {}), ...(figure.lang ? { lang: figure.lang } : {}) });
  };

  const subjects = SUBJECTS.filter((s) => DIAGRAMS.some((d) => d.subject === s));
  const names = new Map(def.parts.map((p) => [p.id, p.names[lang]]));

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      {/* The library: a subject, then its drawings as pictures. */}
      <div className="space-y-2">
        {subjects.length > 1 && (
          <div role="tablist" className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
            {subjects.map((s) => (
              <button key={s} type="button" role="tab" aria-selected={subject === s} onClick={() => setSubject(s)} className={`${tile(subject === s)} min-h-11 px-3.5 text-sm md:min-h-9`}>
                {t(`diag_subject_${s}` as MessageKey)}
              </button>
            ))}
          </div>
        )}
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
          {DIAGRAMS.filter((d) => d.subject === subject).map((d) => (
            <button key={d.id} type="button" aria-pressed={d.id === figure.id} onClick={() => choose(d.id)} className={`${tile(d.id === figure.id)} w-24 shrink-0 gap-1 p-1.5`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- our own small SVG */}
              <img src={`/diagrams/${d.id}.svg`} alt="" className="h-16 w-full object-contain" />
              <span className="text-center text-[11px] leading-tight">{d.title[lang]}</span>
            </button>
          ))}
        </div>
      </div>

      {rendered ? (
        <div
          data-figure-editor="diagram"
          onClick={onTap}
          className="max-w-[640px] cursor-pointer overflow-hidden rounded-lg border border-line bg-white [&_[data-el^='part:']:hover]:opacity-80 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: rendered.svg }}
        />
      ) : (
        <div aria-busy="true" className="aspect-[4/3] max-w-[640px] animate-pulse rounded-lg border border-line bg-white" />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <IconSegment
          label={t("diag_tap")}
          value={tap}
          onChange={setTap}
          options={[
            { id: "number", label: t("diag_tap_number"), icon: <span className="grid h-6 w-6 place-items-center rounded-full border-[1.5px] border-current text-xs font-bold">1</span> },
            { id: "highlight", label: t("diag_tap_highlight"), icon: <span className="h-5 w-5 rounded-md border-2 border-orange-500 bg-yellow-200" /> },
          ]}
        />
        <p className="min-w-0 flex-1 text-xs text-ink-muted">{t(tap === "number" ? "diag_hint_number" : "diag_hint_highlight")}</p>
      </div>

      {/* What is numbered, in order: tap one to take its number off. */}
      <div className="space-y-1.5">
        {numbered.length ? (
          <div className="flex flex-wrap gap-1.5">
            {numbered.map((x) => (
              <button key={x.part} type="button" onClick={() => set({ numbered: renumber(numbered.filter((y) => y.part !== x.part)) })} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-sm text-ink hover:border-red-300 hover:text-danger md:min-h-9">
                <span className="grid h-7 w-7 place-items-center rounded-full border-[1.5px] border-current text-xs font-bold">{x.n}</span>
                {names.get(x.part)} <span aria-hidden className="text-ink-muted">×</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-secondary">{t("diag_none_yet")}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {numbered.length < def.parts.length && (
            <button type="button" onClick={() => set({ numbered: renumber([...numbered, ...def.parts.filter((p) => !numbered.some((x) => x.part === p.id)).map((p) => ({ part: p.id }))]) })} className="inline-flex min-h-11 items-center rounded-full border border-brand-200 bg-brand-50 px-3.5 text-sm text-brand-700 hover:bg-brand-100 md:min-h-9">
              {t("diag_number_all")}
            </button>
          )}
          {(numbered.length > 0 || (figure.highlight?.length ?? 0) > 0) && (
            <button type="button" onClick={() => set({ numbered: [], highlight: undefined })} className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-3.5 text-sm text-ink-secondary hover:text-danger md:min-h-9">
              {t("diag_clear")}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <p className={HEAD}>{t("diag_labels")}</p>
        <KindTiles
          label={t("diag_labels")}
          value={figure.labels ?? "numbers"}
          onChange={(labels) => set({ labels: labels === "numbers" ? undefined : labels })}
          items={[
            { id: "numbers" as const, label: t("diag_labels_numbers"), icon: <span className="grid h-6 w-6 place-items-center rounded-full border-[1.5px] border-current text-xs font-bold">1</span> },
            { id: "names" as const, label: t("diag_labels_names"), icon: <span className="text-sm font-semibold">Ab</span> },
            { id: "blanks" as const, label: t("diag_labels_blanks"), icon: <span className="h-4 w-8 rounded border-[1.5px] border-current" /> },
          ]}
        />
      </div>
    </div>
  );
}
