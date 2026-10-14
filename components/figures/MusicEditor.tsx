"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Delete, Minus, Plus, Trash2, X } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { MUSIC_LIMITS, renderMusic, SP, staveLayout, yPos } from "@/lib/figures/music";
import { formatPitch, keyAlters, keyName, keyOf, midi, parsePitch, pitchLabel, pitchName, pitchOfMidi, type Pitch } from "@/lib/figures/musicMath";
import type { MusicDuration, MusicFigure, MusicGuitar, MusicItem, MusicPiano, MusicStave, MusicTime } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";
import { IconSegment } from "./kit/IconSegment";
import { IconTabs, type EditorTab } from "./kit/IconTabs";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { Sheet } from "./kit/Sheet";
import { MusicIcon } from "./kit/icons";
import { tile } from "./kit/controls";
import { NumberField } from "./NumberField";

/**
 * Music: a stave you write on by tapping (pick a note value, tap a line or a
 * space; tap a note to change it), a piano whose keys you tap to mark, a
 * guitar chord box or neck whose frets you tap. Phone first: the drawing is
 * the canvas, every control a picture.
 */

export const MUSIC_STARTER: MusicFigure = {
  v: 1,
  kind: "music",
  view: "stave",
  stave: { clef: "treble", key: 0, time: "4/4", items: [] },
};
const PIANO_STARTER: MusicPiano = { from: "C4", octaves: 1, marked: [], labels: "none" };
const GUITAR_STARTER: MusicGuitar = { view: "box", start: 0, frets: 4, marks: [] };

const DURATIONS: MusicDuration[] = ["w", "h", "q", "e", "s"];
const TIMES: (MusicTime | "none")[] = ["none", "2/4", "3/4", "4/4", "6/8", "C"];
/** A small button: its picture and its word side by side, on one line. */
const small = (on: boolean) => `${tile(on)} h-11 min-w-11 grid-flow-col gap-1.5 whitespace-nowrap px-2.5 text-sm font-medium md:h-9 md:min-w-9`;

/** The pitch a stave place stands for, sharpened or flattened as the key says. */
function pitchAt(pos: number, st: MusicStave): Pitch {
  const d = pos + (st.clef === "bass" ? 18 : 30);
  const step = ((d % 7) + 7) % 7;
  return { step, alter: keyAlters(st.key ?? 0)[step], octave: Math.floor(d / 7) };
}
/** A pitch moved by stave steps; the key gives it its sharp or flat. */
function stepBy(p: Pitch, by: number, key: number): Pitch {
  const d = p.octave * 7 + p.step + by;
  const step = ((d % 7) + 7) % 7;
  return { step, alter: keyAlters(key)[step], octave: Math.floor(d / 7) };
}

