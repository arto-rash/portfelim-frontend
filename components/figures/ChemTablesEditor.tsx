"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { ANIONS, CATIONS, MARK_FILLS, PART_ANIONS, PART_CATIONS, ionParts, renderSolubility, solubilityAt, solubilityIons, type SolubilityFigure, type SolubilityMark } from "@/lib/figures/solubility";
import { activityAt, activitySymbols, renderActivity, SERIES, type ActivityFigure, type ActivityMark } from "@/lib/figures/activity";
import { phAt, renderPh, type PhFigure, type PhMarker } from "@/lib/figures/ph";
import { controlCompactClasses } from "@/components/ui/Field";
import { NumberField } from "./NumberField";
import { AddButton } from "./kit/Buttons";
import { IconSegment } from "./kit/IconSegment";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { HEAD, tile } from "./kit/controls";

/**
 * Chemistry tables: the solubility table, the metal activity series and the
 * pH scale. Each is tapped like the periodic table: colour, number or hide
 * a cell; the pH scale takes a tap on the bar as a new pointer.
 */

export const SOLUBILITY_STARTER: SolubilityFigure = { v: 1, kind: "solubility", view: "part", cations: [...PART_CATIONS], anions: [...PART_ANIONS] };
/** Two rows by default: one row of 20 symbols is too small to read on a phone. */
export const ACTIVITY_STARTER: ActivityFigure = { v: 1, kind: "activity", view: "wrap" };
export const PH_STARTER: PhFigure = { v: 1, kind: "ph" };

type Tap = "color" | "number" | "hide";
type Color = keyof typeof MARK_FILLS;
const SWATCHES = Object.keys(MARK_FILLS) as Color[];

/** A mark list with one mark replaced (null removes it); numbers stay 1, 2, 3… */
function withMark<M extends { n?: number; hidden?: boolean; color?: Color }>(marks: M[], same: (m: M) => boolean, next: M | null): M[] | undefined {
  const rest = marks.filter((m) => !same(m));
  const all = (next && (next.color || next.n !== undefined || next.hidden) ? [...rest, next] : rest).map((m) => ({ ...m }));
  all
    .filter((m) => m.n !== undefined)
    .sort((a, b) => a.n! - b.n!)
    .forEach((m, i) => (m.n = i + 1));
  return all.length ? all : undefined;
}

/** What a tap does to a mark in the chosen mode. */
function tapped<M extends { n?: number; hidden?: boolean; color?: Color }>(m: M, marks: M[], tap: Tap, color: Color): M {
  if (tap === "color") return { ...m, color: m.color === color ? undefined : color };
  if (tap === "number") return { ...m, n: m.n !== undefined ? undefined : Math.max(0, ...marks.map((x) => x.n ?? 0)) + 1 };
  return { ...m, hidden: m.hidden ? undefined : true };
}

/** A point of the drawing under a tap, in the figure's own units. */
function svgPoint(e: React.MouseEvent<HTMLDivElement>, width: number): [number, number] | null {
  const svg = e.currentTarget.querySelector("svg");
  if (!svg) return null;
  const box = svg.getBoundingClientRect();
  const k = width / box.width;
  return [(e.clientX - box.left) * k, (e.clientY - box.top) * k];
}

/** The colour / number / hide strip with its swatches and a one-line hint. */
function TapControls({ tap, setTap, color, setColor, hints }: { tap: Tap; setTap: (t: Tap) => void; color: Color; setColor: (c: Color) => void; hints: Record<Tap, string> }) {
  const { t } = useI18n();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <IconSegment
          label={t("pt_tap")}
          value={tap}
          onChange={setTap}
          options={[
            { id: "color", label: t("pt_tap_color"), icon: <span className="h-5 w-5 rounded border border-amber-700" style={{ background: MARK_FILLS[color] }} /> },
            { id: "number", label: t("pt_tap_number"), icon: <span className="grid h-6 w-6 place-items-center rounded-full border-[1.5px] border-current text-xs font-bold">1</span> },
            { id: "hide", label: t("pt_tap_hide"), icon: <span className="text-base font-bold">?</span> },
          ]}
        />
        {tap === "color" && (
          <span className="flex gap-1.5">
            {SWATCHES.map((c) => (
              <button key={c} type="button" aria-label={c} aria-pressed={color === c} onClick={() => setColor(c)} className={`h-11 w-11 rounded-full border-2 md:h-9 md:w-9 ${color === c ? "border-brand-600 ring-2 ring-brand-200" : "border-white"}`} style={{ background: MARK_FILLS[c] }} />
            ))}
          </span>
        )}
      </div>
      <p className="text-xs text-ink-muted">{hints[tap]}</p>
    </>
  );
}

function ClearButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-3.5 text-sm text-ink-secondary hover:text-danger md:min-h-9">
      {t("pt_clear")}
    </button>
  );
}

/** An ion as chemists write it: NH₄⁺, SO₄²⁻. */
function Ion({ id }: { id: string }) {
  const [formula, charge] = ionParts(id);
  return (
    <span className="whitespace-nowrap">
      {(formula.match(/\d+|\D+/g) ?? []).map((p, i) => (/^\d/.test(p) ? <sub key={i}>{p}</sub> : <span key={i}>{p}</span>))}
      <sup>{charge}</sup>
    </span>
  );
}

/** A small grid icon: the whole table, or a few rows and columns. */
function GridIcon({ cols, rows }: { cols: number; rows: number }) {
  const s = 22 / Math.max(cols, rows);
  const cells: React.ReactElement[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push(<rect key={`${r}-${c}`} x={1 + c * s} y={1 + r * s + (22 - rows * s) / 2} width={s - 0.8} height={s - 0.8} fill="currentColor" opacity={(r + c) % 3 === 0 ? 0.75 : 0.4} />);
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      {cells}
    </svg>
  );
}

/**
 * The solubility table: the whole table or a few picked rows and columns
 * (fits a phone), then tap cells to colour, number or hide them.
 */
