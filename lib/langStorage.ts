/**
 * Where the UI language choice lives.
 *
 * It used to be localStorage only, which is per-origin — so jabish.az and
 * app.jabish.az each kept their own copy and could disagree. Someone browsing
 * the marketing site in Azerbaijani would click through to a login page still
 * set to whatever that origin last stored, which is how the login screen ended
 * up in English for people who never chose English there.
 *
 * The cookie is scoped to the parent domain so both hosts read the same value.
 * localStorage is still written, and still read as a fallback, so a device that
 * chose a language before this existed keeps it.
 *
 * Keep this file identical in the landing and app repos.
 */

export const LANG_KEY = "fa_lang";

export type StoredLang = "az" | "ru" | "en";

function isLang(v: string | null | undefined): v is StoredLang {
  return v === "az" || v === "ru" || v === "en";
}

/**
 * `.jabish.az` covers the apex and every subdomain. Anything else — localhost,
 * a Vercel preview — gets no domain attribute, where a host-only cookie is
 * both correct and all that would work.
 */
function domainAttribute(): string {
  const host = window.location.hostname;

  return host === "jabish.az" || host.endsWith(".jabish.az") ? "; domain=.jabish.az" : "";
}

function readCookie(): string | null {
  const hit = document.cookie.split("; ").find((row) => row.startsWith(`${LANG_KEY}=`));

  return hit ? decodeURIComponent(hit.slice(LANG_KEY.length + 1)) : null;
}

/**
 * The stored language: shared cookie first, then this origin's localStorage,
 * then Azerbaijani. Returns the default on the server, where neither exists.
 */
export function readStoredLang(): StoredLang {
  if (typeof window === "undefined") return "az";

  const shared = readCookie();
  if (isLang(shared)) return shared;

  try {
    const local = localStorage.getItem(LANG_KEY);
    if (isLang(local)) return local;
  } catch {
    // Safari in private mode throws on access rather than returning null.
  }

  return "az";
}

/** Persist a choice to both stores so the two sites stay in step. */
export function writeStoredLang(lang: StoredLang): void {
  if (typeof window === "undefined") return;

  // A year, and Lax so following a link from jabish.az to app.jabish.az still
  // sends it. No Secure flag: it would drop the cookie on http://localhost.
  document.cookie = `${LANG_KEY}=${lang}; path=/; max-age=31536000; samesite=lax${domainAttribute()}`;

  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Private mode again — the cookie above is enough on its own.
  }
}
