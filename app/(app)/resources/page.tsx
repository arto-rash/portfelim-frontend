"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Legacy URL — resources now live inside Materials as a tab. */
export default function LegacyResourcesPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/materials?tab=resources");
  }, [router]);
  return null;
}
