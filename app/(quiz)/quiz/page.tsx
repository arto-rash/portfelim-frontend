"use client";

import { useI18n } from "@/lib/i18n";

export default function QuizLanding() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-xl font-bold text-slate-900">{t("join_quiz")}</h1>
      {/* Students reach this page by mistyping a quiz link, and they are the
          one audience here who may not read English. The example path the copy
          used to spell out was noise — nobody types a quiz URL by hand. */}
      <p className="mt-2 text-sm text-slate-500">{t("join_quiz_help")}</p>
    </div>
  );
}
