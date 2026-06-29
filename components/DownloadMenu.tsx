"use client";

import { useEffect, useRef, useState } from "react";

/** A "Download X ▾" button that opens a small PDF / DOCX menu. */
export function DownloadMenu({
  label,
  onSelect,
}: {
  label: string;
  onSelect: (format: "pdf" | "docx") => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        {label} <span className="text-slate-400">▾</span>
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-28 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          {(["pdf", "docx"] as const).map((f) => (
            <button
              key={f}
              onClick={() => {
                onSelect(f);
                setOpen(false);
              }}
              className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
            >
              {f.toUpperCase()}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
