"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** Side of the square the cropper saves, in pixels (the server keeps up to 512). */
const OUT = 512;
const MAX_ZOOM = 4;

type View = { zoom: number; x: number; y: number };

/**
 * Circle crop before a profile photo is uploaded: the teacher drags the photo
 * and zooms (slider, pinch or wheel) until their face fills the circle. What
 * is inside the circle's square is saved, so the public page shows exactly
 * that, whatever shape the original was (phone screenshots with black bars
 * were coming out half black).
 */
export function AvatarCropper({
  file,
  onCancel,
  onDone,
}: {
  file: File;
  onCancel: () => void;
  onDone: (cropped: File) => void;
}) {
  const { t } = useI18n();
  const frame = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [size, setSize] = useState(0);
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  // Made and revoked in the same effect, so a remount gets a live URL.
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const load = new Image();
    load.onload = () => {
      setSrc(url);
      setImg(load);
    };
    load.src = url;
    return () => {
      load.onload = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Scale at zoom 1: the photo just covers the square (no empty edges).
  const base = img && size ? Math.max(size / img.naturalWidth, size / img.naturalHeight) : 1;

  /** Keeps the photo covering the whole square at any zoom. */
  function clamp(v: View): View {
    if (!img || !size) return v;
    const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom));
    const w = img.naturalWidth * base * zoom;
    const h = img.naturalHeight * base * zoom;
    const maxX = (w - size) / 2;
    const maxY = (h - size) / 2;
    return {
      zoom,
      x: Math.min(maxX, Math.max(-maxX, v.x)),
      y: Math.min(maxY, Math.max(-maxY, v.y)),
    };
  }

  function onPointerDown(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom };
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, next);

    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const zoom = pinch.current.zoom * (dist / pinch.current.dist);
      setView((v) => clamp({ ...v, zoom }));
      return;
    }
    setView((v) => clamp({ ...v, x: v.x + next.x - prev.x, y: v.y + next.y - prev.y }));
  }

  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  }

  function zoomTo(zoom: number) {
    // Zoom around the centre: offsets scale with the photo.
    setView((v) => clamp({ zoom, x: (v.x * zoom) / v.zoom, y: (v.y * zoom) / v.zoom }));
  }

  async function save() {
    if (!img || !size) return;
    setBusy(true);
    const scale = base * view.zoom; // screen px per source px
    const sw = size / scale;
    const sx = img.naturalWidth / 2 - (size / 2 + view.x) / scale;
    const sy = img.naturalHeight / 2 - (size / 2 + view.y) / scale;

    const canvas = document.createElement("canvas");
    canvas.width = OUT;
    canvas.height = OUT;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, OUT, OUT);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, sw, sw, 0, 0, OUT, OUT);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    setBusy(false);
    if (blob) onDone(new File([blob], "avatar.jpg", { type: "image/jpeg" }));
  }

  const w = img ? img.naturalWidth * base * view.zoom : 0;
  const h = img ? img.naturalHeight * base * view.zoom : 0;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onCancel}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-base font-semibold text-slate-900">{t("avatar_crop_title")}</h2>
        <p className="mt-1 text-sm text-slate-500">{t("avatar_crop_hint")}</p>

        <div
          ref={frame}
          className="relative mt-4 aspect-square w-full touch-none select-none overflow-hidden rounded-xl bg-slate-900"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(e) => zoomTo(view.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))}
          style={{ cursor: "grab" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {src && <img
            src={src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={{
              width: w || undefined,
              height: h || undefined,
              left: size / 2 - w / 2 + view.x,
              top: size / 2 - h / 2 + view.y,
              visibility: img && size ? "visible" : "hidden",
            }}
          />}
          {/* The circle the public page shows; outside it is dimmed. */}
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] ring-2 ring-white/80" />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => zoomTo(view.zoom / 1.2)}
            aria-label="−"
            className="grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <Minus size={16} />
          </button>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={view.zoom}
            onChange={(e) => zoomTo(Number(e.target.value))}
            className="flex-1 accent-brand-600"
            aria-label={t("avatar_crop_zoom")}
          />
          <button
            type="button"
            onClick={() => zoomTo(view.zoom * 1.2)}
            aria-label="+"
            className="grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <Plus size={16} />
          </button>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={!img || busy}
            className="flex-1 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? t("saving") : t("avatar_crop_use")}
          </button>
        </div>
      </div>
    </div>
  );
}
