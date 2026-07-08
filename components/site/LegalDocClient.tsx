"use client";

import { useI18n } from "@/lib/i18n";
import { LEGAL_DATES } from "@/lib/legal";
import { LegalDocView, privacyDoc, termsDoc } from "@/lib/legalContent";

/** Renders a legal document in the user's currently selected language. */
export function LegalDocClient({ which }: { which: "privacy" | "terms" }) {
  const { lang } = useI18n();
  const doc = which === "privacy" ? privacyDoc : termsDoc;
  return <LegalDocView doc={doc} lang={lang} date={LEGAL_DATES.lastUpdated} />;
}
