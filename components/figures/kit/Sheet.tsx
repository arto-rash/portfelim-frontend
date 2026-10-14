"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Modal } from "@/components/ui/Modal";

/** True on a phone-width screen, where pickers rise from the bottom. */
export function usePhone(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

/**
 * A picker for one thing on a figure — its look, a circuit part — in a
 * sheet from the bottom on a phone, a card under the drawing on a computer.
 */
export function Sheet({ title, leading, onClose, children }: { title: string; leading?: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  const { t } = useI18n();
  const phone = usePhone();
  if (phone) {
    return (
      <Modal open onClose={onClose} sheet title={title} size="sm">
        {children}
      </Modal>
    );
  }
  return (
    <div className="space-y-2 rounded-xl border border-line bg-surface p-3 shadow-card">
      <div className="flex items-center gap-2">
        {leading}
        <span className="text-sm font-semibold text-ink">{title}</span>
        <button type="button" onClick={onClose} aria-label={t("close")} className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink">
          <X size={16} />
        </button>
      </div>
      {children}
    </div>
  );
}
