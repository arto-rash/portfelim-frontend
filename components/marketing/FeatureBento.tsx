"use client";

import {
  CalendarDays,
  CheckCircle2,
  FileText,
  Languages,
  Sparkles,
  UserRound,
} from "lucide-react";
import { motion } from "framer-motion";
import { useI18n, type MessageKey } from "@/lib/i18n";

const TILES: {
  icon: typeof Sparkles;
  titleKey: MessageKey;
  textKey: MessageKey;
  large?: boolean;
}[] = [
  { icon: Sparkles, titleKey: "feature_ai_title", textKey: "feature_ai_text", large: true },
  { icon: UserRound, titleKey: "lp_bento_profile_title", textKey: "lp_bento_profile_text" },
  { icon: FileText, titleKey: "lp_bento_jobs_title", textKey: "lp_bento_jobs_text" },
  { icon: CalendarDays, titleKey: "lp_bento_calendar_title", textKey: "lp_bento_calendar_text" },
  { icon: CheckCircle2, titleKey: "feature_quiz_title", textKey: "feature_quiz_text" },
  { icon: Languages, titleKey: "feature_lang_title", textKey: "feature_lang_text" },
];

export function FeatureBento() {
  const { t } = useI18n();

  return (
    <section className="border-y border-line bg-surface py-16">
      <div className="mx-auto max-w-5xl px-4">
        <h2 className="text-center font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {t("lp_features_title")}
        </h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TILES.map((tile, i) => {
            const Icon = tile.icon;
            return (
              <motion.div
                key={tile.titleKey}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.35, delay: (i % 3) * 0.08 }}
                className={`rounded-[var(--radius-card)] border border-line bg-surface-muted p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-lift ${
                  tile.large ? "sm:col-span-2 lg:row-span-1" : ""
                }`}
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-100 text-brand-700">
                  <Icon size={18} />
                </span>
                <h3 className="mt-3 font-display text-base font-bold text-ink">{t(tile.titleKey)}</h3>
                <p className="mt-1.5 text-sm text-ink-secondary">{t(tile.textKey)}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
