"use client";

import { useAuth } from "@/lib/auth";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { ShellChrome } from "./ShellChrome";

/**
 * For public *platform* pages (teacher directory, job board) that both guests
 * and logged-in users visit: render the app shell when signed in so members
 * never fall out of their workspace, and the marketing chrome when signed out.
 */
export function AdaptiveFrame({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <SkeletonPage />;
  }

  if (user) {
    return <ShellChrome user={user}>{children}</ShellChrome>;
  }

  return (
    <>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}
