"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Logo } from "@/components/brand/Logo";
import { roleHome, roleSupported } from "@/lib/roleHome";

/**
 * The app's front door.
 *
 * This used to be the whole page, as "use client" returning null: a 200 with
 * an empty body that forwarded everyone in a useEffect. That was invisible to
 * a signed-out visitor for a beat, and completely invisible to a crawler —
 * which is why the indexed title for this URL stayed months out of date, with
 * nothing on the page for Google to re-read.
 *
 * Now it renders its two doors as real markup on the first response, and only
 * a signed-in visitor is forwarded. The forward still happens on hydration
 * rather than on the server because the token lives in localStorage (see
 * lib/api getToken), so the server cannot know who is asking.
 */
export function AppRootLanding() {
  const { user, loading, logout } = useAuth();
  const { t } = useI18n();
  const router = useRouter();

  useEffect(() => {
    if (loading || !user) return;
    // Dormant account types (student / qurum) have no home here. End the
    // session cleanly rather than bouncing them into a 404.
    if (!roleSupported(user)) {
      void logout().finally(() => router.replace("/login"));
      return;
    }
    router.replace(roleHome(user));
  }, [user, loading, logout, router]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <Logo className="text-xl" />
      <h1 className="mt-6 font-display text-2xl font-bold text-ink">{t("app_root_title")}</h1>
      <p className="mt-2 text-sm text-ink-secondary">{t("app_root_sub")}</p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/login"
          className="inline-flex items-center justify-center rounded-[var(--radius-control)] bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-card transition-all duration-150 hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 active:scale-[0.98]"
        >
          {t("log_in")}
        </Link>
        <Link
          href="/register"
          className="inline-flex items-center justify-center rounded-[var(--radius-control)] border border-line-strong px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          {t("sign_up")}
        </Link>
      </div>

      {/* The other half of the product. A teacher who lands here by mistake
          while looking for a tutor should not have to guess the address. */}
      <a
        href="https://jabish.az"
        className="mt-10 text-sm text-ink-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
      >
        {t("app_root_find")}
      </a>
    </div>
  );
}
