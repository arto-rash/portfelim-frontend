"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Legacy URL — job management moved into the qurum space. */
export default function LegacyMyJobsPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/qurum/jobs");
  }, [router]);
  return null;
}
