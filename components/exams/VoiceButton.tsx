"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { canRecord, RATE, VoiceRecorder } from "@/lib/voiceRecording";

/** Long enough for any request, short enough that a forgotten tap ends itself. */
const MAX_SECONDS = 120;
/** How often the piece being spoken is re-sent (at most two requests at a time). */
const TICK_MS = 700;
const MAX_IN_FLIGHT = 2;

type State = "idle" | "recording" | "working";

/** A piece of the recording between two pauses. */
type Piece = { text: string; done: Promise<void> };

/**
 * Speak instead of typing: tap, talk, and the words appear in the box while
 * you talk. `onText` always gets the whole text spoken so far, so the parent
 * replaces the spoken part instead of appending to it.
 *
 * The recording is cut at the teacher's pauses. A finished piece is written
 * down once; only the piece still being spoken is re-sent, every 0.7 s with
 * up to two requests in flight. That keeps the delay short and the cost
 * growing with the length of the note, not with its square.
 */
export function VoiceButton({
  onStart,
  onText,
  onEnd,
}: {
  onStart: () => void;
  onText: (text: string) => void;
  /** Recording over and the final text given (or nothing heard). */
  onEnd: () => void;
}) {
  const { t } = useI18n();
  const [supported] = useState(canRecord);
  const [state, setState] = useState<State>("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<VoiceRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  /** Closes the last piece and resolves with the whole text, once every piece is written. */
  const finish = useRef<(() => Promise<string>) | null>(null);

  // Leaving the page mid-recording must not leave the microphone on.
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      recorder.current?.stop();
    },
    [],
  );

  if (!supported) return null;

  async function transcribe(rec: VoiceRecorder, from: number, to: number, preview: boolean): Promise<string> {
    const form = new FormData();
    form.append("audio", rec.wav(rec.speechStart(from, to), to), "voice.wav");
    if (preview) form.append("live", "1");
    return (await api.transcribe(form)).text;
  }

  async function start() {
    setError(null);
    const rec = new VoiceRecorder();
    try {
      await rec.start();
    } catch {
      setError(t("voice_no_mic"));
      return;
    }
    recorder.current = rec;
    onStart();
    setSeconds(0);
    setState("recording");

    const pieces: Piece[] = [];
    let openFrom = 0; // where the piece being spoken began
    let openId = 0; // bumps when a piece is closed, so late answers for it are ignored
    let liveText = "";
    let shownSeq = 0;
    let nextSeq = 0;
    let inFlight = 0;

    const show = () => onText(join(...pieces.map((p) => p.text), liveText));

    /** Ends the open piece at `to` and writes it down properly, once. */
    const close = (to: number) => {
      const from = openFrom;
      openFrom = to;
      openId++;
      const piece: Piece = { text: liveText, done: Promise.resolve() };
      liveText = "";
      shownSeq = nextSeq;
      if (!rec.hasSpeech(from, to)) return; // just silence: nothing to write
      pieces.push(piece);
      // One retry: the model is sometimes briefly rate-limited upstream.
      piece.done = transcribe(rec, from, to, false)
        .catch(() => new Promise<string>((r) => setTimeout(r, 600)).then(() => transcribe(rec, from, to, false)))
        .then((text) => {
          piece.text = text;
          if (recorder.current === rec) show();
        })
        .catch(() => {
          // The live words stay if the final pass fails.
        });
    };

    const tick = () => {
      if (recorder.current !== rec) return;
      setSeconds(Math.floor(rec.seconds));
      if (rec.seconds >= MAX_SECONDS) {
        void stop();
        return;
      }

      const cut = rec.findCut(openFrom);
      if (cut !== null) close(cut);

      const now = rec.position;
      // Under ~1 s of audio the model guesses rather than listens.
      if (inFlight >= MAX_IN_FLIGHT || now - rec.speechStart(openFrom, now) < RATE * 1.2 || !rec.hasSpeech(openFrom, now)) return;
      const id = openId;
      const seq = ++nextSeq;
      inFlight++;
      transcribe(rec, openFrom, now, true)
        .then((text) => {
          if (id === openId && seq > shownSeq && recorder.current === rec) {
            shownSeq = seq;
            liveText = text;
            show();
          }
        })
        .catch(() => {
          // A missed refresh is fine; the next one catches up.
        })
        .finally(() => inFlight--);
    };
    timer.current = setInterval(tick, TICK_MS);

    finish.current = async () => {
      close(rec.position);
      await Promise.all(pieces.map((p) => p.done));
      return join(...pieces.map((p) => p.text));
    };
  }

  async function stop() {
    const rec = recorder.current;
    const done = finish.current;
    if (!rec || !done) return;
    finish.current = null;
    if (timer.current) clearInterval(timer.current);
    rec.stop();
    setState("working");
    const text = await done();
    recorder.current = null;
    if (text) onText(text);
    else setError(t("voice_heard_nothing"));
    setState("idle");
    onEnd();
  }

  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="flex min-w-0 items-center gap-2">
      {error && state === "idle" && <span className="min-w-0 truncate text-xs text-amber-700">{error}</span>}
      {state === "recording" && (
        <span className="text-sm tabular-nums text-red-600" aria-live="polite">
          {clock}
        </span>
      )}
      {state === "working" && (
        <span className="inline-flex items-center gap-1.5 text-sm text-ink-muted" aria-live="polite">
          <Loader2 size={14} className="animate-spin" /> {t("voice_writing")}
        </span>
      )}
      <button
        type="button"
        onClick={() => void (state === "recording" ? stop() : start())}
        disabled={state === "working"}
        aria-label={t(state === "recording" ? "voice_stop" : "voice_start")}
        title={t(state === "recording" ? "voice_stop" : "voice_start")}
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-50 ${
          state === "recording"
            ? "animate-pulse bg-red-600 text-white"
            : "text-ink-secondary hover:bg-surface-subtle hover:text-ink"
        }`}
      >
        {state === "recording" ? <Square size={14} fill="currentColor" /> : <Mic size={18} />}
      </button>
    </div>
  );
}

function join(...parts: string[]): string {
  return parts.map((p) => p.trim()).filter(Boolean).join(" ");
}
