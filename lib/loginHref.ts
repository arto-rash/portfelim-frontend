/**
 * Where a signed-out visitor to a protected page is sent: the login page,
 * remembering the page (login checks ?next= is a path on this site).
 */
export function loginHref(pathname: string | null): string {
  return pathname && pathname !== "/" && pathname !== "/login" ? `/login?next=${encodeURIComponent(pathname)}` : "/login";
}
