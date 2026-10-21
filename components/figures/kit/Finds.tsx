"use client";

import { useI18n } from "@/lib/i18n";
import { HEAD } from "./controls";
import { Choice } from "./Choice";

/** What the student finds, and what it comes to. */
export function Finds({ value, options, onChange, answer }: { value: string; options: { id: string; label: string }[]; onChange: (id: string) => void; answer?: string | null }) {
  const { t } = useI18n();
  const asked = options.some((o) => o.id === value) ? value : "";
  return (
    <div className="space-y-1.5">
      <p className={HEAD}>{t("mach_find")}</p>
      <Choice value={asked} label={t("mach_find")} onChange={onChange} options={[...options.map((o) => ({ id: o.id, label: <i>{o.label}</i> })), { id: "", label: t("mach_none") }]} />
      {asked && answer && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{answer}</span></p>}
    </div>
  );
}
