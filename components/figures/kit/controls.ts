/**
 * The figure editors' one control style: pictures and symbols instead of
 * rows of word pills. Every target is finger-sized on a phone (44 px), a
 * little smaller with a mouse.
 */

/** A square picture button (a kind, a shading side, a marker…). */
export const TILE = "grid shrink-0 place-items-center rounded-xl border transition-colors";
export const tile = (on: boolean) =>
  `${TILE} ${on ? "border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-200" : "border-line bg-surface text-ink-secondary hover:border-line-strong"}`;

/** One button of a joined segment group. */
export const seg = (on: boolean) =>
  `grid h-11 min-w-11 place-items-center px-2.5 transition-colors md:h-9 md:min-w-9 ${on ? "bg-brand-50 text-brand-700" : "bg-surface text-ink-secondary hover:bg-surface-subtle"}`;

/** A small grey heading over a group of controls, when one is needed at all. */
export const HEAD = "text-[11px] font-semibold uppercase tracking-wide text-ink-muted";
