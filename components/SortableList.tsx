"use client";

import { useState, type ReactNode } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { GripVertical } from "lucide-react";

/**
 * Drag-to-reorder list, built on framer-motion's Reorder (already a dependency
 * — no drag library needed).
 *
 * Two decisions worth keeping:
 *
 * Drag starts from a handle, not the row. Students answer on phones, and a
 * whole-row drag listener eats the vertical swipe the page needs for
 * scrolling. The handle carries `touch-action: none` so only it claims the
 * gesture; everywhere else on the row still scrolls.
 *
 * The handle is a real button with arrow-key support. Pointer drag is
 * unusable by keyboard and screen-reader users, and a graded exam question is
 * the wrong place to lock people out — the keys move the item and a live
 * region announces where it landed.
 *
 * Works on `keys` — unique primitives — rather than the rendered values, since
 * Reorder tracks identity by value and ordering items are frequently duplicate
 * or empty strings.
 */

type Key = string | number;

export function SortableList({
  keys,
  onReorder,
  renderRow,
  handleLabel,
  announce,
  className = "",
  rowClassName = "",
}: {
  keys: Key[];
  onReorder: (next: Key[]) => void;
  renderRow: (key: Key, position: number) => ReactNode;
  /** Accessible name for a row's handle, e.g. position 1 of 4. */
  handleLabel: (position: number, total: number) => string;
  /** Announced after a keyboard move. */
  announce: (position: number, total: number) => string;
  className?: string;
  rowClassName?: string;
}) {
  const [liveMessage, setLiveMessage] = useState("");

  function move(from: number, to: number) {
    if (to < 0 || to >= keys.length) return;
    const next = [...keys];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onReorder(next);
    setLiveMessage(announce(to, next.length));
  }

  return (
    <>
      <Reorder.Group
        axis="y"
        values={keys}
        onReorder={onReorder}
        className={`space-y-2 ${className}`}
      >
        {keys.map((key, position) => (
          <SortableRow
            key={key}
            value={key}
            position={position}
            total={keys.length}
            handleLabel={handleLabel}
            onMove={move}
            className={rowClassName}
          >
            {renderRow(key, position)}
          </SortableRow>
        ))}
      </Reorder.Group>
      <span aria-live="polite" className="sr-only">
        {liveMessage}
      </span>
    </>
  );
}

function SortableRow({
  value,
  position,
  total,
  handleLabel,
  onMove,
  className,
  children,
}: {
  value: Key;
  position: number;
  total: number;
  handleLabel: (position: number, total: number) => string;
  onMove: (from: number, to: number) => void;
  className: string;
  children: ReactNode;
}) {
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);

  return (
    <Reorder.Item
      value={value}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
      className={`flex items-center gap-2 rounded-lg border bg-white ${
        dragging ? "border-brand-300 shadow-lift" : "border-slate-200"
      } ${className}`}
    >
      <button
        type="button"
        // Pointer events rather than a click: the drag has to begin from the
        // press itself, before any click would fire.
        onPointerDown={(e) => {
          e.preventDefault();
          controls.start(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            onMove(position, position - 1);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            onMove(position, position + 1);
          }
        }}
        aria-label={handleLabel(position, total)}
        style={{ touchAction: "none" }}
        className="flex h-11 shrink-0 cursor-grab touch-none items-center rounded px-1 text-slate-300 hover:text-slate-600 focus-visible:text-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 active:cursor-grabbing"
      >
        <GripVertical size={16} />
      </button>
      {children}
    </Reorder.Item>
  );
}
