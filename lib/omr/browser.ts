"use client";

import { toGray, type Gray } from "./geometry";

/** A video frame or a picture, as grey pixels, no larger than `max` on its long side. */
export function grayOf(source: CanvasImageSource & { width?: number; height?: number; videoWidth?: number; videoHeight?: number }, max = 1800): Gray | null {
  const sw = source.videoWidth || (source.width as number) || 0;
  const sh = source.videoHeight || (source.height as number) || 0;
  if (!sw || !sh) return null;
  const k = Math.min(1, max / Math.max(sw, sh));
  const w = Math.round(sw * k);
  const h = Math.round(sh * k);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, w, h);
  return toGray(ctx.getImageData(0, 0, w, h).data, w, h);
}

/** Grey pixels as a JPEG data URL — the whole picture, or a part of it (in pixels). */
export function jpegOf(g: Gray, quality = 0.72, part?: { x: number; y: number; w: number; h: number }): string {
  const r = part ?? { x: 0, y: 0, w: g.w, h: g.h };
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(r.w);
  canvas.height = Math.round(r.h);
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const sx = Math.min(g.w - 1, Math.max(0, Math.round(r.x + x)));
      const sy = Math.min(g.h - 1, Math.max(0, Math.round(r.y + y)));
      const v = g.data[sy * g.w + sx];
      const k = (y * canvas.width + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/jpeg", quality);
}

/** A short beep and a buzz: the sheet was read (where the phone allows). */
export function signal(ok: boolean) {
  try {
    navigator.vibrate?.(ok ? 60 : [40, 60, 40]);
  } catch {
    /* no vibration */
  }
  try {
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const o = ac.createOscillator();
    const gain = ac.createGain();
    o.frequency.value = ok ? 880 : 330;
    gain.gain.value = 0.08;
    o.connect(gain).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + 0.12);
    o.onended = () => void ac.close();
  } catch {
    /* no sound */
  }
}
