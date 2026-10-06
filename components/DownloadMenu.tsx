"use client";

import { ChevronDown, Download, FileText } from "lucide-react";
import { Dropdown } from "@/components/ui/Dropdown";

/**
 * A "Download X ▾" button that opens a small PDF / DOCX menu. `shortLabel`,
 * when given, replaces the label on phones (with a download icon), where the
 * full wording made toolbars wrap.
 */
export function DownloadMenu({
  label,
  shortLabel,
  onSelect,
}: {
  label: string;
  shortLabel?: string;
  onSelect: (format: "pdf" | "docx") => void;
}) {
  return (
    <Dropdown
      align="right"
      trigger={
        <button className="flex items-center gap-1 whitespace-nowrap rounded-[var(--radius-control)] border border-line-strong bg-surface px-2.5 py-1.5 sm:px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle">
          {shortLabel ? (
            <>
              <Download size={14} className="text-ink-muted sm:hidden" />
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{label}</span>
            </>
          ) : (
            label
          )}
          {/* With the short label the download icon already says it all on a phone. */}
          <ChevronDown size={14} className={`text-ink-muted ${shortLabel ? "hidden sm:block" : ""}`} />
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
