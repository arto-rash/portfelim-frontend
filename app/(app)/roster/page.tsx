"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Legacy URL — the roster now lives inside Classes as the Students tab. */
export default function LegacyRosterPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/classes?tab=students");
  }, [router]);
  return null;
}
