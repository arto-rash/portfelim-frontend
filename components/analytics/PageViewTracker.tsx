"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { consentedVisitorId } from "./CookieConsent";

/**
 * Page-view beacon.
 *
 * On every navigation it posts the page, the referrer, the screen width and
 * the UTM tags to this site's own /api/pulse route, which forwards them to the
 * API. With cookie consent it also sends the anonymous `jb_vid` ID (see
 * CookieConsent); without it, nothing identifies the visitor here and the API
 * falls back to a short-lived hash of the network and browser signature. The
 * API hashes the ID too: neither raw value is stored.
 *
 * Skipped for automation, for browsers sending Global Privacy Control, on
 * localhost and Vercel previews (unless NEXT_PUBLIC_ANALYTICS_DEBUG=1), and in
 * the team's own browsers. A browser becomes the team's when a team account
 * signs in to the app (the API says so with `analytics_ignore`) or when the
 * site is opened with ?jb_ignore=1; ?jb_ignore=0 undoes it. The mark is a
 * cookie on .jabish.az, so setting it on either site covers both.
 *
 * Keep this file identical in the landing and app repos.
 */

const ENDPOINT = "/api/pulse";
const IGNORE_KEY = "jb_analytics_ignore";
const IGNORE_COOKIE = "jb_ignore";
/** Five years: a team laptop stays a team laptop. */
const IGNORE_MAX_AGE = 60 * 60 * 24 * 365 * 5;

type Props = Record<string, string | number | boolean>;

/** Set by the mounted tracker so custom events can carry the app's token too. */
let readAuth: (() => string | null) | null = null;

function skip(): boolean {
  if (typeof window === "undefined" || navigator.webdriver) return true;
  if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return true;

  // Neither localhost nor a Vercel preview is real traffic.
  const local = ["localhost", "127.0.0.1"].includes(location.hostname) || location.hostname.endsWith(".vercel.app");
  if (local && process.env.NEXT_PUBLIC_ANALYTICS_DEBUG !== "1") return true;

  if (document.cookie.split("; ").includes(`${IGNORE_COOKIE}=1`)) return true;

  try {
    if (localStorage.getItem(IGNORE_KEY) === "1") return true;
  } catch {
    // Storage blocked: nothing to honour, carry on.
  }

  return false;
}

/**
 * Mark (or unmark) this browser as the team's on both sites.
 *
 * The cookie is scoped to the parent domain so jabish.az and app.jabish.az
 * share it — the landing has no login, so this is the only way it can know.
 * Elsewhere (a preview host) the cookie stays host-only; localStorage is the
 * fallback when cookies are blocked.
 */
export function setIgnored(on: boolean) {
  if (typeof document === "undefined") return;

  const host = location.hostname;
  const domain = host === "jabish.az" || host.endsWith(".jabish.az") ? "; Domain=.jabish.az" : "";
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = on
    ? `${IGNORE_COOKIE}=1; Path=/; Max-Age=${IGNORE_MAX_AGE}; SameSite=Lax${domain}${secure}`
    : `${IGNORE_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${domain}${secure}`;

  try {
    if (on) localStorage.setItem(IGNORE_KEY, "1");
    else localStorage.removeItem(IGNORE_KEY);
  } catch {
    // Storage blocked: the cookie carries it.
  }
}

function send(payload: Record<string, unknown>) {
  if (skip()) return;

  const vid = consentedVisitorId();
  if (vid) payload = { ...payload, vid };

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = readAuth?.();
  if (token) headers.Authorization = `Bearer ${token}`;

  // keepalive lets the request outlive a navigation that starts right after.
  fetch(ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {});
}

/** A custom event, e.g. track("register_submit", { role: "teacher" }). */
export function track(event: string, props?: Props) {
  send({ event, path: location.pathname, props });
}

/**
 * Mount once in the root layout, under a Suspense boundary (useSearchParams).
 * `auth` returns the signed-in member's bearer token, if the site has accounts.
 */
export function PageViewTracker({ auth }: { auth?: () => string | null }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  /** Dedupes StrictMode's double effect and same-URL re-renders. */
  const last = useRef<string | null>(null);
  /** document.referrer describes the first page only; later views are in-site moves. */
  const first = useRef(true);

  useEffect(() => {
    readAuth = auth ?? null;
  }, [auth]);

  useEffect(() => {
    const params = new URLSearchParams(query);

    const ignore = params.get("jb_ignore");
    if (ignore === "1" || ignore === "0") setIgnored(ignore === "1");

    const url = `${pathname}?${query}`;
    if (last.current === url) return;
    last.current = url;

    send({
      event: "pageview",
      path: pathname,
      ref: first.current ? document.referrer || undefined : undefined,
      sw: window.screen?.width,
      lang: navigator.language,
      utm_source: params.get("utm_source") ?? undefined,
      utm_medium: params.get("utm_medium") ?? undefined,
      utm_campaign: params.get("utm_campaign") ?? undefined,
    });
    first.current = false;
  }, [pathname, query]);

  return null;
}
