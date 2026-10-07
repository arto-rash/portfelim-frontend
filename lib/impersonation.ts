import { api, getToken, setToken } from "./api";

/**
 * "Log in as this user" for admins.
 *
 * The admin's own token is put aside while the app runs on a short-lived
 * token of the user's, then put back. Full page loads on both switches, so
 * nothing cached under one identity leaks into the other.
 */

const ADMIN_TOKEN_KEY = "fa_admin_token";
const RETURN_KEY = "fa_admin_return";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Open the app as user `id`, landing on `path` (their dashboard by default). */
export async function startImpersonation(id: number, path = "/dashboard"): Promise<void> {
  const own = getToken();
  if (!own) return;

  const { token } = await api.adminImpersonate(id);
  localStorage.setItem(ADMIN_TOKEN_KEY, own);
  localStorage.setItem(RETURN_KEY, `/admin/users/${id}`);
  setToken(token);
  window.location.assign(path);
}

/** Whether this browser holds an admin session set aside for one. */
export function isImpersonating(): boolean {
  return read(ADMIN_TOKEN_KEY) !== null;
}

/**
 * Back to the admin's own session, on the page they left from. The user's
 * token is ended on the server first; if that fails (it may have expired),
 * the admin still gets back.
 */
export async function endImpersonation(): Promise<void> {
  const adminToken = read(ADMIN_TOKEN_KEY);
  if (!adminToken) return;

  await api.stopImpersonation().catch(() => undefined);
  const back = read(RETURN_KEY) || "/admin/users";
  setToken(adminToken);
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(RETURN_KEY);
  window.location.assign(back);
}
