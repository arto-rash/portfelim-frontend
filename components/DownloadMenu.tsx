"use client";

import { ChevronDown, FileText } from "lucide-react";
import { Dropdown } from "@/components/ui/Dropdown";

/** A "Download X ▾" button that opens a small PDF / DOCX menu. */
export function DownloadMenu({
  label,
  onSelect,
}: {
  label: string;
  onSelect: (format: "pdf" | "docx") => void;
}) {
  return (
    <Dropdown
      align="right"
      trigger={
        <button className="flex items-center gap-1 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle">
          {label} <ChevronDown size={14} className="text-ink-muted" />
        </button>
      }
      items={(["pdf", "docx"] as const).map((format) => ({
        label: format.toUpperCase(),
        icon: <FileText size={14} />,
        onSelect: () => onSelect(format),
      }))}
    />
  );
}
