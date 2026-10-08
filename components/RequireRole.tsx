"use client";

import { usePathname, useRouter } from "next/navigation";
import { loginHref } from "@/lib/loginHref";
import { useEffect } from "react";
import type { Role } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { roleHome } from "@/lib/roleHome";
import { SkeletonPage } from "@/components/ui/Skeleton";

/**
 * Like RequireAuth, but also checks the account role: guests go to /login,
 * wrong-role users go to their own home page.
 */
export function RequireRole({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = !!user && roles.includes(user.role);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(loginHref(pathname));
    else if (!allowed) router.replace(roleHome(user));
  }, [loading, user, allowed, router, pathname]);

  if (loading || !allowed) {
    return <SkeletonPage />;
  }

  return <>{children}</>;
}
