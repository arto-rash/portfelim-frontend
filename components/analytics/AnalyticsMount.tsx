"use client";

import { Suspense } from "react";
import { getToken } from "@/lib/api";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

/**
 * The root layout is a server component and cannot hand a function to a
 * client component, so the token reader is wired up here. Suspense is what
 * useSearchParams needs to keep the rest of the tree prerenderable.
 */
export function AnalyticsMount() {
  return (
    <Suspense fallback={null}>
      <PageViewTracker auth={getToken} />
    </Suspense>
  );
}
