"use client";

import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { ELEMENTS, element } from "@/lib/figures/elements";
import { ATOM_LIMITS, atomCharge, atomView, massNumberOf, renderAtom, type AtomFigure, type AtomView } from "@/lib/figures/atom";
import { controlCompactClasses } from "@/components/ui/Field";
import { NumberField } from "./NumberField";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { MoreSection } from "./kit/MoreSection";
import { HEAD, tile } from "./kit/controls";

/**
 * One atom or ion: find the element, set the charge, pick how to draw it
 * (shells, the electron formula, orbital boxes, the Lewis symbol), and what
 * to show. The mass number and hiding the symbol are folded away.
 */

export const ATOM_STARTER: AtomFigure = { v: 1, kind: "atom", z: 11 };

const SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** "Na⁺", "O²⁻", "Fe³⁺": the symbol as a teacher writes the ion. */
const ionName = (symbol: string, charge: number) => (charge ? `${symbol}${Math.abs(charge) > 1 ? SUPS[Math.abs(charge)] : ""}${charge > 0 ? "⁺" : "⁻"}` : symbol);

export function AtomEditor({ figure, onChange }: { figure: AtomFigure; onChange: (next: AtomFigure) => void }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const rendered = useMemo(() => renderAtom(figure), [figure]);
  const set = (patch: Partial<AtomFigure>) => onChange({ ...figure, ...patch });
  const lang = figure.lang ?? "az";
  const e = element(figure.z) ?? element(11)!;
  const charge = atomCharge(figure);
  const view = figure.view ?? "shells";
  const drawn = atomView(figure);

  const q = query.trim().toLowerCase();
  const found = q ? ELEMENTS.filter((x) => x.symbol.toLowerCase() === q || x.names[lang].toLowerCase().startsWith(q) || x.names.az.toLowerCase().startsWith(q) || String(x.z) === q).slice(0, 8) : [];

  /** A new element keeps the view and options; a mass number for the old one does not fit it. */
  const pick = (z: number) => {
    set({ z, massNumber: undefined, charge: figure.charge ? Math.min(figure.charge, z) : undefined });
    setQuery("");
  };
  const step = (d: number) => {
    const next = Math.max(-ATOM_LIMITS.charge, Math.min(ATOM_LIMITS.charge, charge + d, e.z));
    set({ charge: next || undefined });
  };
  const show = (patch: NonNullable<AtomFigure["show"]>) => {
    const next = { ...figure.show, ...patch };
    (Object.keys(next) as (keyof typeof next)[]).forEach((k) => next[k] === undefined && delete next[k]);
    set({ show: Object.keys(next).length ? next : undefined });
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div
        data-figure-editor="atom"
        className="max-w-[380px] overflow-x-auto rounded-lg border border-line bg-white [&>svg]:mx-auto [&>svg]:block [&>svg]:h-auto [&>svg]:max-w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      <div className="space-y-2">
        <input value={query} onChange={(ev) => setQuery(ev.target.value)} placeholder={t("atom_find")} aria-label={t("atom_find")} className={`w-full max-w-xs ${controlCompactClasses}`} />
        {found.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {found.map((x) => (
              <button key={x.z} type="button" onClick={() => pick(x.z)} className={`${tile(figure.z === x.z)} min-h-11 gap-0 px-3 text-sm md:min-h-9`}>
                <span className="font-bold">{x.symbol}</span> <span className="ml-1">{x.names[lang]}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={HEAD}>{t("atom_charge")}</span>
        <div className="inline-flex items-center gap-1.5">
          <button type="button" aria-label={t("atom_charge_less")} disabled={charge <= -ATOM_LIMITS.charge} onClick={() => step(-1)} className={`${tile(false)} h-11 w-11 disabled:opacity-40 md:h-9 md:w-9`}>
            <Minus size={16} />
          </button>
          <span className="grid min-w-16 place-items-center text-center leading-tight" aria-live="polite">
            <span className="font-display text-lg font-semibold text-ink">{ionName(e.symbol, charge)}</span>
            <span className="text-[10.5px] text-ink-muted">{t(charge ? "atom_ion" : "atom_neutral")}</span>
          </span>
          <button type="button" aria-label={t("atom_charge_more")} disabled={charge >= Math.min(ATOM_LIMITS.charge, e.z)} onClick={() => step(1)} className={`${tile(false)} h-11 w-11 disabled:opacity-40 md:h-9 md:w-9`}>
            <Plus size={16} />
          </button>
        </div>
      </div>

      <KindTiles<AtomView>
        label={t("atom_view")}
        value={view}
        onChange={(v) => set({ view: v === "shells" ? undefined : v })}
        items={[
          { id: "shells", label: t("atom_view_shells"), icon: <ShellsIcon /> },
          { id: "config", label: t("atom_view_config"), icon: <span className="text-sm font-semibold leading-none">1s²</span> },
          { id: "orbitals", label: t("atom_view_orbitals"), icon: <BoxesIcon /> },
          { id: "lewis", label: t("atom_view_lewis"), icon: <span className="text-sm font-semibold leading-none tracking-tight">:Ö:</span> },
        ]}
      />
      {view === "lewis" && drawn !== "lewis" && <p className="text-xs text-ink-muted">{t("atom_lewis_main_only")}</p>}

      {drawn === "shells" && (
        <div className="space-y-1">
          <p className={HEAD}>{t("atom_show")}</p>
          <div className="flex flex-wrap gap-2">
            <IconToggle on={figure.show?.nucleus !== false} onChange={(on) => show({ nucleus: on ? undefined : false })} symbol={<span className="text-sm">p⁺n⁰</span>} label={t("atom_show_nucleus")} />
            <IconToggle on={!!figure.show?.hideCounts} onChange={(on) => show({ hideCounts: on || undefined })} symbol="?" label={t("atom_hide_counts")} />
          </div>
        </div>
      )}

      <MoreSection>
        <div className="flex flex-wrap items-end gap-3">
          <IconToggle on={figure.show?.symbol !== false} onChange={(on) => show({ symbol: on ? undefined : false })} symbol={e.symbol} label={t("atom_show_symbol")} />
          <label className="space-y-1">
            <span className={`block ${HEAD}`}>{t("atom_mass_number")}</span>
            <NumberField
              value={figure.massNumber}
              onChange={(n) => Number.isInteger(n) && set({ massNumber: n })}
              onClear={() => set({ massNumber: undefined })}
              min={e.z}
              max={300}
              placeholder={String(massNumberOf({ z: e.z }))}
              ariaLabel={t("atom_mass_number")}
              className="h-11 w-24 md:h-9"
            />
          </label>
        </div>
        <p className="text-xs text-ink-muted">{t("atom_mass_hint")}</p>
      </MoreSection>
    </div>
  );
}

/** A nucleus and two shells with a few dots. */
function ShellsIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="3" fill="currentColor" />
      <circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="12" cy="5.5" r="1.6" fill="currentColor" />
      <circle cx="12" cy="18.5" r="1.6" fill="currentColor" />
      <circle cx="1.5" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

/** Two orbital boxes with arrows. */
function BoxesIcon() {
  return (
    <svg width="26" height="24" viewBox="0 0 26 24" aria-hidden>
      <rect x="1" y="6" width="24" height="12" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <line x1="13" y1="6" x2="13" y2="18" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5 16V9M3.5 10.5L5 8.5l1.5 2M9 8v7M7.5 13.5L9 15.5l1.5-2M19 16V9M17.5 10.5L19 8.5l1.5 2" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
