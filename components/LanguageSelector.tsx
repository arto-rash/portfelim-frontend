"use client";

import { useEffect, useRef, useState } from "react";
import { Globe, Check, ChevronDown } from "lucide-react";
import { LANGS, useI18n } from "@/lib/i18n";

const NAMES: Record<string, string> = {
  az: "Azərbaycan",
  ru: "Русский",
  en: "English",
};

export function LanguageSelector({ className, dropUp = false }: { className?: string; dropUp?: boolean }) {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div ref={ref} className={`relative ${className ?? ""}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Language"
        className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <Globe size={15} className="text-slate-400" />
        {lang.toUpperCase()}
        <ChevronDown size={14} className={`text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute right-0 z-50 w-40 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg ${
            dropUp ? "bottom-full mb-1" : "mt-1"
          }`}
        >
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => {
                setLang(l.code);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-slate-50 ${
                lang === l.code ? "font-medium text-indigo-600" : "text-slate-700"
              }`}
            >
              {NAMES[l.code] ?? l.label}
              {lang === l.code && <Check size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
