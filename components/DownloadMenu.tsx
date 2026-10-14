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
  stretch = false,
}: {
  label: string;
  shortLabel?: string;
  /** Fill its cell on a phone (an even row of actions), its own width from sm up. */
  stretch?: boolean;
  onSelect: (format: "pdf" | "docx") => void;
}) {
  return (
    <Dropdown
      align="right"
      trigger={
        <button title={label} className={`${stretch ? "w-full justify-center sm:w-auto" : ""} flex items-center gap-1 whitespace-nowrap rounded-[var(--radius-control)] border border-line-strong bg-surface px-2.5 py-1.5 sm:px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle`}>
          {shortLabel ? (
            // In an even row of actions (stretch) the short label stays at every width; the long one is the tooltip.
            stretch ? (
              <>
                <Download size={14} className="text-ink-muted max-[380px]:hidden" />
                <span>{shortLabel}</span>
              </>
            ) : (
              <>
                <Download size={14} className="text-ink-muted sm:hidden" />
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{label}</span>
              </>
            )
          ) : (
            label
          )}
          {/* With the short label the download icon already says it all. */}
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
