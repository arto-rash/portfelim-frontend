"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { codeLanguages, type CodeQuestion } from "@/lib/codeLanguage";

/**
 * The language a question's `inline code` is coloured in (lib/codeLanguage),
 * set around each question; Content, Markup and the editor (RichField) read it.
 * Nothing around: inline code stays plain.
 */
const CodeLanguageContext = createContext<string | null>(null);

export function CodeLanguage({ lang, children }: { lang: string | null | undefined; children: ReactNode }) {
  return <CodeLanguageContext.Provider value={lang ?? null}>{children}</CodeLanguageContext.Provider>;
}

export function useCodeLanguage(): string | null {
  return useContext(CodeLanguageContext);
}

/** Each question's language, worked out once per list of questions. */
export function useCodeLanguages(questions: CodeQuestion[] | null | undefined): (string | null)[] {
  return useMemo(() => codeLanguages(questions ?? []), [questions]);
}
