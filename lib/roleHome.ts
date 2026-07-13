import type { User } from "./api";
import { FEATURES } from "./features";

/**
 * Landing page for a logged-in user, by role. Student and staff (qurum) areas
 * are dormant (see lib/features), and their routes are hard-404'd by proxy.ts —
 * so those accounts have no home in the app and fall back to "/login". Callers
 * that redirect a live session there should also end it (see the app root and
 * login page), otherwise the user is authenticated with nowhere to go.
 */
export function roleHome(user: Pick<User, "role" | "is_admin"> | null): string {
  if (!user) return "/";
  if (user.is_admin) return "/admin";
  if (user.role === "teacher") return "/dashboard";
  if (user.role === "staff" && FEATURES.orgs) return "/qurum";
  if (user.role === "student" && FEATURES.students) return "/student";
  return "/login";
}

/** Whether this account has a usable home in the current (AI-first) app. */
export function roleSupported(user: Pick<User, "role" | "is_admin"> | null): boolean {
  return !!user && roleHome(user) !== "/login";
}
