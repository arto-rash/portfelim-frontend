"use client";

import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, Globe, LogOut, Settings, UserRound, Sparkles } from "lucide-react";
import type { User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LANGS, useI18n } from "@/lib/i18n";
import { titleKeyFor } from "@/lib/nav";
import { Avatar } from "@/components/ui/Avatar";
import { LogoMark } from "@/components/brand/Logo";
import { Dropdown, type DropdownItem } from "@/components/ui/Dropdown";
import { BuyCreditsButton } from "@/components/BuyCreditsButton";
import { FEATURES } from "@/lib/features";

/** Slim top bar of the app shell: page title, credits (teacher), avatar menu. */
export function TopBar({ user }: { user: User }) {
  const { t, lang, setLang } = useI18n();
  const { logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const titleKey = titleKeyFor(user, pathname);

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  const menuItems: DropdownItem[] = [
    ...(user.role === "teacher"
      ? [
          {
            label: t("nav_my_profile"),
            icon: <UserRound size={15} />,
            onSelect: () => router.push("/profile/public"),
          },
        ]
      : []),
    {
      label: t("nav_settings"),
      icon: <Settings size={15} />,
      onSelect: () => router.push("/profile"),
    },
    "separator",
    ...LANGS.map((l) => ({
      label: l.label,
      icon: lang === l.code ? <Check size={15} /> : <Globe size={15} className="opacity-40" />,
      onSelect: () => setLang(l.code),
      active: lang === l.code,
    })),
    "separator",
    {
      label: t("log_out"),
      icon: <LogOut size={15} />,
      onSelect: handleLogout,
      danger: true,
    },
  ];

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/85 px-4 backdrop-blur lg:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        {/* Below lg the sidebar is hidden, so this is the only place the mark
            appears in the app chrome. Above lg the sidebar already has it. */}
        <LogoMark build="tile" className="h-7 w-7 shrink-0 lg:hidden" title="Jabish" />
        {/* A page with a name of its own shows it. One without (a test, a lesson) shows the brand
            only where the sidebar does not already show it beside the logo. */}
        {titleKey ? (
          <h1 className="truncate font-display text-base font-bold text-ink">{t(titleKey)}</h1>
        ) : (
          <span className="truncate font-display text-base font-bold text-ink lg:hidden">Jabish</span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        {FEATURES.credits && user.role === "teacher" && (
          <div className="flex items-center gap-1.5">
            <span className="flex items-center gap-1 rounded-full bg-warning-bg px-3 py-1 text-sm font-semibold text-warning">
              <Sparkles size={13} />
              {user.credits}
            </span>
            <BuyCreditsButton compact />
          </div>
        )}

        <Dropdown
          align="right"
          header={
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-ink">{user.name}</div>
              <div className="truncate text-xs text-ink-muted">{user.email}</div>
            </div>
          }
          items={menuItems}
          trigger={
            <button className="flex items-center gap-1 rounded-full p-0.5 transition-colors hover:bg-surface-subtle">
              <Avatar name={user.name} size="sm" />
              <ChevronDown size={14} className="text-ink-muted" />
            </button>
          }
        />
      </div>
    </header>
  );
}
