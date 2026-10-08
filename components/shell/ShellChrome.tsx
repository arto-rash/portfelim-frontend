"use client";

import { AccountRestoredBanner } from "@/components/AccountRestoredBanner";
import { useEffect, useState } from "react";
import type { User } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { FreeAiBanner } from "@/components/FreeAiBanner";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";
import { VerifyEmailBanner } from "@/components/VerifyEmailBanner";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { MobileTabBar } from "./MobileTabBar";
import { MobileDrawer } from "./MobileDrawer";

/**
 * The visual app frame (sidebar + top bar + mobile nav) for a known user.
 * Guarding/redirects live in the callers (AppShell / AdaptiveFrame).
 */
export function ShellChrome({ user, children }: { user: User; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem("pf_sidebar") === "collapsed");
  }, []);

  function toggleSidebar() {
    setCollapsed((prev) => {
      localStorage.setItem("pf_sidebar", prev ? "open" : "collapsed");
      return !prev;
    });
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar user={user} collapsed={collapsed} onToggle={toggleSidebar} />

      <div className="flex min-w-0 flex-1 flex-col">
        <ImpersonationBanner user={user} />
        <TopBar user={user} />
        {/* Above the page rather than inside it, so it reads as a message from
            the platform on every page a teacher opens — not as one page's
            content that happens to mention pricing. */}
        {/* Asks for an action, so it outranks the announcement below. */}
        <AccountRestoredBanner />
        <VerifyEmailBanner />
        {!FEATURES.credits && user.role === "teacher" && <FreeAiBanner />}
        <main className="flex-1 pb-20 lg:pb-0">{children}</main>
      </div>

      <WhatsAppButton />
      <MobileTabBar user={user} onOpenMenu={() => setDrawerOpen(true)} />
      <MobileDrawer user={user} open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
