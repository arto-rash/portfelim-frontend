"use client";

import { useI18n } from "@/lib/i18n";

export default function QuizLanding() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-xl font-bold text-slate-900">{t("join_quiz")}</h1>
      <p className="mt-2 text-sm text-slate-500">
        Open the quiz link your teacher gave you (it looks like <code>/quiz/123</code>) and enter the password.
      </p>
    </div>
  );
}
