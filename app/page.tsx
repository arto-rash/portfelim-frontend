"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-20 text-center">
      <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
        Turn your teaching material into editable exams
      </h1>
      <p className="mx-auto mt-5 max-w-xl text-lg text-slate-600">
        Upload photos of your pages, a syllabus, or a PDF. Choose how many multiple-choice and open
        questions you want, pick the language, and get a fully editable exam with an answer key — ready
        to download as PDF.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link
          href="/register"
          className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
        >
          Get started free
        </Link>
        <Link
          href="/login"
          className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50"
        >
          Log in
        </Link>
      </div>
      <p className="mt-4 text-sm text-slate-500">New teachers get 20 free credits.</p>
    </div>
  );
}
