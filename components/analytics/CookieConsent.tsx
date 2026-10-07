"use client";

import { useEffect, useState } from "react";
import { readStoredLang } from "@/lib/langStorage";

/**
 * The cookie banner, and the one optional cookie behind it.
 *
 * Accepting puts a random, meaningless ID in `jb_vid`, which lets analytics
 * count one phone as one visitor across jabish.az and app.jabish.az and
 * across mobile networks changing its address. Declining keeps the
 * cookieless counting (see PageViewTracker). Either answer is remembered in
 * `jb_consent`; both cookies live on .jabish.az, so a choice made on one site
 * holds on the other and the banner shows once.
 *
 * Not shown to automation, to Global Privacy Control browsers (treated as a
 * no), or in the team's own browsers, which analytics skips anyway.
 *
 * Keep this file identical in the landing and app repos.
 */

const CONSENT_COOKIE = "jb_consent";
const ID_COOKIE = "jb_vid";
/** A year, then the question is asked again. */
const MAX_AGE = 60 * 60 * 24 * 365;

type Choice = "all" | "necessary";

const TEXT = {
  az: {
    body: "Saytın necə istifadə olunduğunu anlamaq üçün anonim kukidən istifadə edirik.",
    more: "Ətraflı",
    reject: "Rədd et",
    accept: "Qəbul et",
  },
  en: {
    body: "We use an anonymous cookie to understand how the site is used.",
    more: "Learn more",
    reject: "Reject",
    accept: "Accept",
  },
  ru: {
    body: "Мы используем анонимный cookie, чтобы понимать, как используется сайт.",
    more: "Подробнее",
    reject: "Отклонить",
    accept: "Принять",
  },
} as const;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const hit = document.cookie.split("; ").find((row) => row.startsWith(`${name}=`));

  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
}

function writeCookie(name: string, value: string, maxAge: number) {
  const host = location.hostname;
  const domain = host === "jabish.az" || host.endsWith(".jabish.az") ? "; Domain=.jabish.az" : "";
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${domain}${secure}`;
}

/** 22 random URL-safe characters: an ID with nothing in it. */
function randomId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** The visitor ID analytics may send: only with consent, and only a well-formed one. */
export function consentedVisitorId(): string | null {
  if (readCookie(CONSENT_COOKIE) !== "all") return null;
  const id = readCookie(ID_COOKIE);

  return id && /^[A-Za-z0-9_-]{16,64}$/.test(id) ? id : null;
}

function choose(choice: Choice) {
  writeCookie(CONSENT_COOKIE, choice, MAX_AGE);
  if (choice === "all") {
    writeCookie(ID_COOKIE, consentedVisitorId() ?? randomId(), MAX_AGE);
  } else {
    writeCookie(ID_COOKIE, "", 0);
  }
}

function shouldAsk(): boolean {
  if (navigator.webdriver) return false;
  if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return false;
  if (readCookie("jb_ignore") === "1") return false;
  try {
    if (localStorage.getItem("jb_analytics_ignore") === "1") return false;
  } catch {
    // Storage blocked: ask anyway.
  }

  return readCookie(CONSENT_COOKIE) === null;
}

/**
 * Mount once per site. `className` places it: the app lifts it above the
 * mobile tab bar; both keep it clear of the WhatsApp button on the right.
 */
export function CookieConsent({ className = "bottom-4" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<keyof typeof TEXT>("az");

  useEffect(() => {
    // Read after mount: cookies and the stored language exist only in the browser.
    const ask = shouldAsk();
    const stored = readStoredLang();
    queueMicrotask(() => {
      setLang(stored);
      setOpen(ask);
    });
  }, []);

  if (!open) return null;

  const text = TEXT[lang];
  const decide = (choice: Choice) => {
    choose(choice);
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={text.body}
      className={`fixed left-4 right-20 z-50 max-w-md rounded-2xl border border-line bg-surface p-4 text-sm text-ink shadow-lift sm:right-auto ${className}`}
    >
      <p className="leading-snug text-ink-secondary">
        {text.body}{" "}
        <a
          href="https://app.jabish.az/privacy#cookies"
          className="font-medium text-brand-600 hover:underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          {text.more}
        </a>
      </p>
      {/* Rejecting is as easy and as visible as accepting: same size, side by side. */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => decide("necessary")}
          className="rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
        >
          {text.reject}
        </button>
        <button
          type="button"
          onClick={() => decide("all")}
          className="rounded-[var(--radius-control)] border border-brand-600 bg-brand-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
        >
          {text.accept}
        </button>
      </div>
    </div>
  );
}
