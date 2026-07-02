import type { User } from "./api";

/** Landing page for a logged-in user, by account role. */
export function roleHome(user: Pick<User, "role" | "is_admin"> | null): string {
  if (!user) return "/";
  if (user.is_admin) return "/admin";
  if (user.role === "hirer") return "/my-jobs";
  if (user.role === "student") return "/student";
  return "/dashboard";
}
