"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readStoredLang, useI18n } from "@/lib/i18n";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * "Google ilə davam edin".
 *
 * One button for signing in and signing up, because from the visitor's side it
 * is one action — asking whether they already have an account is asking them to
 * remember something they came here to avoid.
 *
 * Google renders the button itself rather than us drawing one. Their branding
 * terms govern the mark, the wording and the spacing, and a hand-drawn
 * lookalike is both a licence problem and the thing that quietly stops looking
 * official after their next revision. `text: "continue_with"` is what produces
 * the "continue with" phrasing; the locale follows the app's language, and
 * Google falls back to English for anything it does not translate.
 *
 * The script is loaded on demand rather than in the root layout: it is only
 * needed on two pages, and it sets cookies, so it should not load for everyone
 * who visits.
 */

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            ux_mode?: string;
          }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

const SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const SCRIPT_ID = "google-identity-services";

/** The rendered button's own size, so the reserved slot matches it exactly. */
const BUTTON_WIDTH = 320;
const BUTTON_HEIGHT = 40;

/**
 * The library is loaded with ?hl=<lang>, which is how Google documents setting
 * its language. Without it the button first paints in the Google account or
 * browser language and only then swaps to the locale passed to renderButton —
 * a visible flash of "Continue with Google" before "Google ilə davam edin".
 *
 * The language is read from storage rather than from context because context is
 * still on its default during the first render, and this choice cannot wait: hl
 * is fixed by the URL the script is fetched from. Passing `locale` to
 * renderButton afterwards does not override it — measured, not assumed — so a
 * language change while the script is loaded needs a refetch. See
 * staleLocaleReload below.
 */
function loadScript(lang: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();

    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("gsi")));

      return;
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = `${SCRIPT_SRC}?hl=${encodeURIComponent(lang)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("gsi"));
    document.head.appendChild(script);
  });
}

/**
 * True when the already-loaded GSI script is on a different locale than the one
 * now selected, and the page can be reloaded to refetch it without costing
 * anything.
 *
 * The auth pages carry a language selector, so this is reachable: pick another
 * language and the surrounding page re-renders while Google's button keeps the
 * language its script was fetched with. A reload is the only way to change it.
 *
 * Guarded on an untouched form, because a reload throws away whatever has been
 * typed. Someone fixing the language does it before filling anything in; if
 * they do it after, a button in the previous language is much the smaller
 * annoyance, and the next page load puts it right.
 */
function staleLocaleReload(lang: string): boolean {
  const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
  if (!existing) return false;

  const loaded = new URL(existing.src, window.location.href).searchParams.get("hl");
  if (!loaded || loaded === lang) return false;

  // If a reload for this language already happened and the script still came
  // back on the old locale, accept the stale button. Sign-in is the last page
  // in the product that can afford a refresh loop.
  if (readReloadMark() === lang) return false;

  const typedInto = [...document.querySelectorAll("input")].some((input) => input.value !== "");

  return !typedInto;
}

const RELOAD_MARK = "gsi_locale_reload";

function readReloadMark(): string | null {
  try {
    return sessionStorage.getItem(RELOAD_MARK);
  } catch {
    // Private mode: no mark, so the guard simply does not engage.
    return null;
  }
}

function markReload(lang: string): void {
  try {
    sessionStorage.setItem(RELOAD_MARK, lang);
  } catch {
    /* see readReloadMark */
  }
}

export function GoogleButton({
  onCredential,
  disabled,
  dividerLabel,
}: {
  onCredential: (credential: string) => void;
  disabled?: boolean;
  /**
   * "or", rendered BELOW the button when given.
   *
   * The divider belongs to the button rather than the page because the two
   * have to disappear together: this component renders nothing when there is
   * no client id or Google fails to load, and a page that drew its own
   * divider would be left with an "or" separating a form from nothing.
   */
  dividerLabel?: string;
}) {
  const { lang } = useI18n();
  const holder = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  // Drives the placeholder. The iframe takes a moment to arrive even on a warm
  // connection, and an empty gap that suddenly fills reads as jank.
  const [ready, setReady] = useState(false);

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  // Held in a ref so re-rendering the parent (typing in the email field, say)
  // cannot tear down and re-mount Google's button underneath the visitor.
  // Written after commit rather than during render: a render can be discarded
  // and replayed, and a ref written in one is not.
  const callback = useRef(onCredential);
  useEffect(() => {
    callback.current = onCredential;
  }, [onCredential]);

  const render = useCallback(async () => {
    if (!clientId || !holder.current) return;

    if (staleLocaleReload(lang)) {
      markReload(lang);
      window.location.reload();

      return;
    }

    setReady(false);

    try {
      await loadScript(readStoredLang());
    } catch {
      setFailed(true);

      return;
    }

    const gsi = window.google?.accounts?.id;
    if (!gsi || !holder.current) return;

    gsi.initialize({
      client_id: clientId,
      callback: (response) => callback.current(response.credential),
    });

    holder.current.replaceChildren();
    gsi.renderButton(holder.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      logo_alignment: "center",
      locale: lang,
      width: BUTTON_WIDTH,
    });

    setReady(true);
  }, [clientId, lang]);

  useEffect(() => {
    // In a microtask so the effect body itself never updates state, which is
    // what cascades renders.
    queueMicrotask(() => void render());
  }, [render]);

  // Without a client id configured the feature simply is not offered. Rendering
  // a dead button would be worse than rendering nothing.
  if (!clientId || failed) return null;

  return (
    <>
      <div
        // Google's iframe ignores pointer-events from a parent, so a submit in
        // flight is covered by dimming plus the guard in the handler.
        className={`mt-6 flex justify-center ${disabled ? "pointer-events-none opacity-60" : ""}`}
      >
        {/* The slot is reserved at the button's real size, so the form does
            not jump when the iframe lands. The holder stays mounted throughout
            — Google renders into it, so it cannot be swapped for the
            placeholder. */}
        <div style={{ width: BUTTON_WIDTH, height: BUTTON_HEIGHT }} className="relative">
          {!ready && (
            <Skeleton className="absolute inset-0 h-full w-full rounded-[4px]" />
          )}
          <div ref={holder} />
        </div>
      </div>

      {dividerLabel && (
        <div className="mt-6 flex items-center gap-3">
          <span className="h-px flex-1 bg-line" />
          <span className="text-xs uppercase tracking-wider text-ink-muted">{dividerLabel}</span>
          <span className="h-px flex-1 bg-line" />
        </div>
      )}
    </>
  );
}
