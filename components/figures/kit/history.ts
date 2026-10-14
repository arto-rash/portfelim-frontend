"use client";

import { createContext, useContext, useRef, useState } from "react";

/**
 * Undo and redo for a figure being edited, whatever its kind. A burst of
 * changes (a drag, a typed word, a slider pulled) is one step: a new step
 * starts after a short quiet moment.
 */

export type FigureHistory = { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean };

/** The open figure's undo and redo, for an editor that shows them itself (the construction toolbar). */
export const FigureHistoryContext = createContext<FigureHistory | null>(null);
export const useFigureHistoryControls = () => useContext(FigureHistoryContext);

const STEPS = 50;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function useFigureHistory<T>(value: T, onChange: (next: T) => void, quietMs = 700) {
  const [past, setPast] = useState<T[]>([]);
  const [future, setFuture] = useState<T[]>([]);
  const lastAt = useRef(0);
  /** What this history last handed out: if the figure is something else now, it was replaced from outside. */
  const emitted = useRef<{ v: T } | null>(null);

  const emit = (next: T) => {
    emitted.current = { v: next };
    onChange(next);
  };
  /** Steps recorded before the figure was replaced from outside would undo into the wrong figure. */
  const stale = () => emitted.current !== null && !same(emitted.current.v, value);
  const forget = () => {
    setPast([]);
    setFuture([]);
    emitted.current = null;
  };

  const change = (next: T) => {
    const now = Date.now();
    if (stale()) setPast([value]);
    else if (now - lastAt.current > quietMs) setPast((p) => [...p.slice(-(STEPS - 1)), value]);
    lastAt.current = now;
    setFuture([]);
    emit(next);
  };

  const undo = () => {
    if (stale()) return forget();
    if (!past.length) return;
    setPast(past.slice(0, -1));
    setFuture([value, ...future].slice(0, STEPS));
    lastAt.current = 0;
    emit(past[past.length - 1]);
  };

  const redo = () => {
    if (stale()) return forget();
    if (!future.length) return;
    setFuture(future.slice(1));
    setPast([...past, value].slice(-STEPS));
    lastAt.current = 0;
    emit(future[0]);
  };

  return { change, undo, redo, canUndo: past.length > 0, canRedo: future.length > 0 };
}

/** ⌘/Ctrl+Z undoes, ⌘/Ctrl+Shift+Z or Ctrl+Y redoes; a text box keeps its own undo for its text. */
export function historyKey(e: React.KeyboardEvent, h: Pick<FigureHistory, "undo" | "redo">): boolean {
  if (e.defaultPrevented || !(e.metaKey || e.ctrlKey)) return false;
  const el = e.target as HTMLElement;
  if (el.closest?.("input, textarea, select, [contenteditable=true]")) return false;
  const key = e.key.toLowerCase();
  if (key === "z" && !e.shiftKey) h.undo();
  else if ((key === "z" && e.shiftKey) || key === "y") h.redo();
  else return false;
  e.preventDefault();
  return true;
}
