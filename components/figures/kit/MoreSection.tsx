"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** Rarely needed options, folded away until asked for. */
export function MoreSection({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink md:min-h-8">
        <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        {t("fig_more")}
      </button>
      {open && <div className="mt-1 space-y-2">{children}</div>}
    </div>
  );
}
