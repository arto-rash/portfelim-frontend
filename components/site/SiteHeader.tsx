"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { directoryUrl } from "@/lib/links";
import { useI18n } from "@/lib/i18n";
import { roleHome } from "@/lib/roleHome";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Button } from "@/components/ui/Button";

/** Public marketing/platform header. Logged-in users get one "Open app" CTA. */
export function SiteHeader() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const links = [
    ...(FEATURES.profiles ? [{ href: directoryUrl(), label: t("nav_teachers") }] : []),
    ...(FEATURES.jobs ? [{ href: "/jobs", label: t("nav_jobs") }] : []),
    { href: "/blog", label: t("footer_blog") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-display font-bold text-ink">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">P</span>
          Portfelim
        </Link>

        {/* Desktop */}
        <nav className="hidden items-center gap-5 text-sm md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`transition-colors ${
                pathname.startsWith(link.href)
                  ? "font-medium text-ink"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {link.label}
            </Link>
          ))}
          <span className="h-4 w-px bg-line" />
          <LanguageSelector />
          {loading ? null : user ? (
            <Button href={roleHome(user)} size="sm" iconLeft={undefined}>
              {t("open_app")} <ChevronRight size={14} />
            </Button>
          ) : (
            <>
              <Link href="/login" className="text-ink-secondary transition-colors hover:text-ink">
                {t("log_in")}
              </Link>
              <Button href="/register" size="sm">
                {t("get_started")}
              </Button>
            </>
          )}
        </nav>

        {/* Mobile */}
        <div className="flex items-center gap-2 md:hidden">
          <LanguageSelector />
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={t("nav_menu")}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ink-secondary"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-line bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-lg px-2 py-2 text-sm text-ink-secondary hover:bg-surface-subtle"
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <Button href={roleHome(user)} className="mt-1">
                {t("open_app")}
              </Button>
            ) : (
              <>
                <Link href="/login" className="rounded-lg px-2 py-2 text-sm text-ink-secondary hover:bg-surface-subtle">
                  {t("log_in")}
                </Link>
                <Button href="/register" className="mt-1">
                  {t("get_started")}
                </Button>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
