"use client";

import { Briefcase, ChevronRight, GraduationCap, School } from "lucide-react";
import { motion } from "framer-motion";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";

const SECTIONS: {
  icon: typeof School;
  titleKey: MessageKey;
  textKey: MessageKey;
  ctaKey: MessageKey;
  href: string;
  points: MessageKey[];
}[] = [
  {
    icon: School,
    titleKey: "lp_role_teachers_title",
    textKey: "lp_role_teachers_text",
    ctaKey: "lp_role_teachers_cta",
    href: "/register",
    points: ["lp_role_teachers_p1", "lp_role_teachers_p2", "lp_role_teachers_p3"],
  },
  {
    icon: Briefcase,
    titleKey: "lp_role_hirers_title",
    textKey: "lp_role_hirers_text",
    ctaKey: "lp_role_hirers_cta",
    href: "/teachers",
    points: ["lp_role_hirers_p1", "lp_role_hirers_p2", "lp_role_hirers_p3"],
  },
  {
    icon: GraduationCap,
    titleKey: "lp_role_students_title",
    textKey: "lp_role_students_text",
    ctaKey: "lp_role_students_cta",
    href: "/register",
    points: ["lp_role_students_p1", "lp_role_students_p2", "lp_role_students_p3"],
  },
];

export function RoleSections() {
  const { t } = useI18n();

  return (
    <section className="mx-auto max-w-5xl space-y-10 px-4 py-16">
      {SECTIONS.map((section, i) => {
        const Icon = section.icon;
        return (
          <motion.div
            key={section.titleKey}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.4 }}
            className={`flex flex-col items-center gap-8 lg:flex-row ${i % 2 === 1 ? "lg:flex-row-reverse" : ""}`}
          >
            <div className="flex-1">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-100 text-brand-700">
                <Icon size={20} />
              </span>
              <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink">
                {t(section.titleKey)}
              </h2>
              <p className="mt-2 text-ink-secondary">{t(section.textKey)}</p>
              <Button href={section.href} variant="secondary" className="mt-5">
                {t(section.ctaKey)} <ChevronRight size={14} />
              </Button>
            </div>
            <ul className="flex-1 space-y-3">
              {section.points.map((point) => (
                <li
                  key={point}
                  className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-ink-secondary shadow-card"
                >
                  {t(point)}
                </li>
              ))}
            </ul>
          </motion.div>
        );
      })}
    </section>
  );
}
