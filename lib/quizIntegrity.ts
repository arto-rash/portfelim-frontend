"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Integrity, QuizAnswerValue } from "@/lib/api";

/**
 * What the quiz page notices while a student writes: leaving the page (another
 * tab, another app), how long they were away, pasting into an answer, leaving
 * full screen. Sent with the answers for the teacher to see — a sign, not
 * proof, and said so to the student up front.
 *
 * Kept in localStorage with the attempt (the answers too), so reopening the
 * page carries on rather than starting clean.
 */

const DEVICE_KEY = "jb_device";
const attemptKey = (quizId: number) => `jb_quiz_${quizId}`;

/** A random id for this browser, made once: the quiz resumes on it. */
export function deviceId(): string | undefined {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/[^A-Za-z0-9_-]/g, "");
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return undefined;
  }
}

/** Kept so a reopened page can carry on: the password is the quiz's own code, already given to the class. */
export type SavedAttempt = { token: string; name: string; password?: string; answers: Record<number, QuizAnswerValue>; integrity: Integrity; started: number };

export function loadAttempt(quizId: number): SavedAttempt | null {
  try {
    const raw = localStorage.getItem(attemptKey(quizId));
    return raw ? (JSON.parse(raw) as SavedAttempt) : null;
  } catch {
    return null;
  }
}

export function saveAttempt(quizId: number, attempt: SavedAttempt | null) {
  try {
    if (attempt) localStorage.setItem(attemptKey(quizId), JSON.stringify(attempt));
    else localStorage.removeItem(attemptKey(quizId));
  } catch {
    /* private mode: nothing kept, nothing breaks */
  }
}

const EMPTY: Integrity = { leaves: 0, away_seconds: 0, pastes: 0, fullscreen_exits: 0, events: [] };

/**
 * Watches the page while `active`. `started` is when the attempt began (ms),
 * for the timeline; `initial` carries counts over from before a reload.
 */
export function useIntegrity(active: boolean, started: number, initial: Integrity | null, fullscreen: boolean) {
  const data = useRef<Integrity>({ ...EMPTY, ...initial, events: [...(initial?.events ?? [])] });
  const awaySince = useRef<number | null>(null);
  const [outOfFullscreen, setOutOfFullscreen] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    data.current = { ...EMPTY, ...initial, events: [...(initial?.events ?? [])] };
  }, [initial]);

  const note = useCallback(
    (type: "leave" | "back" | "paste" | "fs_exit") => {
      const d = data.current;
      if ((d.events ?? []).length < 100) d.events = [...(d.events ?? []), { t: Math.max(0, Math.round((Date.now() - started) / 1000)), type }];
      setVersion((v) => v + 1);
    },
    [started],
  );

  useEffect(() => {
    if (!active) return;
    const leave = () => {
      if (awaySince.current !== null) return;
      awaySince.current = Date.now();
      data.current.leaves += 1;
      note("leave");
    };
    const back = () => {
      if (awaySince.current === null || document.visibilityState !== "visible" || !document.hasFocus()) return;
      data.current.away_seconds = (data.current.away_seconds ?? 0) + Math.round((Date.now() - awaySince.current) / 1000);
      awaySince.current = null;
      note("back");
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? leave() : back());
    const onPaste = () => {
      data.current.pastes = (data.current.pastes ?? 0) + 1;
      note("paste");
    };
    const onFullscreen = () => {
      if (!fullscreen) return;
      const out = !document.fullscreenElement;
      setOutOfFullscreen(out);
      if (out) {
        data.current.fullscreen_exits = (data.current.fullscreen_exits ?? 0) + 1;
        note("fs_exit");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    document.addEventListener("paste", onPaste, true);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", back);
      document.removeEventListener("paste", onPaste, true);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [active, fullscreen, note]);

  /** The counts so far, closing a time away that is still open. */
  const snapshot = useCallback((): Integrity => {
    const d = data.current;
    const open = awaySince.current !== null ? Math.round((Date.now() - awaySince.current) / 1000) : 0;
    return { ...d, away_seconds: (d.away_seconds ?? 0) + open, events: [...(d.events ?? [])] };
  }, []);

  return { snapshot, outOfFullscreen, version };
}

/** Full screen, asked for from a click (browsers allow it only then); quietly nothing where unsupported. */
export function enterFullscreen() {
  try {
    void document.documentElement.requestFullscreen?.().catch(() => {});
  } catch {
    /* iOS Safari: no full screen for pages */
  }
}
