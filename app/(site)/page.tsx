"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { roleHome, roleSupported } from "@/lib/roleHome";

/**
 * The marketing home now lives in the separate landing site. This app root
 * just forwards visitors into the product: their dashboard if signed in,
 * otherwise the login page. Sessions whose account type is dormant (student /
 * qurum) have no home here — end them cleanly rather than bouncing to a 404.
 */
export default function AppRoot() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!roleSupported(user)) {
      void logout().finally(() => router.replace("/login"));
      return;
    }
    router.replace(roleHome(user));
  }, [user, loading, logout, router]);

  return null;
}
