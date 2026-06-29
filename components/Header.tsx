"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { LANGS, useI18n } from "@/lib/i18n";

export function Header() {
  const { user, logout, loading } = useAuth();
  const { t, lang, setLang } = useI18n();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        <Link
          href={user ? "/dashboard" : "/"}
          className="flex shrink-0 items-center gap-2 font-bold text-slate-900"
        >
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white">F</span>
          FaridaAI
        </Link>

        {/* Middle nav: allowed to flex/scroll; never wraps, so header height is stable across languages. */}
        <nav className="flex min-w-0 flex-1 items-center justify-end gap-4 overflow-x-auto whitespace-nowrap text-sm">
          {loading ? null : user ? (
            <>
              <span className="hidden shrink-0 rounded-full bg-amber-100 px-3 py-1 font-medium text-amber-800 sm:inline">
                {user.credits} {t("credits")}
              </span>
              <Link href="/dashboard" className="shrink-0 text-slate-600 hover:text-slate-900">
                {t("nav_dashboard")}
              </Link>
              <Link href="/resources" className="shrink-0 text-slate-600 hover:text-slate-900">
                {t("nav_resources")}
              </Link>
              <Link href="/quizzes" className="shrink-0 text-slate-600 hover:text-slate-900">
                {t("nav_quizzes")}
              </Link>
              {user.is_admin && (
                <Link href="/admin" className="shrink-0 text-slate-600 hover:text-slate-900">
                  {t("nav_admin")}
                </Link>
              )}
              <Link
                href="/new"
                className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700"
              >
                {t("nav_new_exam")}
              </Link>
              <button onClick={handleLogout} className="shrink-0 text-slate-500 hover:text-slate-900">
                {t("log_out")}
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="shrink-0 text-slate-600 hover:text-slate-900">
                {t("log_in")}
              </Link>
              <Link
                href="/register"
                className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700"
              >
                {t("sign_up")}
              </Link>
            </>
          )}
        </nav>

        {/* Anchored to the far right so it never moves when nav text length changes. */}
        <div className="flex shrink-0 overflow-hidden rounded-md border border-slate-200 text-xs">
          {LANGS.map((l) => (
            <button
              key={l.code}
              onClick={() => setLang(l.code)}
              className={`px-2 py-1 font-medium ${
                lang === l.code ? "bg-slate-800 text-white" : "bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
