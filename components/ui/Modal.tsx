"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-2xl",
} as const;

/**
 * The single animated modal implementation (replaces the hand-rolled
 * `fixed inset-0` overlays). Esc + backdrop close, body scroll lock.
 */
export function Modal({
  open,
  onClose,
  title,
  size = "md",
  zIndex = 50,
  sheet = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  size?: keyof typeof SIZES;
  zIndex?: number;
  /** On phones, rise from the bottom edge (thumb reach) instead of floating in the middle. */
  sheet?: boolean;
  children: React.ReactNode;
}) {
  // Portal to <body> so the fixed overlay is viewport-relative even when a
  // transformed ancestor (e.g. the animated shell/TopBar) is in the tree.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!mounted || !document.body) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={`fixed inset-0 grid bg-ink/45 backdrop-blur-[2px] ${
            sheet ? "items-end sm:place-items-center sm:p-4" : "place-items-center p-4"
          }`}
          style={{ zIndex }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`max-h-[90vh] w-full ${SIZES[size]} overflow-y-auto bg-surface shadow-modal ${
              sheet
                ? "max-sm:max-w-none rounded-t-[var(--radius-card)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-[var(--radius-card)] sm:p-6"
                : "rounded-[var(--radius-card)] p-6"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {title && (
              <div className="mb-4 flex items-start justify-between gap-3">
                <h2 className="min-w-0 break-words font-display text-lg font-bold text-ink [overflow-wrap:anywhere]">{title}</h2>
                <button
                  onClick={onClose}
                  aria-label="Close"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                >
                  <X size={16} />
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
