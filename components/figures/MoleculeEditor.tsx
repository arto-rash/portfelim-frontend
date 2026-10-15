"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { MOLECULES, moleculeAt, moleculeDef, moleculeViews, renderMolecule, viewOf, type MoleculeDef, type MoleculeFigure, type MoleculeMark, type MoleculeView } from "@/lib/figures/molecule";
import { controlCompactClasses } from "@/components/ui/Field";
import { IconSegment } from "./kit/IconSegment";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { HEAD, tile } from "./kit/controls";

/**
 * Molecules: pick one from the library (search by name or formula), how to
 * draw it (structural formula, ball-and-stick model, electron dots), then
 * tap atoms and bonds to number or hide them; the name and formula under it
 * are off unless asked, since they often are the answer.
 */

export const MOLECULE_STARTER: MoleculeFigure = { v: 1, kind: "molecule", id: "h2o" };


/** "C2H5OH" with real subscripts. */
function Formula({ text }: { text: string }) {
  return (
    <span>
      {text.split(/(\d+)/).map((p, i) => (/^\d+$/.test(p) ? <sub key={i} className="text-[0.72em]">{p}</sub> : <span key={i}>{p}</span>))}
    </span>
  );
}

/** Small pictures for the three views. */
const ViewIcon: Record<MoleculeView, () => React.ReactElement> = {
  structural: () => (
    <svg width="34" height="24" viewBox="0 0 34 24" aria-hidden>
      <text x="1" y="16" fontSize="11" fontWeight="600" fill="currentColor">H</text>
      <line x1="10" y1="12" x2="14" y2="12" stroke="currentColor" strokeWidth="1.4" />
      <text x="14.5" y="16" fontSize="11" fontWeight="600" fill="currentColor">O</text>
      <line x1="23.5" y1="12" x2="27" y2="12" stroke="currentColor" strokeWidth="1.4" />
      <text x="27" y="16" fontSize="11" fontWeight="600" fill="currentColor">H</text>
    </svg>
  ),
  ballstick: () => (
    <svg width="34" height="24" viewBox="0 0 34 24" aria-hidden>
      <line x1="8" y1="17" x2="17" y2="9" stroke="currentColor" strokeWidth="2" opacity="0.6" />
      <line x1="26" y1="17" x2="17" y2="9" stroke="currentColor" strokeWidth="2" opacity="0.6" />
      <circle cx="17" cy="9" r="6" fill="#e23838" />
      <circle cx="7" cy="17" r="4" fill="#ffffff" stroke="currentColor" strokeWidth="1" />
      <circle cx="27" cy="17" r="4" fill="#ffffff" stroke="currentColor" strokeWidth="1" />
    </svg>
  ),
  lewis: () => (
    <svg width="34" height="24" viewBox="0 0 34 24" aria-hidden>
      <text x="17" y="16.5" fontSize="12" fontWeight="600" textAnchor="middle" fill="currentColor">O</text>
      {[[14, 4], [20, 4], [14, 21], [20, 21], [8.5, 10], [8.5, 15], [25.5, 10], [25.5, 15]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.4" fill="currentColor" />
      ))}
      <text x="2" y="16.5" fontSize="10" fill="currentColor">H</text>
      <text x="27" y="16.5" fontSize="10" fill="currentColor">H</text>
    </svg>
  ),
};

