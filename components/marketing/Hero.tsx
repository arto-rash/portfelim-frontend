"use client";

import Link from "next/link";
import { CalendarDays, Crown, FileText, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { roleHome } from "@/lib/roleHome";
import { Button } from "@/components/ui/Button";

function FloatingCard({
  className,
  delay,
  children,
}: {
  className: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
      className={`absolute ${className}`}
    >
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 5, delay, repeat: Infinity, ease: "easeInOut" }}
        className="rounded-xl border border-line bg-white/90 p-3 shadow-lift backdrop-blur"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

export function Hero() {
  const { user } = useAuth();
  const { t } = useI18n();

  return (
    <section className="relative overflow-hidden">
      {/* Gradient mesh backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-brand-50 via-surface-muted to-surface-muted" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[40rem] -translate-x-1/2 rounded-full bg-brand-200/40 blur-3xl" />

      <div className="relative mx-auto max-w-4xl px-4 py-20 text-center sm:py-28">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-medium text-brand-700">
            <Sparkles size={13} /> {t("brand_tag")}
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl font-display text-4xl font-extrabold tracking-tight text-ink sm:text-6xl">
            {t("lp_hero_title")}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-ink-secondary sm:text-lg">
            {t("lp_hero_sub")}
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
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
        </motion.div>

        {/* Floating product mini-cards (hidden on small screens) */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
          <FloatingCard className="left-2 top-24" delay={0.3}>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
                A
              </span>
              <div className="text-left">
                <div className="flex items-center gap-1 text-xs font-semibold text-ink">
                  Aysel M.{" "}
                  <span className="rounded-full px-1.5 text-[8px] font-bold text-white [background:var(--premium-gradient)]">
                    <Crown size={8} className="inline" />
                  </span>
                </div>
                <div className="text-[10px] text-ink-muted">{t("lp_float_teacher")}</div>
              </div>
            </div>
          </FloatingCard>
          <FloatingCard className="right-4 top-16" delay={0.5}>
            <div className="flex items-center gap-2 text-left">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-success-bg text-success">
                <FileText size={15} />
              </span>
              <div>
                <div className="text-xs font-semibold text-ink">{t("lp_float_exam")}</div>
                <div className="text-[10px] text-ink-muted">{t("lp_float_exam_sub")}</div>
              </div>
            </div>
          </FloatingCard>
          <FloatingCard className="bottom-16 right-10" delay={0.7}>
            <div className="flex items-center gap-2 text-left">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <CalendarDays size={15} />
              </span>
              <div>
                <div className="text-xs font-semibold text-ink">15:00 — Nigar</div>
                <div className="text-[10px] text-ink-muted">{t("lp_float_lesson")}</div>
              </div>
            </div>
          </FloatingCard>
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
