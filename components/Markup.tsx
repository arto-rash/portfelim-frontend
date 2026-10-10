"use client";

import "katex/dist/katex.min.css";
import { markupToHtml } from "@/lib/examMarkup";
import { useCodeLanguage } from "./CodeLanguage";

/** Read-only renderer for exam markup (^{} _{} $..$). Safe: markupToHtml escapes input. */
export function Markup({ source, className }: { source: string; className?: string }) {
  const codeLang = useCodeLanguage();
  return <span className={className} dangerouslySetInnerHTML={{ __html: markupToHtml(source, codeLang) }} />;
}
