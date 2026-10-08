"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { loginHref } from "@/lib/loginHref";
import { useAuth } from "@/lib/auth";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { ShellChrome } from "./ShellChrome";

/**
 * Authenticated app frame. Redirects to /login when not logged in; per-page
 * RequireRole guards still handle wrong-role redirects.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace(loginHref(pathname));
  }, [loading, user, router, pathname]);

  if (loading || !user) {
    return <SkeletonPage />;
  }

  return <ShellChrome user={user}>{children}</ShellChrome>;
}
