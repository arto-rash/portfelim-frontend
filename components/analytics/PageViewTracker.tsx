"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Cookieless page-view beacon.
 *
 * On every navigation it posts the page, the referrer, the screen width and
 * the UTM tags to this site's own /api/pulse route, which forwards them to the
 * API. Nothing is written to the browser and nothing identifies the visitor
 * here: the API derives a short-lived visitor hash from the address and the
 * browser signature, and the raw values are never stored.
 *
 * Skipped for automation, for browsers sending Global Privacy Control, on
 * localhost and Vercel previews (unless NEXT_PUBLIC_ANALYTICS_DEBUG=1), and for anyone who opened
 * the site with ?jb_ignore=1 — the way the team keeps its own visits out of
 * the numbers. ?jb_ignore=0 undoes that.
 *
 * Keep this file identical in the landing and app repos.
 */

const ENDPOINT = "/api/pulse";
const IGNORE_KEY = "jb_analytics_ignore";

type Props = Record<string, string | number | boolean>;

/** Set by the mounted tracker so custom events can carry the app's token too. */
let readAuth: (() => string | null) | null = null;

function skip(): boolean {
  if (typeof window === "undefined" || navigator.webdriver) return true;
  if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return true;

  // Neither localhost nor a Vercel preview is real traffic.
  const local = ["localhost", "127.0.0.1"].includes(location.hostname) || location.hostname.endsWith(".vercel.app");
  if (local && process.env.NEXT_PUBLIC_ANALYTICS_DEBUG !== "1") return true;

  try {
    if (localStorage.getItem(IGNORE_KEY) === "1") return true;
  } catch {
    // Storage blocked: nothing to honour, carry on.
  }

  return false;
}

function send(payload: Record<string, unknown>) {
  if (skip()) return;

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
    if (ignore === "1" || ignore === "0") {
      try {
        if (ignore === "1") localStorage.setItem(IGNORE_KEY, "1");
        else localStorage.removeItem(IGNORE_KEY);
      } catch {
        // Storage blocked: the visit is still counted, or still not.
      }
    }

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
