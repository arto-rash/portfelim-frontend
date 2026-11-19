"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { canRecord, toWav } from "@/lib/voiceRecording";

/** Long enough for any request, short enough that a forgotten tap ends itself. */
const MAX_SECONDS = 120;

type State = "idle" | "recording" | "working";

/**
 * Speak instead of typing: tap, talk, tap again, and the words land in the
 * box. Hidden where the browser cannot record, so nobody meets a dead button.
 */
export function VoiceButton({ onText }: { onText: (text: string) => void }) {
  const { t } = useI18n();
  const [supported] = useState(canRecord);
  const [state, setState] = useState<State>("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Leaving the page mid-recording must not leave the microphone on.
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  if (!supported) return null;

  async function start() {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError(t("voice_no_mic"));
      return;
    }

    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      if (timer.current) clearInterval(timer.current);
      setState("working");
      try {
        const wav = await toWav(new Blob(chunks, { type: rec.mimeType }));
        const form = new FormData();
        form.append("audio", wav, "voice.wav");
        const { text } = await api.transcribe(form);
        if (text) onText(text);
        else setError(t("voice_heard_nothing"));
      } catch {
        setError(t("voice_failed"));
      } finally {
        setState("idle");
      }
    };

    recorder.current = rec;
    rec.start();
    setSeconds(0);
    setState("recording");
    timer.current = setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= MAX_SECONDS && rec.state === "recording") rec.stop();
        return s + 1;
      });
    }, 1000);
  }

  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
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
        onClick={state === "recording" ? stop : () => void start()}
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
