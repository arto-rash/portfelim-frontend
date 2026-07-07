"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Legacy URL — shared quizzes now live in the Exams "Shared" tab. */
export default function LegacyQuizzesPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/exams?tab=shared");
  }, [router]);
  return null;
}
