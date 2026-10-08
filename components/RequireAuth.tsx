"use client";

import { usePathname, useRouter } from "next/navigation";
import { loginHref } from "@/lib/loginHref";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { SkeletonPage } from "@/components/ui/Skeleton";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Back to this page after signing in (the login page checks it is ours).
  useEffect(() => {
    if (!loading && !user) router.replace(loginHref(pathname));
  }, [loading, user, router, pathname]);

  if (loading || !user) {
    return <SkeletonPage />;
  }

  return <>{children}</>;
}
