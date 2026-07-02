"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { LogOut, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import type { User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { navFor } from "@/lib/nav";
import { Avatar } from "@/components/ui/Avatar";
import { LanguageSelector } from "@/components/LanguageSelector";

/** Full-nav sheet for mobile, opened from the tab bar. */
export function MobileDrawer({
  user,
  open,
  onClose,
}: {
  user: User;
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  const { logout } = useAuth();
  const nav = navFor(user);

  // Close on navigation.
  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  async function handleLogout() {
    onClose();
    await logout();
    router.push("/login");
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 bg-ink/45 lg:hidden"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="absolute inset-y-0 right-0 flex w-80 max-w-[85vw] flex-col bg-surface shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line p-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar name={user.name} size="md" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-ink">{user.name}</div>
                  <div className="truncate text-xs text-ink-muted">{user.email}</div>
                </div>
              </div>
              <button
                onClick={onClose}
                aria-label={t("cancel")}
                className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle"
              >
                <X size={18} />
              </button>
            </div>

            <nav className="flex-1 space-y-4 overflow-y-auto p-3">
              {nav.sections.map((section, i) => (
                <div key={i}>
                  {section.labelKey && (
                    <div className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                      {t(section.labelKey)}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-medium ${
                            active ? "bg-brand-50 text-brand-700" : "text-ink-secondary"
                          }`}
                        >
                          <Icon size={17} className={active ? "text-brand-600" : "text-ink-muted"} />
                          {t(item.labelKey)}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="space-y-0.5 border-t border-line pt-3">
                {nav.bottom.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-medium text-ink-secondary"
                    >
                      <Icon size={17} className="text-ink-muted" />
                      {t(item.labelKey)}
                    </Link>
                  );
                })}
              </div>
            </nav>

            <div className="flex items-center justify-between gap-2 border-t border-line p-4">
              <LanguageSelector dropUp />
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-danger hover:bg-danger-bg"
              >
                <LogOut size={15} /> {t("log_out")}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