export function SolubilityEditor({ figure, onChange }: { figure: SolubilityFigure; onChange: (next: SolubilityFigure) => void }) {
  const { t } = useI18n();
  const [tap, setTap] = useState<Tap>("hide");
  const [color, setColor] = useState<Color>("yellow");
  const rendered = useMemo(() => renderSolubility(figure), [figure]);
  const view = figure.view ?? "full";
  const marks = figure.marks ?? [];
  const set = (patch: Partial<SolubilityFigure>) => onChange({ ...figure, ...patch });
  const shown = solubilityIons(figure);

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const p = svgPoint(e, rendered.width);
    const cell = p && solubilityAt(figure, p[0], p[1]);
    if (!cell) return;
    const same = (m: SolubilityMark) => m.cation === cell.cation && m.anion === cell.anion;
    set({ marks: withMark(marks, same, tapped(marks.find(same) ?? { ...cell }, marks, tap, color)) });
  };

  /** Turns one ion on or off in the part view; at least one row and one column stay. */
  const toggle = (key: "cations" | "anions", id: string) => {
    const now = shown[key];
    const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
    if (!next.length) return;
    const keep = { ...shown, [key]: next };
    set({ [key]: next, marks: withMark(marks, (m) => !keep.cations.includes(m.cation) || !keep.anions.includes(m.anion), null) });
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <KindTiles
        label={t("chemt_sol_view")}
        value={view}
        onChange={(v) => set(v === "full" ? { view: undefined } : { view: "part", cations: figure.cations?.length ? figure.cations : [...PART_CATIONS], anions: figure.anions?.length ? figure.anions : [...PART_ANIONS] })}
        items={[
          { id: "full" as const, label: t("chemt_sol_full"), icon: <GridIcon cols={7} rows={5} /> },
          { id: "part" as const, label: t("chemt_sol_part"), icon: <GridIcon cols={3} rows={3} /> },
        ]}
      />

      <div
        data-figure-editor="solubility"
        onClick={onTap}
        className={`max-w-[860px] cursor-pointer overflow-x-auto rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${view === "full" ? "[&>svg]:min-w-[680px]" : "max-w-[420px]"}`}
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      {view === "part" && (
        <div className="space-y-2">
          {(["cations", "anions"] as const).map((key) => (
            <div key={key} className="space-y-1">
              <p className={HEAD}>{t(key === "cations" ? ("chemt_sol_cations") : ("chemt_sol_anions"))}</p>
              <div className="flex flex-wrap gap-1.5">
                {(key === "cations" ? CATIONS : ANIONS).map((id) => (
                  <button key={id} type="button" aria-pressed={shown[key].includes(id)} onClick={() => toggle(key, id)} className={`${tile(shown[key].includes(id))} min-h-11 min-w-11 px-2.5 text-sm md:min-h-9 md:min-w-9`}>
                    <Ion id={id} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <TapControls tap={tap} setTap={setTap} color={color} setColor={setColor} hints={{ color: t("pt_hint_color"), number: t("pt_hint_number"), hide: t("pt_hint_hide") }} />
      <div className="space-y-1">
        <p className={HEAD}>{t("fig_stats_show")}</p>
        <div className="flex flex-wrap gap-2">
          <IconToggle
            on={figure.show?.colors !== false}
            onChange={(on) => set({ show: on ? undefined : { colors: false } })}
            symbol={<span className="inline-flex gap-0.5"><i className="h-3 w-2 bg-green-200" /><i className="h-3 w-2 bg-amber-100" /><i className="h-3 w-2 bg-rose-200" /></span>}
            label={t("chemt_sol_colors")}
          />
        </div>
        {figure.show?.colors !== false && marks.some((m) => m.hidden) && <p className="text-xs text-ink-muted">{t("chemt_sol_colors_hint")}</p>}
      </div>
      {marks.length > 0 && <ClearButton onClick={() => set({ marks: undefined })} />}
    </div>
  );
}

/**
 * The metal activity series: one line or two (for phones), which metals,
 * the brackets; tap metals to colour, number or hide them.
 */
export function ActivityEditor({ figure, onChange }: { figure: ActivityFigure; onChange: (next: ActivityFigure) => void }) {
  const { t } = useI18n();
  const [tap, setTap] = useState<Tap>("hide");
  const [color, setColor] = useState<Color>("yellow");
  const rendered = useMemo(() => renderActivity(figure), [figure]);
  const marks = figure.marks ?? [];
  const set = (patch: Partial<ActivityFigure>) => onChange({ ...figure, ...patch });
  const shown = activitySymbols(figure);

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const p = svgPoint(e, rendered.width);
    const symbol = p && activityAt(figure, p[0], p[1]);
    if (!symbol) return;
    const same = (m: ActivityMark) => m.symbol === symbol;
    set({ marks: withMark(marks, same, tapped(marks.find(same) ?? { symbol }, marks, tap, color)) });
  };

  /** One metal on or off; at least two stay, and all of them is no list at all. */
  const toggle = (s: string) => {
    const next = shown.includes(s) ? shown.filter((x) => x !== s) : SERIES.filter((x) => x === s || shown.includes(x));
    if (next.length < 2) return;
    set({ symbols: next.length === SERIES.length ? undefined : next, marks: withMark(marks, (m) => !next.includes(m.symbol), null) });
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <KindTiles
        label={t("chemt_act_view")}
        value={figure.view ?? "row"}
        onChange={(v) => set({ view: v === "row" ? undefined : v })}
        items={[
          { id: "row" as const, label: t("chemt_act_row"), icon: <GridIcon cols={8} rows={1} /> },
          { id: "wrap" as const, label: t("chemt_act_wrap"), icon: <GridIcon cols={4} rows={2} /> },
        ]}
      />

      <div
        data-figure-editor="activity"
        onClick={onTap}
        className={`cursor-pointer rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${figure.view === "wrap" ? "max-w-[420px]" : "max-w-[720px]"}`}
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      <TapControls tap={tap} setTap={setTap} color={color} setColor={setColor} hints={{ color: t("chemt_act_hint_color"), number: t("chemt_act_hint_number"), hide: t("chemt_act_hint_hide") }} />

      <div className="space-y-1">
        <p className={HEAD}>{t("chemt_act_metals")}</p>
        <div className="flex flex-wrap gap-1.5">
          {SERIES.map((s) => (
            <button key={s} type="button" aria-pressed={shown.includes(s)} onClick={() => toggle(s)} className={`${tile(shown.includes(s))} min-h-11 min-w-11 px-2 text-sm font-semibold md:min-h-9 md:min-w-9`}>
              {s === "H2" ? (
                <span>
                  (H<sub>2</sub>)
                </span>
              ) : (
                s
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <p className={HEAD}>{t("fig_stats_show")}</p>
        <div className="flex flex-wrap gap-2">
          <IconToggle on={!!figure.show?.bands} onChange={(on) => set({ show: on ? { bands: true } : undefined })} symbol="⊔" label={t("chemt_act_bands")} />
        </div>
      </div>
      {marks.length > 0 && <ClearButton onClick={() => set({ marks: undefined })} />}
    </div>
  );
}

/**
 * The pH scale: pointers at substances (a pH, a name or a number to ask
 * about), added by tapping the bar or with "+"; the words and the indicator
 * table on or off.
 */
export function PhEditor({ figure, onChange }: { figure: PhFigure; onChange: (next: PhFigure) => void }) {
  const { t } = useI18n();
  const rendered = useMemo(() => renderPh(figure), [figure]);
  const markers = figure.markers ?? [];
  const set = (patch: Partial<PhFigure>) => onChange({ ...figure, ...patch });
  const setMarkers = (next: PhMarker[]) => set({ markers: next.length ? renumber(next) : undefined });

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const p = svgPoint(e, rendered.width);
    const ph = p && phAt(figure, p[0], p[1]);
    if (ph === null || ph === undefined || markers.length >= 12) return;
    setMarkers([...markers, { ph }]);
  };
  const edit = (i: number, patch: Partial<PhMarker>) => setMarkers(markers.map((m, j) => (j === i ? clean({ ...m, ...patch }) : m)));

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div
        data-figure-editor="ph"
        onClick={onTap}
        className="max-w-[420px] cursor-pointer rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />
      <p className="text-xs text-ink-muted">{t("chemt_ph_hint")}</p>

      {markers.length > 0 && (
        <div className="space-y-1.5">
          {markers.map((m, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span className="w-9 shrink-0 text-xs font-semibold text-ink-muted">pH</span>
              <NumberField value={m.ph} min={0} max={14} onChange={(ph) => edit(i, { ph: Math.round(ph * 10) / 10 })} ariaLabel="pH" className="min-h-11 w-16 md:min-h-9" />
              <input value={m.label ?? ""} maxLength={30} onChange={(e) => edit(i, { label: e.target.value })} placeholder={t("chemt_ph_label")} className={`min-h-11 min-w-0 flex-1 md:min-h-9 ${controlCompactClasses}`} />
              <button
                type="button"
                aria-pressed={m.n !== undefined}
                aria-label={t("pt_tap_number")}
                title={t("pt_tap_number")}
                onClick={() => edit(i, { n: m.n !== undefined ? undefined : 99 })}
                className={`${tile(m.n !== undefined)} h-11 w-11 md:h-9 md:w-9`}
              >
                <span className="grid h-6 w-6 place-items-center rounded-full border-[1.5px] border-current text-xs font-bold">{m.n ?? 1}</span>
              </button>
              <button type="button" aria-label={t("chemt_ph_remove")} title={t("chemt_ph_remove")} onClick={() => setMarkers(markers.filter((_, j) => j !== i))} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-muted hover:text-danger md:h-9 md:w-9">
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
      {markers.length < 12 && <AddButton label={t("chemt_ph_add")} onClick={() => setMarkers([...markers, { ph: 7 }])} />}

      <div className="space-y-1">
        <p className={HEAD}>{t("fig_stats_show")}</p>
        <div className="flex flex-wrap gap-2">
          <IconToggle on={figure.show?.words !== false} onChange={(on) => set({ show: tidy({ ...figure.show, words: on ? undefined : false }) })} symbol="Ab" label={t("chemt_ph_words")} />
          <IconToggle
            on={!!figure.show?.indicators}
            onChange={(on) => set({ show: tidy({ ...figure.show, indicators: on || undefined }) })}
            symbol={<span className="inline-flex gap-0.5"><i className="h-3 w-3 rounded-full bg-red-500" /><i className="h-3 w-3 rounded-full bg-violet-600" /><i className="h-3 w-3 rounded-full bg-blue-600" /></span>}
            label={t("chemt_ph_indicators")}
          />
        </div>
      </div>
    </div>
  );
}

/** Numbered pointers count 1, 2, 3… left to right as they were added. */
function renumber(markers: PhMarker[]): PhMarker[] {
  let k = 0;
  return markers.map((m) => (m.n !== undefined ? { ...m, n: ++k } : m));
}

/** A pointer without empty fields. */
function clean(m: PhMarker): PhMarker {
  return { ph: m.ph, ...(m.label?.trim() ? { label: m.label } : {}), ...(m.n !== undefined ? { n: m.n } : {}) };
}

function tidy(show: PhFigure["show"]): PhFigure["show"] {
  const out = Object.fromEntries(Object.entries(show ?? {}).filter(([, v]) => v !== undefined));
  return Object.keys(out).length ? out : undefined;
}
