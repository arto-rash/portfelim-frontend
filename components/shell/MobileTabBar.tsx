"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import type { User } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { navFor } from "@/lib/nav";

/** Fixed bottom tab bar (below lg). CTA sits in the middle; last tab opens the drawer. */
export function MobileTabBar({ user, onOpenMenu }: { user: User; onOpenMenu: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const nav = navFor(user);

  const tabs = nav.mobileTabs;
  const mid = Math.ceil(tabs.length / 2);
  const Cta = nav.cta?.icon;

  const tab = (item: (typeof tabs)[number]) => {
    const active = pathname === item.href;
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
          active ? "text-brand-600" : "text-ink-muted"
        }`}
      >
        <Icon size={19} />
        {t(item.labelKey)}
      </Link>
    );
  };

  return (
    // Height is declared rather than content-derived so the exam builder
    // can park its action bar exactly on top. Border-box, so the
    // safe-area padding sits inside the declared height.
    <nav className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] items-stretch border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {tabs.slice(0, mid).map(tab)}

      {nav.cta && Cta && (
        <div className="flex flex-1 items-center justify-center">
          <Link
            href={nav.cta.href}
            aria-label={t(nav.cta.labelKey)}
            className="grid h-11 w-11 -translate-y-3 place-items-center rounded-full bg-brand-600 text-white shadow-lift transition-transform active:scale-95"
          >
            <Cta size={20} />
          </Link>
        </div>
      )}

      {tabs.slice(mid).map(tab)}

      <button
        onClick={onOpenMenu}
        className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium text-ink-muted"
      >
        <Menu size={19} />
        {t("nav_menu")}
      </button>
    </nav>
  );
}
