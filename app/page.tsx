"use client";

import Link from "next/link";
import { Sparkles, PencilRuler, Layers, CheckCircle2, FileDown, Languages } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function Home() {
  const { user } = useAuth();
  const { t } = useI18n();

  const features = [
    { icon: Sparkles, title: t("feature_ai_title"), text: t("feature_ai_text") },
    { icon: PencilRuler, title: t("feature_edit_title"), text: t("feature_edit_text") },
    { icon: Layers, title: t("feature_variants_title"), text: t("feature_variants_text") },
    { icon: CheckCircle2, title: t("feature_quiz_title"), text: t("feature_quiz_text") },
    { icon: FileDown, title: t("feature_export_title"), text: t("feature_export_text") },
    { icon: Languages, title: t("feature_lang_title"), text: t("feature_lang_text") },
  ];

  const steps = [
    { n: 1, title: t("lp_step1_title"), text: t("lp_step1_text") },
    { n: 2, title: t("lp_step2_title"), text: t("lp_step2_text") },
    { n: 3, title: t("lp_step3_title"), text: t("lp_step3_text") },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50 to-white">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:py-24">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700">
            <Sparkles size={13} /> Portfelim
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            {t("lp_hero_title")}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-slate-600 sm:text-lg">{t("lp_hero_sub")}</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {user ? (
              <Link
                href="/dashboard"
                className="w-full rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700 sm:w-auto"
              >
                {t("lp_dashboard_cta")}
              </Link>
            ) : (
              <>
                <Link
                  href="/register"
                  className="w-full rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700 sm:w-auto"
                >
                  {t("lp_cta_start")}
                </Link>
                <Link
                  href="/login"
                  className="w-full rounded-lg border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto"
                >
                  {t("log_in")}
                </Link>
              </>
            )}
          </div>
          {!user && <p className="mt-4 text-sm text-slate-500">{t("lp_bonus")}</p>}
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
        <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">{t("lp_features_title")}</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                <f.icon size={20} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-900">{f.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-slate-50">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
          <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">{t("lp_how_title")}</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {steps.map((s) => (
              <div key={s.n} className="text-center sm:text-left">
                <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-indigo-600 font-bold text-white sm:mx-0">
                  {s.n}
                </div>
                <h3 className="mt-4 font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-3xl px-4 py-16 text-center sm:py-20">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">{t("lp_final_title")}</h2>
        <div className="mt-6">
          <Link
            href={user ? "/dashboard" : "/register"}
            className="inline-block rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
          >
            {user ? t("lp_dashboard_cta") : t("lp_cta_start")}
          </Link>
        </div>
      </section>
    </div>
  );
}
