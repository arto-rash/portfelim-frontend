"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Modal } from "@/components/ui/Modal";
import type { Look, ResolvedLook } from "@/lib/figures/look";
import { LookPicker, LookSwatch, type LookRow } from "./LookPicker";

/** True on a phone-width screen, where pickers rise from the bottom. */
function usePhone(): boolean {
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
 * The look of one element — tapped on the drawing or chosen from the list —
 * in a sheet from the bottom on a phone, a card under the drawing on a
 * computer. Each tap applies at once; the drawing above shows it.
 */
export function StyleSheet({ name, look, rows, onChange, onClose }: { name: string; look: ResolvedLook; rows: LookRow[]; onChange: (patch: Look) => void; onClose: () => void }) {
  const { t } = useI18n();
  const phone = usePhone();
  const body = <LookPicker look={look} rows={rows} onChange={onChange} />;
  if (phone) {
    return (
      <Modal open onClose={onClose} sheet title={name} size="sm">
        {body}
      </Modal>
    );
  }
  return (
    <div className="space-y-2 rounded-xl border border-line bg-surface p-3 shadow-card">
      <div className="flex items-center gap-2">
        <LookSwatch look={look} rows={rows} />
        <span className="text-sm font-semibold text-ink">{name}</span>
        <button type="button" onClick={onClose} aria-label={t("close")} className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink">
          <X size={16} />
        </button>
      </div>
      {body}
    </div>
  );
}
