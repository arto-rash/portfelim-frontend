"use client";

import { useMemo, useRef, useState } from "react";
import { Delete, Trash2 } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { renderMusic, SP, staveLayout, yPos } from "@/lib/figures/music";
import { answerLabel, formatPitch, keyAlters, parseAnswer, parsePitch, pitchOfMidi, midi, type MusicInput, type Pitch } from "@/lib/figures/musicMath";
import type { MusicFigure, MusicItem } from "@/lib/figures/types";
import { MusicIcon } from "./kit/icons";
import { tile } from "./kit/controls";

/**
 * Notes as an answer, written on the question's own figure: tap the stave
 * to write a note (♯ ♭ ♮ change the last one; "Akkord" stacks the next on
 * it), tap piano keys, tap guitar frets (above the nut: an open string).
 * What is written is drawn in violet and named under the drawing. The value
 * is the answer in note form ("G4", "C4+E4+G4", "5:3 4:2"), graded as notes.
 */

const MAX_NOTES = 8;
const small = (on: boolean) => `${tile(on)} h-11 min-w-11 grid-flow-col gap-1.5 whitespace-nowrap px-2.5 text-sm font-medium md:h-9 md:min-w-9`;

export function MusicAnswerInput({ figure, mode, value, onChange }: { figure: MusicFigure; mode: MusicInput; value: string; onChange: (next: string) => void }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [chord, setChord] = useState(false);
  const parsed = useMemo(() => parseAnswer(mode, value) ?? [], [mode, value]);
  const st = figure.stave ?? { clef: "treble" as const, key: 0, items: [] };
  // The question's figure with what is written over it; a stave keeps open room after its last note.
  const rendered = useMemo(() => renderMusic({ ...figure, extra: undefined }, parsed, { room: 6 * SP }), [figure, parsed]);
  const write = (chords: string[][]) => onChange(chords.filter((c) => c.length).map((c) => c.join("+")).join(" "));

  const onTap = (e: React.MouseEvent) => {
    const hit = (e.target as Element).closest?.("[data-el]")?.getAttribute("data-el") ?? "";
    if (mode === "piano") {
      const m = /^key:(\d+)$/.exec(hit);
      if (!m) return;
      const n = Number(m[1]);
      const has = parsed.flat().some((p) => { const q = parsePitch(p); return q && midi(q) === n; });
      write(has ? parsed.map((c) => c.filter((p) => { const q = parsePitch(p); return !q || midi(q) !== n; })) : [...parsed, [formatPitch(pitchOfMidi(n))]]);
      return;
    }
    if (mode === "guitar") {
      const f = /^fret:(\d):(\d+)$/.exec(hit) ?? (/^open:(\d)$/.exec(hit) ? [hit, hit.slice(5), "0"] : null);
      if (!f) return;
      const place = `${f[1]}:${Number(f[2])}`;
      const rest = parsed.flat().filter((p) => p.split(":")[0] !== f[1]);
      // One place per string: a tap moves it there, a second tap takes it away.
      write(parsed.flat().includes(place) ? rest.map((p) => [p]) : [...rest, place].map((p) => [p]));
      return;
    }
    if (parsed.flat().length >= MAX_NOTES && !chord) return;
    const svg = box.current?.querySelector("svg");
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scale = rect.width / rendered.width;
    // The same layout the drawing used, with what is already written on it.
    const top = staveLayout({ ...st, items: [...st.items, ...parsed.map((p): MusicItem => ({ t: "note", p, d: "q" }))] }).top;
    const pos = yPos(top, (e.clientY - rect.top) / scale);
    const d = pos + (st.clef === "bass" ? 18 : 30);
    const step = ((d % 7) + 7) % 7;
    const pitch = formatPitch({ step, alter: keyAlters(st.key ?? 0)[step], octave: Math.floor(d / 7) });
    write(chord && parsed.length ? [...parsed.slice(0, -1), [...parsed[parsed.length - 1], pitch]] : [...parsed, [pitch]]);
  };

  /** The last note written, given a sharp, a flat or neither. */
  const alterLast = (alter: number) => {
    if (!parsed.length) return;
    const last = parsed[parsed.length - 1];
    const p = parsePitch(last[last.length - 1]);
    if (!p) return;
    write([...parsed.slice(0, -1), [...last.slice(0, -1), formatPitch({ ...p, alter } as Pitch)]]);
  };
  const undo = () => {
    if (!parsed.length) return;
    const last = parsed[parsed.length - 1];
    write(last.length > 1 ? [...parsed.slice(0, -1), last.slice(0, -1)] : parsed.slice(0, -1));
  };

  return (
    <div className="mt-3 space-y-2">
      <div className="overflow-x-auto rounded-lg border border-line bg-white [scrollbar-width:thin]">
        <div
          ref={box}
          data-music-answer={mode}
          onClick={onTap}
          style={mode === "stave" ? { width: Math.round(rendered.width * 1.25) } : { width: Math.round(rendered.width * 1.3), maxWidth: "100%" }}
          className={`cursor-pointer [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${mode !== "stave" ? "mx-auto" : ""}`}
          dangerouslySetInnerHTML={{ __html: rendered.svg }}
        />
      </div>
      <p className="text-xs text-ink-muted">{t(`music_answer_hint_${mode}` as MessageKey)}</p>
      <div className="flex flex-wrap items-center gap-2">
        {mode === "stave" && (
          <>
            <button type="button" aria-label={t("fig_music_flat")} title={t("fig_music_flat")} onClick={() => alterLast(-1)} disabled={!parsed.length} className={`${small(false)} disabled:opacity-40`}>
              {MusicIcon.flat()}
            </button>
            <button type="button" aria-label={t("fig_music_natural")} title={t("fig_music_natural")} onClick={() => alterLast(0)} disabled={!parsed.length} className={`${small(false)} disabled:opacity-40`}>
              {MusicIcon.natural()}
            </button>
            <button type="button" aria-label={t("fig_music_sharp")} title={t("fig_music_sharp")} onClick={() => alterLast(1)} disabled={!parsed.length} className={`${small(false)} disabled:opacity-40`}>
              {MusicIcon.sharp()}
            </button>
            <button type="button" aria-pressed={chord} onClick={() => setChord(!chord)} className={small(chord)}>
              {t("music_answer_chord")}
            </button>
            <button type="button" aria-label={t("fig_music_back")} title={t("fig_music_back")} onClick={undo} disabled={!parsed.length} className={`${small(false)} disabled:opacity-40`}>
              <Delete size={17} />
            </button>
          </>
        )}
        {parsed.length > 0 && (
          <button type="button" onClick={() => onChange("")} className={small(false)}>
            <Trash2 size={15} /> {t("fig_music_clear")}
          </button>
        )}
      </div>
      {parsed.length > 0 && (
        <p className="text-sm text-ink-secondary">
          {t("music_answer_written")}: <span className="font-semibold text-brand-700">{answerLabel(mode, value, figure.names ?? "solfege", figure.lang ?? "az")}</span>
        </p>
      )}
    </div>
  );
}
