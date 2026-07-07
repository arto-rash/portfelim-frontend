"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { roleHome } from "@/lib/roleHome";
import { Button } from "@/components/ui/Button";
import HeroStage from "@/components/marketing/HeroStage";

export function Hero() {
  const { user } = useAuth();
  const { t } = useI18n();

  const ticker = [
    t("nav_exams"),
    t("nav_homework"),
    t("ticker_ai_grading"),
    t("nav_classes"),
    t("nav_materials"),
    t("nav_admin_orgs"),
    t("nav_teachers"),
    t("nav_jobs"),
  ];

  const copy = (
    <>
      <p className="hero-rise text-xs font-medium uppercase tracking-[0.28em] text-brand-600">
        {t("brand_tag")}
      </p>
      <h1
        className="hero-rise mt-5 font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-ink sm:text-5xl xl:text-6xl"
        style={{ animationDelay: "80ms" }}
      >
        {t("lp_hero_title")}
      </h1>
      <p
        className="hero-rise mx-auto mt-5 max-w-xl text-base text-ink-secondary lg:mx-0 sm:text-lg"
        style={{ animationDelay: "160ms" }}
      >
        {t("lp_hero_sub")}
      </p>
      <div className="hero-ctas hero-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
        {user ? (
          <Button href={roleHome(user)} size="lg">
            {t("lp_dashboard_cta")}
          </Button>
        ) : (
          <>
            <Button href="/register" size="lg">
              {t("lp_cta_start")}
            </Button>
            <Button href="/teachers" size="lg" variant="secondary">
              {t("lp_cta_browse")}
            </Button>
          </>
        )}
      </div>
    </>
  );

  const finale = (
    <p className="mx-auto max-w-3xl font-display text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
      {t("lp_finale_a")} <em className="not-italic text-premium">{t("lp_finale_em")}</em>
      {t("lp_finale_b")}
    </p>
  );

  return (
    <section className="hero-section relative overflow-clip bg-surface">
      {/* A whisper of indigo from the top. */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_45%_at_50%_0%,_var(--brand-50),_transparent_70%)]" />

      <HeroStage copy={copy} finale={finale} />

      {/* The platform, read out loud. */}
      <div className="border-y border-line py-4">
        <div className="animate-marquee flex w-max items-center gap-10 whitespace-nowrap text-xs font-medium uppercase tracking-[0.24em] text-ink-muted">
          {Array.from({ length: 4 }).flatMap((_, dup) =>
            ticker.map((item, i) => (
              <span key={`${dup}-${i}`} className="flex items-center gap-10">
                {item}
                <span className="h-1 w-1 rounded-full bg-brand-400" aria-hidden />
              </span>
            )),
          )}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  const { user } = useAuth();
  const { t } = useI18n();

  return (
    <section className="mx-auto max-w-5xl px-4 pb-20">
      <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-brand-600 to-brand-800 px-6 py-14 text-center shadow-lift">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">{t("lp_final_title")}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-brand-100">{t("lp_final_sub")}</p>
        <div className="mt-6">
          <Link
            href={user ? roleHome(user) : "/register"}
            className="inline-block rounded-[var(--radius-control)] bg-white px-6 py-3 font-semibold text-brand-700 shadow-card transition-transform hover:scale-[1.03]"
          >
            {user ? t("lp_dashboard_cta") : t("lp_cta_start")}
          </Link>
        </div>
      </div>
    </section>
  );
}