export function MusicEditor({ figure, onChange }: { figure: MusicFigure; onChange: (next: MusicFigure) => void }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<EditorTab>("data");
  const [dur, setDur] = useState<MusicDuration>("q");
  const [dot, setDot] = useState(false);
  const [rest, setRest] = useState(false);
  /** The stave item tapped (its sheet open), and which note of a chord. */
  const [selected, setSelected] = useState<number | null>(null);
  const [chordNote, setChordNote] = useState(0);

  const st: MusicStave = figure.stave ?? MUSIC_STARTER.stave!;
  const pn: MusicPiano = figure.piano ?? PIANO_STARTER;
  const gt: MusicGuitar = figure.guitar ?? GUITAR_STARTER;
  // The box's width, so the stave's lines run across all of it.
  const frame = useRef<HTMLDivElement>(null);
  const [frameW, setFrameW] = useState(0);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFrameW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Open stave after the last note (at least a few notes' worth, else to the box's edge): room to tap the next one in.
  const rendered = useMemo(() => {
    const end = figure.view === "stave" ? staveLayout(figure.stave ?? MUSIC_STARTER.stave!).endX : 0;
    return renderMusic(figure, [], { room: Math.max(7 * SP, frameW / 1.25 - end - 2) });
  }, [figure, frameW]);
  const names = figure.names ?? "solfege";
  const lang = figure.lang ?? "az";

  const set = (patch: Partial<MusicFigure>) => onChange({ ...figure, ...patch });
  const setStave = (patch: Partial<MusicStave>) => set({ stave: { ...st, ...patch } });
  const setItems = (items: MusicItem[]) => setStave({ items: items.slice(0, MUSIC_LIMITS.items) });
  const setPiano = (patch: Partial<MusicPiano>) => set({ piano: { ...pn, ...patch } });
  const setGuitar = (patch: Partial<MusicGuitar>) => set({ guitar: { ...gt, ...patch } });
  const items = st.items ?? [];

  /** A new item after the selected one (and it becomes the selected one), else at the end. */
  const insert = (item: MusicItem) => {
    if (items.length >= MUSIC_LIMITS.items) return;
    const at = selected !== null && selected < items.length ? selected + 1 : items.length;
    setItems([...items.slice(0, at), item, ...items.slice(at)]);
    if (selected !== null) setSelected(at);
  };

  // A tap on the drawing: a note opens its sheet; a line or space on the stave writes a note there.
  const onTap = (e: React.MouseEvent) => {
    const hit = (e.target as Element).closest?.("[data-el]")?.getAttribute("data-el") ?? "";
    if (figure.view === "piano") {
      const m = /^key:(\d+)$/.exec(hit);
      if (!m) return;
      const n = Number(m[1]);
      const has = pn.marked.some((p) => { const q = parsePitch(p); return q && midi(q) === n; });
      setPiano({ marked: has ? pn.marked.filter((p) => { const q = parsePitch(p); return !q || midi(q) !== n; }) : [...pn.marked, formatPitch(pitchOfMidi(n))] });
      return;
    }
    if (figure.view === "guitar") {
      const f = /^fret:(\d):(\d+)$/.exec(hit);
      if (f) {
        const [s, fr] = [Number(f[1]), Number(f[2])];
        const same = gt.marks.find((m) => m.s === s && m.f === fr);
        // One place per string: a tap moves it, a second tap takes it away.
        const marks = gt.marks.filter((m) => m.s !== s);
        setGuitar({ marks: same ? marks : [...marks, { s, f: fr }], open: (gt.open ?? []).filter((x) => x !== s), muted: (gt.muted ?? []).filter((x) => x !== s) });
        return;
      }
      const o = /^open:(\d)$/.exec(hit);
      if (o) {
        // Above the string: nothing → open → muted → nothing.
        const s = Number(o[1]);
        const isOpen = (gt.open ?? []).includes(s);
        const isMuted = (gt.muted ?? []).includes(s);
        setGuitar({
          open: isOpen ? (gt.open ?? []).filter((x) => x !== s) : isMuted ? gt.open : [...(gt.open ?? []), s],
          muted: isOpen ? [...(gt.muted ?? []), s] : (gt.muted ?? []).filter((x) => x !== s),
          marks: isOpen || isMuted ? gt.marks : gt.marks.filter((m) => m.s !== s),
        });
      }
      return;
    }
    const n = /^(note|slot|bar):(\d+)$/.exec(hit);
    if (n) {
      setSelected(Number(n[2]));
      setChordNote(0);
      return;
    }
    const svg = box.current?.querySelector("svg");
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scale = rect.width / rendered.width;
    const L = staveLayout(st);
    const pos = yPos(L.top, (e.clientY - rect.top) / scale);
    if (rest) insert({ t: "rest", d: dur, ...(dot ? { dot: true } : {}) });
    else insert({ t: "note", p: [formatPitch(pitchAt(pos, st))], d: dur, ...(dot ? { dot: true } : {}) });
  };

  const sel = selected !== null ? items[selected] : undefined;
  const patchSel = (next: MusicItem | null) => {
    if (selected === null) return;
    setItems(next ? items.map((it, i) => (i === selected ? next : it)) : items.filter((_, i) => i !== selected));
    if (!next) setSelected(null);
  };
  const selPitches = sel?.t === "note" ? sel.p.map((p) => parsePitch(p)).filter((p): p is Pitch => !!p) : [];
  const focus = Math.min(chordNote, Math.max(0, selPitches.length - 1));
  const editPitch = (change: (p: Pitch) => Pitch) => {
    if (sel?.t !== "note") return;
    patchSel({ ...sel, p: sel.p.map((p, i) => (i === focus ? formatPitch(change(parsePitch(p)!)) : p)) });
  };

  const view = (
    <KindTiles
      label={t("fig_kind")}
      value={figure.view}
      onChange={(v) => {
        setSelected(null);
        set({ view: v, ...(v === "piano" && !figure.piano ? { piano: PIANO_STARTER } : {}), ...(v === "guitar" && !figure.guitar ? { guitar: GUITAR_STARTER } : {}) });
      }}
      items={(["stave", "piano", "guitar"] as const).map((v) => ({ id: v, label: t(`fig_music_${v}` as MessageKey), icon: MusicIcon[v]() }))}
    />
  );

  const namesSeg = (
    <IconSegment
      label={t("fig_music_names")}
      value={names}
      onChange={(v) => set({ names: v === "solfege" ? undefined : v })}
      options={[
        { id: "solfege", label: t("fig_music_solfege"), icon: <span className="text-sm font-semibold">do re mi</span> },
        { id: "letters", label: t("fig_music_letters"), icon: <span className="text-sm font-semibold">C D E</span> },
      ]}
    />
  );

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      {/* The drawing is the canvas; a long stave scrolls sideways inside itself, never the page. */}
      <div ref={frame} className="overflow-x-auto rounded-lg border border-line bg-white [scrollbar-width:thin]">
        <div
          ref={box}
          data-figure-editor="music"
          onClick={onTap}
          // A little larger than drawn, for fingers; a piano or a guitar never wider than the box.
          style={figure.view === "stave" ? { width: Math.round(rendered.width * 1.25) } : { width: Math.round(rendered.width * 1.3), maxWidth: "100%" }}
          className={`cursor-pointer [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${figure.view !== "stave" ? "mx-auto" : ""}`}
          dangerouslySetInnerHTML={{ __html: rendered.svg }}
        />
      </div>

      {figure.view === "stave" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <IconSegment
              label={t("fig_music_value")}
              value={dur}
              onChange={(d) => {
                setDur(d);
                // With a note open, the value changes that note too.
                if (sel && (sel.t === "note" || sel.t === "rest")) patchSel({ ...sel, d });
              }}
              options={DURATIONS.map((d) => ({ id: d, label: t(`fig_music_${d}` as MessageKey), icon: MusicIcon[d]() }))}
            />
            <button type="button" aria-pressed={dot} title={t("fig_music_dot")} aria-label={t("fig_music_dot")} onClick={() => setDot(!dot)} className={small(dot)}>
              {MusicIcon.dot()}
            </button>
            <button type="button" aria-pressed={rest} title={t("fig_music_rest")} aria-label={t("fig_music_rest")} onClick={() => setRest(!rest)} className={small(rest)}>
              {MusicIcon.rest()}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => insert({ t: "bar" })} className={small(false)}>
              {MusicIcon.bar()} {t("fig_music_bar")}
            </button>
            <button type="button" onClick={() => insert({ t: "slot" })} className={small(false)}>
              {MusicIcon.slot()} {t("fig_music_slot")}
            </button>
            <button type="button" disabled={!items.length} onClick={() => setItems(items.slice(0, -1))} title={t("fig_music_back")} aria-label={t("fig_music_back")} className={`${small(false)} disabled:opacity-40`}>
              <Delete size={17} />
            </button>
          </div>
          <p className="text-xs text-ink-muted">{t("fig_music_hint_stave")}</p>

          {sel && (
            <Sheet
              title={sel.t === "note" ? selPitches.map((p) => pitchLabel(p, names, lang)).join(" + ") : t(sel.t === "rest" ? "fig_music_rest" : sel.t === "bar" ? "fig_music_bar" : "fig_music_slot")}
              onClose={() => setSelected(null)}
            >
              <div className="space-y-3">
                {sel.t === "note" && selPitches.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selPitches.map((p, i) => (
                      <span key={i} className={`${small(i === focus)} pr-1`}>
                        <button type="button" onClick={() => setChordNote(i)}>{pitchName(p, names, lang)}</button>
                        <button type="button" aria-label={t("fig_remove")} onClick={() => patchSel({ ...sel, p: sel.p.filter((_, k) => k !== i) })} className="grid h-7 w-7 place-items-center text-ink-muted hover:text-danger">
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {sel.t === "note" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => editPitch((p) => stepBy(p, 1, st.key))} className={small(false)}>
                      <Plus size={15} /> {t("fig_music_up")}
                    </button>
                    <button type="button" onClick={() => editPitch((p) => stepBy(p, -1, st.key))} className={small(false)}>
                      <Minus size={15} /> {t("fig_music_down")}
                    </button>
                    <IconSegment
                      label={t("fig_music_sharp")}
                      value={String(selPitches[focus]?.alter ?? 0) as "-1" | "0" | "1"}
                      onChange={(a) => editPitch((p) => ({ ...p, alter: Number(a) }))}
                      options={[
                        { id: "-1", label: t("fig_music_flat"), icon: MusicIcon.flat() },
                        { id: "0", label: t("fig_music_natural"), icon: MusicIcon.natural() },
                        { id: "1", label: t("fig_music_sharp"), icon: MusicIcon.sharp() },
                      ]}
                    />
                  </div>
                )}
                {(sel.t === "note" || sel.t === "rest") && (
                  <div className="flex flex-wrap items-center gap-2">
                    <IconSegment
                      label={t("fig_music_value")}
                      value={sel.d}
                      onChange={(d) => patchSel({ ...sel, d })}
                      options={DURATIONS.map((d) => ({ id: d, label: t(`fig_music_${d}` as MessageKey), icon: MusicIcon[d]() }))}
                    />
                    <button type="button" aria-pressed={!!sel.dot} title={t("fig_music_dot")} aria-label={t("fig_music_dot")} onClick={() => patchSel({ ...sel, dot: !sel.dot || undefined })} className={small(!!sel.dot)}>
                      {MusicIcon.dot()}
                    </button>
                  </div>
                )}
                {sel.t === "note" && (
                  <div className="flex flex-wrap items-center gap-2">
                    {sel.p.length < 4 && (
                      <button
                        type="button"
                        onClick={() => {
                          const top = [...selPitches].sort((a, b) => a.octave * 7 + a.step - (b.octave * 7 + b.step)).pop()!;
                          patchSel({ ...sel, p: [...sel.p, formatPitch(stepBy(top, 2, st.key))] });
                          setChordNote(sel.p.length);
                        }}
                        className={small(false)}
                      >
                        <Plus size={15} /> {t("fig_music_chord")}
                      </button>
                    )}
                    <label className="flex items-center gap-1.5 text-sm text-ink-secondary">
                      {t("fig_music_label")}
                      <input
                        value={sel.label ?? ""}
                        maxLength={6}
                        onChange={(e) => patchSel({ ...sel, label: e.target.value || undefined })}
                        className={`w-20 ${controlCompactClasses}`}
                      />
                    </label>
                    <button type="button" onClick={() => patchSel({ ...sel, label: sel.label === "?" ? undefined : "?" })} className={small(sel.label === "?")}>
                      ?
                    </button>
                  </div>
                )}
                <button type="button" onClick={() => patchSel(null)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1 text-sm font-medium text-danger hover:bg-danger-bg md:min-h-9">
                  <Trash2 size={15} /> {t("fig_remove")}
                </button>
              </div>
            </Sheet>
          )}

          <IconTabs value={tab === "look" ? "data" : tab} onChange={setTab} tabs={["data", "show"]} />
          {tab !== "show" ? (
            <div className="space-y-3">
              {view}
              <KindTiles
                label={t("fig_music_treble")}
                value={st.clef}
                onChange={(clef) => setStave({ clef })}
                items={(["treble", "bass"] as const).map((c) => ({ id: c, label: t(`fig_music_${c}` as MessageKey), icon: MusicIcon[c]() }))}
              />
              {/* The key: one more sharp to the right, one more flat to the left. */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-ink-secondary">{t("fig_music_key")}</span>
                <button type="button" disabled={(st.key ?? 0) <= -7} onClick={() => setStave({ key: (st.key ?? 0) - 1 })} aria-label={t("fig_music_flat")} className={`${small(false)} disabled:opacity-40`}>
                  {MusicIcon.flat()}
                </button>
                <span className="min-w-28 text-center text-sm font-medium text-ink">
                  {st.key ? `${Math.abs(st.key)}${st.key > 0 ? "♯" : "♭"} · ` : ""}
                  {keyName(keyOf(st.key ?? 0).major, "major", names, lang)}
                </span>
                <button type="button" disabled={(st.key ?? 0) >= 7} onClick={() => setStave({ key: (st.key ?? 0) + 1 })} aria-label={t("fig_music_sharp")} className={`${small(false)} disabled:opacity-40`}>
                  {MusicIcon.sharp()}
                </button>
              </div>
              <IconSegment
                label={t("fig_music_time")}
                value={st.time ?? "none"}
                onChange={(v) => setStave({ time: v === "none" ? undefined : v })}
                options={TIMES.map((v) => ({ id: v, label: v === "none" ? t("fig_music_no_time") : v, icon: <span className="text-sm font-semibold">{v === "none" ? "—" : v}</span> }))}
              />
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <IconToggle on={st.labels === "all"} onChange={(on) => setStave({ labels: on ? "all" : undefined })} symbol={names === "letters" ? "C D" : "do re"} label={t("fig_music_names")} />
              {namesSeg}
            </div>
          )}
        </>
      )}

      {figure.view === "piano" && (
        <>
          <p className="text-xs text-ink-muted">{t("fig_music_hint_piano")}</p>
          <IconTabs value={tab === "look" ? "data" : tab} onChange={setTab} tabs={["data", "show"]} />
          {tab !== "show" ? (
            <div className="space-y-3">
              {view}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-ink-secondary">{t("fig_music_octaves")}</span>
                <IconSegment
                  label={t("fig_music_octaves")}
                  value={String(pn.octaves) as "1" | "2" | "3"}
                  onChange={(v) => setPiano({ octaves: Number(v) })}
                  options={(["1", "2", "3"] as const).map((v) => ({ id: v, label: v, icon: <span className="text-sm font-semibold">{v}</span> }))}
                />
                <span className="ml-2 text-sm text-ink-secondary">{t("fig_music_from")}</span>
                <IconSegment
                  label={t("fig_music_from")}
                  value={pn.from as "C3" | "C4" | "F3" | "C5"}
                  onChange={(from) => setPiano({ from })}
                  options={(["C3", "F3", "C4", "C5"] as const).map((v) => ({ id: v, label: v, icon: <span className="text-sm font-semibold">{pitchName(parsePitch(v)!, names, lang)}{v.slice(1)}</span> }))}
                />
              </div>
              {pn.marked.length > 0 && (
                <button type="button" onClick={() => setPiano({ marked: [] })} className={small(false)}>
                  <Trash2 size={15} /> {t("fig_music_clear")}
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <IconSegment
                label={t("fig_music_names")}
                value={pn.labels ?? "none"}
                onChange={(labels) => setPiano({ labels })}
                options={(["none", "marked", "all"] as const).map((v) => ({ id: v, label: t(`fig_music_labels_${v}` as MessageKey), icon: <span className="text-sm font-medium">{t(`fig_music_labels_${v}` as MessageKey)}</span> }))}
              />
              {namesSeg}
            </div>
          )}
        </>
      )}

      {figure.view === "guitar" && (
        <div className="space-y-3">
          <p className="text-xs text-ink-muted">{t("fig_music_hint_guitar")}</p>
          {view}
          <div className="flex flex-wrap items-center gap-2">
            <IconSegment
              label={t("fig_music_guitar")}
              value={gt.view}
              onChange={(v) => setGuitar({ view: v, frets: v === "neck" ? Math.max(gt.frets, 12) : Math.min(gt.frets, 5) })}
              options={(["box", "neck"] as const).map((v) => ({ id: v, label: t(v === "box" ? "fig_music_box" : "fig_music_neck"), icon: <span className="text-sm font-medium">{t(v === "box" ? "fig_music_box" : "fig_music_neck")}</span> }))}
            />
            <label className="flex items-center gap-1.5 text-sm text-ink-secondary">
              {t("fig_music_start_fret")}
              <NumberField value={gt.start + 1} min={1} max={MUSIC_LIMITS.start[1] + 1} onChange={(n) => setGuitar({ start: Math.round(n) - 1 })} className={`w-16 ${controlCompactClasses}`} ariaLabel={t("fig_music_start_fret")} />
            </label>
            <label className="flex items-center gap-1.5 text-sm text-ink-secondary">
              {t("fig_music_frets")}
              <NumberField value={gt.frets} min={MUSIC_LIMITS.frets[0]} max={MUSIC_LIMITS.frets[1]} onChange={(n) => setGuitar({ frets: Math.round(n) })} className={`w-16 ${controlCompactClasses}`} ariaLabel={t("fig_music_frets")} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <IconToggle on={!!gt.barre} onChange={(on) => setGuitar({ barre: on ? { f: gt.start + 1, from: 6, to: 1 } : undefined })} symbol="━" label={t("fig_music_barre")} />
            {(gt.marks.length > 0 || gt.open?.length || gt.muted?.length || gt.barre) && (
              <button type="button" onClick={() => setGuitar({ marks: [], open: [], muted: [], barre: undefined })} className={small(false)}>
                <Trash2 size={15} /> {t("fig_music_clear")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
