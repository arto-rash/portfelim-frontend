"use client";

import { useRef, useState } from "react";
import { Loader2, Search, Upload } from "lucide-react";
import { ApiError, api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { ImageFigure } from "@/lib/figures/types";
import { FigureView } from "./FigureView";

/**
 * Choosing a picture: the teacher's own file, or one a web image search
 * finds. Either way it is copied to our storage before it is used; a found
 * picture keeps the site it came from as a small credit.
 */
export function ImagePicker({ figure, onChange }: { figure: ImageFigure | null; onChange: (next: ImageFigure) => void }) {
  const { t } = useI18n();
  const fileInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(figure?.query ?? "");
  const [results, setResults] = useState<Awaited<ReturnType<typeof api.searchFigurePictures>> | null>(null);
  // Previews some sites refuse to show: their cards are taken away.
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const shown = results?.filter((r) => !broken.has(r.id)) ?? null;

  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : t("fig_picture_failed"));

  async function upload(file: File) {
    setError(null);
    setBusy("upload");
    try {
      const form = new FormData();
      form.append("file", file);
      onChange(await api.uploadFigurePicture(form));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setError(null);
    setBusy("search");
    try {
      setResults(await api.searchFigurePictures(query.trim()));
      setBroken(new Set());
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  async function choose(id: string) {
    setError(null);
    setBusy(id);
    try {
      onChange({ ...(await api.importFigurePicture(id)), query: query.trim() || undefined });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      {figure?.file && <FigureView figure={figure} />}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={busy !== null}
          className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:border-brand-500 disabled:opacity-60"
        >
          {busy === "upload" ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {t("fig_picture_upload")}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
        />
        <span className="text-xs text-slate-400">{t("or")}</span>
        <form onSubmit={search} className="flex min-w-[14rem] flex-1 items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("fig_picture_search_ph")}
            className="w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700 outline-none focus:border-brand-500"
          />
          <button
            type="submit"
            disabled={busy !== null || !query.trim()}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {busy === "search" ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} {t("fig_picture_search")}
          </button>
        </form>
      </div>
      <p className="text-xs text-slate-400">{t("fig_picture_hint")}</p>
      {error && <p className="text-xs text-red-600">{error}</p>}

      {shown && shown.length === 0 && <p className="text-sm text-slate-500">{t("fig_picture_none")}</p>}
      {shown && shown.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {shown.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => void choose(r.id)}
              disabled={busy !== null}
              title={[r.title, r.credit.author].filter(Boolean).join(" · ")}
              className="group relative aspect-square overflow-hidden rounded border border-slate-200 bg-white hover:border-brand-500 disabled:opacity-60"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- third-party previews, shown only while choosing */}
              <img
                src={r.preview}
                alt={r.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setBroken((prev) => new Set(prev).add(r.id))}
                className="h-full w-full object-contain"
              />
              {busy === r.id && (
                <span className="absolute inset-0 grid place-items-center bg-white/70">
                  <Loader2 size={18} className="animate-spin text-brand-600" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
