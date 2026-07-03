"use client";

import { useRef } from "react";
import { Paperclip, Upload, X } from "lucide-react";

/**
 * Styled file picker: a dashed drop-zone button (hides the native control) plus
 * removable chips for the selection. Pass `files` to display the current
 * selection (deferred uploads); omit it for fire-and-forget (auto-upload).
 */
export function FileInput({
  onFiles,
  files,
  accept,
  multiple = false,
  disabled = false,
  label,
  hint,
}: {
  onFiles: (files: File[]) => void;
  files?: File[];
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  label: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  function pick(list: FileList | null) {
    onFiles(Array.from(list ?? []));
    // Reset so selecting the same file again still fires onChange.
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="hidden"
        onChange={(e) => pick(e.target.files)}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center gap-3 rounded-[var(--radius-control)] border border-dashed border-line-strong bg-surface px-4 py-3 text-left transition-colors hover:border-brand-300 hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
          <Upload size={16} />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">{label}</span>
          {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
        </span>
      </button>

      {files && files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center gap-2 rounded-lg bg-surface-subtle px-2.5 py-1.5 text-xs text-ink-secondary"
            >
              <Paperclip size={12} className="shrink-0 text-ink-muted" />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <button
                type="button"
                onClick={() => onFiles(files.filter((_, idx) => idx !== i))}
                aria-label="Remove file"
                className="shrink-0 rounded p-0.5 text-ink-muted transition-colors hover:text-danger"
              >
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
