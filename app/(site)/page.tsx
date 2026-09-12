import type { Metadata } from "next";
import { AppRootLanding } from "@/components/site/AppRootLanding";

// A title of its own, so this URL stops sharing the root one with fifty-odd
// logged-in routes. The subdomain is noindex (see app/layout.tsx), so this is
// for the browser tab and for whoever is still holding a stale search result.
export const metadata: Metadata = {
  title: "Müəllim kabineti – Jabish",
  description: "Jabish müəllim kabinetinə daxil olun və ya yeni profil yaradın.",
};

/**
 * The marketing home lives on the separate landing site; this root is just the
 * way in to the product. The body is a client component so it can speak the
 * visitor's language, but it still server-renders — which is the point, and
 * the thing the old `return null` version never did.
 */
export default function AppRoot() {
  return <AppRootLanding />;
}