export function MoleculeEditor({ figure, onChange }: { figure: MoleculeFigure; onChange: (next: MoleculeFigure) => void }) {
  const { t, lang: uiLang } = useI18n();
  const [tap, setTap] = useState<"number" | "hide">("number");
  const [query, setQuery] = useState("");
  const rendered = useMemo(() => renderMolecule(figure), [figure]);
  const def = moleculeDef(figure.id) ?? moleculeDef("h2o")!;
  const view = viewOf(figure);
  const lang = figure.lang ?? (uiLang as "az" | "ru" | "en");
  const marks = figure.marks ?? [];
  const set = (patch: Partial<MoleculeFigure>) => onChange({ ...figure, ...patch });

  /** Another molecule: its atoms are others, so the marks go; the view stays when it has one. */
  const pick = (m: MoleculeDef) => {
    if (m.id === figure.id) return;
    const next: MoleculeFigure = { ...figure, id: m.id, marks: undefined };
    if (figure.view && !moleculeViews(m).includes(figure.view)) next.view = undefined;
    onChange(next);
    setQuery("");
  };

  const same = (m: MoleculeMark, key: { atom?: number; bond?: number }) => (key.atom !== undefined ? m.atom === key.atom : m.bond === key.bond);

  /** Marks with this atom's or bond's mark replaced (null removes it); numbers stay 1, 2, 3… */
  const withMark = (key: { atom?: number; bond?: number }, next: MoleculeMark | null) => {
    const rest = marks.filter((m) => !same(m, key));
    const all = (next && (next.n !== undefined || next.hidden) ? [...rest, next] : rest).map((m) => ({ ...m }));
    all.filter((m) => m.n !== undefined).sort((a, b) => a.n! - b.n!).forEach((m, i) => (m.n = i + 1));
    return all.length ? all : undefined;
  };

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const svg = e.currentTarget.querySelector("svg");
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const k = rendered.width / box.width;
    const hit = moleculeAt(figure, (e.clientX - box.left) * k, (e.clientY - box.top) * k);
    if (!hit) return;
    const m = marks.find((x) => same(x, hit)) ?? { ...hit };
    if (tap === "number") set({ marks: withMark(hit, { ...m, n: m.n !== undefined ? undefined : Math.max(0, ...marks.map((x) => x.n ?? 0)) + 1 }) });
    else set({ marks: withMark(hit, { ...m, hidden: m.hidden ? undefined : true }) });
  };

  const q = query.trim().toLowerCase();
  const plain = (s: string) => s.toLowerCase().replace(/[()]/g, "");
  const found = q
    ? MOLECULES.filter((m) => plain(m.formula).includes(plain(q)) || [m.names.az, m.names.ru, m.names.en, ...(m.also ?? [])].some((n) => n.toLowerCase().includes(q)))
    : MOLECULES;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div className="space-y-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("mol_find")} className={`w-full max-w-xs ${controlCompactClasses}`} />
        {(["inorganic", "organic"] as const).map((g) => {
          const list = found.filter((m) => m.group === g);
          if (!list.length) return null;
          return (
            <div key={g} className="space-y-1">
              <p className={HEAD}>{t((g === "inorganic" ? "mol_inorganic" : "mol_organic"))}</p>
              <div role="radiogroup" aria-label={t((g === "inorganic" ? "mol_inorganic" : "mol_organic"))} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
                {list.map((m) => (
                  <button key={m.id} type="button" role="radio" aria-checked={figure.id === m.id} onClick={() => pick(m)} className={`${tile(figure.id === m.id)} min-h-11 shrink-0 gap-0 px-3 py-1 md:min-h-10`}>
                    <span className="text-sm font-semibold leading-tight">
                      <Formula text={m.formula} />
                    </span>
                    <span className="whitespace-nowrap text-[10.5px] leading-tight">{m.names[lang]}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {!found.length && <p className="text-xs text-ink-muted">{t("mol_none")}</p>}
      </div>

      <KindTiles
        label={t("mol_view")}
        value={view}
        onChange={(v) => set({ view: v === "structural" ? undefined : v })}
        items={moleculeViews(def).map((v) => {
          const Icon = ViewIcon[v];
          return { id: v, label: t(`mol_view_${v}`), icon: <Icon /> };
        })}
      />

      <div
        data-figure-editor="molecule"
        onClick={onTap}
        className="max-w-[400px] cursor-pointer overflow-hidden rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      <div className="flex flex-wrap items-center gap-2">
        <IconSegment
          label={t("mol_tap")}
          value={tap}
          onChange={setTap}
          options={[
            { id: "number", label: t("mol_tap_number"), icon: <span className="grid h-6 w-6 place-items-center rounded-full border-[1.5px] border-current text-xs font-bold">1</span> },
            { id: "hide", label: t("mol_tap_hide"), icon: <span className="text-base font-bold">?</span> },
          ]}
        />
      </div>
      <p className="text-xs text-ink-muted">{t((tap === "number" ? "mol_hint_number" : "mol_hint_hide"))}</p>

      <div className="space-y-1">
        <p className={HEAD}>{t("fig_stats_show")}</p>
        <div className="flex flex-wrap gap-2">
          <IconToggle on={!!figure.show?.formula} onChange={(on) => set({ show: { ...figure.show, formula: on || undefined } })} symbol={<Formula text={def.formula.length <= 5 ? def.formula : "H2O"} />} label={t("mol_show_formula")} />
          <IconToggle on={!!figure.show?.name} onChange={(on) => set({ show: { ...figure.show, name: on || undefined } })} symbol="Ab" label={t("mol_show_name")} />
        </div>
      </div>
      {marks.length > 0 && (
        <button type="button" onClick={() => set({ marks: undefined })} className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-3.5 text-sm text-ink-secondary hover:text-danger md:min-h-9">
          {t("mol_clear")}
        </button>
      )}
    </div>
  );
}
