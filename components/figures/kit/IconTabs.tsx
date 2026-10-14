"use client";

import { Eye, Palette, Table2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export type EditorTab = "data" | "look" | "show";

/**
 * The editor's three places — the numbers, how it looks, what it writes on
 * itself — one at a time, so only a few controls are ever in view.
 */
export function IconTabs({ value, onChange, tabs = ["data", "look", "show"] }: { value: EditorTab; onChange: (t: EditorTab) => void; tabs?: EditorTab[] }) {
  const { t } = useI18n();
  const meta = {
    data: { icon: Table2, label: t("fig_tab_data") },
    look: { icon: Palette, label: t("fig_tab_look") },
    show: { icon: Eye, label: t("fig_tab_show") },
  };
  return (
    <div role="tablist" className="grid rounded-xl border border-line bg-surface-subtle p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      {tabs.map((id) => {
        const { icon: Icon, label } = meta[id];
        const on = value === id;
        return (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors md:min-h-9 ${on ? "bg-surface text-brand-700 shadow-card" : "text-ink-muted hover:text-ink"}`}
          >
            <Icon size={16} aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
