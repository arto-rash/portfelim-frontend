"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

export type DropdownItem =
  | {
      label: React.ReactNode;
      icon?: React.ReactNode;
      onSelect?: () => void;
      href?: undefined;
      danger?: boolean;
      active?: boolean;
    }
  | "separator";

/** Animated menu anchored to a trigger. Closes on outside click / Esc / select. */
export function Dropdown({
  trigger,
  items,
  align = "right",
  header,
}: {
  trigger: React.ReactNode;
  items: DropdownItem[];
  align?: "left" | "right";
  header?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  /**
   * Opens to the side asked for, but flips when that would push the menu off
   * the screen — on a phone a right-aligned menu under a button near the left
   * edge used to open half off-screen. Measured and moved before paint.
   */
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!open || !el) return;
    const rect = el.getBoundingClientRect();
    if (align === "right" && rect.left < 8) {
      el.style.right = "auto";
      el.style.left = "0";
    } else if (align === "left" && rect.right > window.innerWidth - 8) {
      el.style.left = "auto";
      el.style.right = "0";
    }
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((v) => !v)}>{trigger}</div>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
            className={`absolute top-full z-50 mt-1.5 min-w-48 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lift ${
              align === "right" ? "right-0" : "left-0"
            }`}
          >
            {header && <div className="border-b border-line px-3 py-2">{header}</div>}
            {items.map((item, i) =>
              item === "separator" ? (
                <div key={`sep-${i}`} className="my-1 border-t border-line" />
              ) : (
                <button
                  key={i}
                  onClick={() => {
                    setOpen(false);
                    item.onSelect?.();
                  }}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                    item.danger
                      ? "text-danger hover:bg-danger-bg"
                      : item.active
                        ? "bg-brand-50 font-medium text-brand-700"
                        : "text-ink-secondary hover:bg-surface-subtle hover:text-ink"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ),
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
