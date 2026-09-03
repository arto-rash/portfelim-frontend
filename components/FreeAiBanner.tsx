"use client";

import { useSyncExternalStore } from "react";
import { Sparkles, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * Announcement: AI generation is unmetered for now, and will not stay that way.
 *
 * Two things a teacher needs to know, and both matter. That it is free, so
 * nobody rations their own use of a tool that costs them nothing today. And
 * that it will not stay free, so the first invoice is not a surprise — telling
 * people late is how a product loses trust it spent months earning.
 *
 * Dismissible, and it stays dismissed. This is news, not a warning: it earns
 * one read, and a banner that cannot be closed is read once and resented after.
 *
 * Rendered only for teachers, and only while FEATURES.credits is off — the flag
 * that also hides the balance and the top-up button. When billing returns, the
 * flag flips and this goes with it.
 */
const DISMISSED_KEY = "pf_free_ai_seen";

/**
 * localStorage as an external store rather than state synced in an effect.
 *
 * The server snapshot says "dismissed", so the banner is absent from the
 * server-rendered HTML and hydration matches for the people who already closed
 * it — no flash of a banner they have seen and answered. Anyone who has not
 * seen it gets it on the first client render.
 */
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);

  return () => {
    listeners.delete(onChange);
  };
}

/** A boolean, so React's snapshot comparison is by value and stays stable. */
function isDismissed() {
  return localStorage.getItem(DISMISSED_KEY) === "1";
}

export function FreeAiBanner() {
  const { t } = useI18n();
  const dismissed = useSyncExternalStore(subscribe, isDismissed, () => true);

  if (dismissed) return null;

  return (
    // A plain div, not <aside>: the sidebar is already a complementary landmark,
    // and a second unlabelled one leaves a screen-reader user hearing
    // "complementary" twice with nothing to tell them apart.
    <div className="border-b border-brand-100 bg-gradient-to-r from-brand-50 via-brand-50/70 to-surface">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5 sm:gap-4">
        <span
          aria-hidden
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600/10 text-brand-600 ring-1 ring-inset ring-brand-600/10"
        >
          <Sparkles size={17} />
        </span>

        <div className="min-w-0 flex-1">
          {/* The pill carries the headline fact on its own, so the eye lands on
              "free" before it reads a word. The title then says what is free
              rather than repeating that it is. */}
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
              {t("free_ai_badge")}
            </span>
            <p className="text-sm font-semibold text-ink">
              {t("free_ai_title_pre")} <span className="mark-swipe">{t("free_ai_title_em")}</span>
            </p>
          </div>
          {/* Capped in characters, not pixels: on a wide monitor a full-width
              line is a measure nobody finishes reading. */}
          <p className="mt-0.5 max-w-[68ch] text-[13px] leading-relaxed text-ink-secondary">
            {t("free_ai_body")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            localStorage.setItem(DISMISSED_KEY, "1");
            listeners.forEach((notify) => notify());
          }}
          aria-label={t("close")}
          className="-mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-brand-100 hover:text-ink-secondary"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
