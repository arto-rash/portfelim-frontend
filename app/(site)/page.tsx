"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { roleHome } from "@/lib/roleHome";

/**
 * The marketing home now lives in the separate landing site. This app root
 * just forwards visitors into the product: their dashboard if signed in,
 * otherwise the login page.
 */
export default function AppRoot() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? roleHome(user) : "/login");
  }, [user, loading, router]);

  return null;
}
