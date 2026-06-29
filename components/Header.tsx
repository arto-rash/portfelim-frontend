"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { LANGS, useI18n } from "@/lib/i18n";

export function Header() {
  const { user, logout, loading } = useAuth();
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the mobile menu whenever the route changes.
  useEffect(() => setOpen(false), [pathname]);

  async function handleLogout() {
    setOpen(false);
    await logout();
    router.push("/login");
  }

  const links = user
    ? [
        { href: "/dashboard", label: t("nav_dashboard") },
        { href: "/resources", label: t("nav_resources") },
        { href: "/quizzes", label: t("nav_quizzes") },
        ...(user.is_admin ? [{ href: "/admin", label: t("nav_admin") }] : []),
        { href: "/profile", label: t("nav_profile") },
      ]
    : [];

  const langSwitch = (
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
  );

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href={user ? "/dashboard" : "/"} className="flex shrink-0 items-center gap-2 font-bold text-slate-900">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white">P</span>
          Portfelim
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-4 text-sm md:flex">
          {loading ? null : user ? (
            <>
              <span className="rounded-full bg-amber-100 px-3 py-1 font-medium text-amber-800">
                {user.credits} {t("credits")}
              </span>
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="text-slate-600 hover:text-slate-900">
                  {l.label}
                </Link>
              ))}
              <Link
                href="/new"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700"
              >
                {t("nav_new_exam")}
              </Link>
              <button onClick={handleLogout} className="text-slate-500 hover:text-slate-900">
                {t("log_out")}
              </button>
              {langSwitch}
            </>
          ) : (
            <>
              <Link href="/login" className="text-slate-600 hover:text-slate-900">
                {t("log_in")}
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700"
              >
                {t("sign_up")}
              </Link>
              {langSwitch}
            </>
          )}
        </nav>

        {/* Mobile controls */}
        <div className="flex items-center gap-2 md:hidden">
          {langSwitch}
          {!loading &&
            (user ? (
              <button
                onClick={() => setOpen((v) => !v)}
                aria-label={t("menu")}
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-700"
              >
                {open ? <X size={18} /> : <Menu size={18} />}
              </button>
            ) : (
              <Link
                href="/register"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white"
              >
                {t("sign_up")}
              </Link>
            ))}
        </div>
      </div>

      {/* Mobile dropdown panel */}
      {open && user && (
        <nav className="border-t border-slate-100 bg-white px-4 py-3 md:hidden">
          <div className="mb-2 inline-flex rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-800">
            {user.credits} {t("credits")}
          </div>
          <div className="flex flex-col gap-1">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                {l.label}
              </Link>
            ))}
            <Link
              href="/new"
              className="mt-1 rounded-lg bg-indigo-600 px-2 py-2 text-center text-sm font-medium text-white"
            >
              {t("nav_new_exam")}
            </Link>
            <button
              onClick={handleLogout}
              className="rounded-lg px-2 py-2 text-left text-sm text-slate-500 hover:bg-slate-50"
            >
              {t("log_out")}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
