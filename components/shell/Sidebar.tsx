"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { User } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { navFor, type NavItem } from "@/lib/nav";
import { Logo } from "@/components/brand/Logo";

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard" || href === "/student" || href === "/qurum") {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(href + "/");
}

function SidebarLink({
  item,
  pathname,
  collapsed,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
}) {
  const { t } = useI18n();
  const active = isActive(pathname, item.href);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      title={collapsed ? t(item.labelKey) : undefined}
      className={`relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
        active
          ? "bg-brand-50 text-brand-700"
          : "text-ink-secondary hover:bg-surface-subtle hover:text-ink"
      } ${collapsed ? "justify-center" : ""}`}
    >
      {active && !collapsed && (
        <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-brand-600" aria-hidden />
      )}
      <Icon size={17} className={active ? "text-brand-600" : "text-ink-muted"} />
      {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
    </Link>
  );
}

/** Desktop sidebar (≥lg). Collapse state persists in localStorage. */
export function Sidebar({
  user,
  collapsed,
  onToggle,
}: {
  user: User;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const pathname = usePathname();
  const { t } = useI18n();
  const nav = navFor(user);
  const Cta = nav.cta?.icon;

  return (
    <aside
      className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex ${
        collapsed ? "w-16" : "w-60"
      }`}
    >
      {/* Logo */}
      <Link
        href="/dashboard"
        className={`flex h-14 items-center border-b border-line px-3.5 ${
          collapsed ? "justify-center" : ""
        }`}
      >
        <Logo markOnly={collapsed} />
      </Link>

      {/* CTA */}
      {nav.cta && Cta && (
        <div className={`px-2.5 pt-3 ${collapsed ? "px-2" : ""}`}>
          <Link
            href={nav.cta.href}
            title={collapsed ? t(nav.cta.labelKey) : undefined}
            className={`flex items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-brand-600 py-2 text-sm font-semibold text-white shadow-card transition-all hover:bg-brand-700 active:scale-[0.98] ${
              collapsed ? "px-0" : "px-3"
            }`}
          >
            <Cta size={16} />
            {!collapsed && t(nav.cta.labelKey)}
          </Link>
        </div>
      )}

      {/* Sections */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4">
        {nav.sections.map((section, i) => (
          <div key={i}>
            {section.labelKey && !collapsed && (
              <div className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                {t(section.labelKey)}
              </div>
            )}
            {section.labelKey && collapsed && <div className="mx-2 mb-1 border-t border-line" />}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <SidebarLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div className="space-y-0.5 border-t border-line px-2.5 py-3">
        {nav.bottom.map((item) => (
          <SidebarLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} />
        ))}
        <button
          onClick={onToggle}
          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink ${
            collapsed ? "justify-center" : ""
          }`}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          {!collapsed && t("nav_collapse")}
        </button>
      </div>
    </aside>
  );
}
