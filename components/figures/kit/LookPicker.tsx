"use client";

import { useI18n } from "@/lib/i18n";
import { LINES, LOOK_COLORS, LOOK_COLOR_NAMES, MARKERS, PATTERNS, dashOf, markerSvg, patternSvg, type Look, type ResolvedLook } from "@/lib/figures/look";
import { tile } from "./controls";

export type LookRow = "color" | "marker" | "line" | "pattern";

/** A look in a small square, drawn as the figure draws it: a filled box, or a line with its marker. */
export function LookSwatch({ look, rows, size = 22 }: { look: ResolvedLook; rows: LookRow[]; size?: number }) {
  const id = `sw-${look.color}-${look.pattern}-${look.marker}-${look.line}`;
  const body = rows.includes("pattern")
    ? `<defs>${patternSvg(id, look.color, look.pattern)}</defs><rect x="1" y="1" width="20" height="20" rx="3" fill="url(#${id})" stroke="${look.ink}" stroke-width="1"/>`
    : `${look.line !== "none" && rows.includes("line") ? `<path d="M1 11H21" stroke="${look.ink}" stroke-width="2.2"${look.dash ? ` stroke-dasharray="${look.dash}"` : ""}/>` : ""}${markerSvg(rows.includes("marker") ? (look.marker === "none" && look.line === "none" ? "circle" : look.marker) : "none", 11, 11, 4, look.ink)}${!rows.includes("marker") && !rows.includes("line") ? `<circle cx="11" cy="11" r="7" fill="${look.ink}"/>` : ""}`;
  return <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden dangerouslySetInnerHTML={{ __html: body }} />;
}

/**
 * Every way an element can look, one row per property it has: colour dots,
 * marker shapes, line kinds, fill patterns. One tap each; what is chosen is
 * ringed. Rows an element does not have are not shown.
 */
export function LookPicker({ look, rows, onChange }: { look: ResolvedLook; rows: LookRow[]; onChange: (patch: Look) => void }) {
  const { t } = useI18n();
  const box = (on: boolean) => `${tile(on)} h-11 w-11 md:h-9 md:w-9`;
  const svg = (html: string) => <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <div className="space-y-2.5">
      {rows.includes("color") && (
        <Row label={t("fig_look_color")}>
          {LOOK_COLOR_NAMES.map((c) => (
            <button key={c} type="button" aria-label={t(`fig_col_${c}`)} title={t(`fig_col_${c}`)} onClick={() => onChange({ color: c })} className={box(look.color === c)}>
              {svg(`<circle cx="11" cy="11" r="8" fill="${LOOK_COLORS[c].ink}"/>`)}
            </button>
          ))}
        </Row>
      )}
      {rows.includes("marker") && (
        <Row label={t("fig_look_marker")}>
          {MARKERS.filter((m) => m !== "none" || rows.includes("line")).map((m) => (
            <button key={m} type="button" aria-label={t(`fig_mk_${m}`)} title={t(`fig_mk_${m}`)} onClick={() => onChange({ marker: m })} className={box(look.marker === m)}>
              {m === "none" ? svg(`<path d="M5 17L17 5" stroke="#9ca3af" stroke-width="1.6"/>`) : svg(markerSvg(m, 11, 11, 5, look.ink))}
            </button>
          ))}
        </Row>
      )}
      {rows.includes("line") && (
        <Row label={t("fig_look_line")}>
          {LINES.filter((l) => l !== "none" || rows.includes("marker")).map((l) => (
            <button key={l} type="button" aria-label={t(`fig_ln_${l}`)} title={t(`fig_ln_${l}`)} onClick={() => onChange({ line: l })} className={box(look.line === l)}>
              {l === "none" ? svg(`<path d="M5 17L17 5" stroke="#9ca3af" stroke-width="1.6"/>`) : svg(`<path d="M2 11H20" stroke="${look.ink}" stroke-width="2.4"${dashOf(l) ? ` stroke-dasharray="${dashOf(l)}"` : ""}/>`)}
            </button>
          ))}
        </Row>
      )}
      {rows.includes("pattern") && (
        <Row label={t("fig_look_pattern")}>
          {PATTERNS.map((p) => (
            <button key={p} type="button" aria-label={t(`fig_pt_${p}`)} title={t(`fig_pt_${p}`)} onClick={() => onChange({ pattern: p })} className={box(look.pattern === p)}>
              {svg(`<defs>${patternSvg(`lp-${look.color}-${p}`, look.color, p)}</defs><rect x="2" y="2" width="18" height="18" rx="3" fill="url(#lp-${look.color}-${p})" stroke="${look.ink}" stroke-width="1"/>`)}
            </button>
          ))}
        </Row>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="w-12 shrink-0 pt-3 text-xs text-ink-muted md:pt-2">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
