"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

/** Legacy URL — job management moved into the qurum space. */
export default function LegacyMyJobPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  useEffect(() => {
    router.replace(`/qurum/jobs/${params.id}`);
  }, [router, params.id]);
  return null;
}
