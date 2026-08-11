"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";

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

function loadScript(): Promise<void> {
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
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("gsi"));
    document.head.appendChild(script);
  });
}

export function GoogleButton({
  onCredential,
  disabled,
}: {
  onCredential: (credential: string) => void;
  disabled?: boolean;
}) {
  const { lang } = useI18n();
  const holder = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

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

    try {
      await loadScript();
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
      width: 320,
    });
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
    <div
      // Google's iframe ignores pointer-events from a parent, so a submit in
      // flight is covered by dimming plus the guard in the handler.
      className={`mt-4 flex justify-center ${disabled ? "pointer-events-none opacity-60" : ""}`}
    >
      <div ref={holder} />
    </div>
  );
}
