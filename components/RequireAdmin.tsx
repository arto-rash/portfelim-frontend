"use client";

import { usePathname, useRouter } from "next/navigation";
import { loginHref } from "@/lib/loginHref";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { roleHome } from "@/lib/roleHome";
import { SkeletonPage } from "@/components/ui/Skeleton";

/** Gate for the admin console: non-admins are sent to their own home. */
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(loginHref(pathname));
    else if (!user.is_admin) router.replace(roleHome(user));
  }, [loading, user, router, pathname]);

  if (loading || !user || !user.is_admin) {
    return <SkeletonPage />;
  }

  return <>{children}</>;
}
