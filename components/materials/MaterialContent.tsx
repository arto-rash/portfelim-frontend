"use client";

import "katex/dist/katex.min.css";
import katex from "@/lib/katex";
import { useEffect, useRef } from "react";

/**
 * Renders backend-produced material HTML (markdown -> HTML with
 * <span class="math-tex" data-latex="..."> placeholders) and typesets the
 * math with KaTeX after mount. The HTML comes from our own commonmark
 * pipeline with raw HTML stripped, so it is safe to inject.
 */
export function MaterialContent({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);

  // The HTML is written here, not with dangerouslySetInnerHTML: React re-applied that after a
  // parent re-render and wiped the typeset formulas, leaving raw \frac{…} on the page.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.innerHTML = html;
    root.querySelectorAll<HTMLElement>("span.math-tex[data-latex]").forEach((el) => {
      const latex = el.dataset.latex ?? "";
      try {
        el.innerHTML = katex.renderToString(latex, { throwOnError: false });
      } catch {
        /* leave the raw LaTeX visible */
      }
    });
  }, [html]);

  return (
    <div
      ref={ref}
      className="material-content max-w-none text-[15px] leading-relaxed text-ink [&_blockquote]:border-l-2 [&_blockquote]:border-line-strong [&_blockquote]:pl-3 [&_blockquote]:text-ink-secondary [&_code]:rounded [&_code]:bg-surface-subtle [&_code]:px-1 [&_h1]:font-display [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mt-6 [&_h1]:mb-2 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-5 [&_h2]:mb-2 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:mt-4 [&_h3]:mb-1.5 [&_hr]:my-4 [&_hr]:border-line [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_table]:my-3 [&_table]:border-collapse [&_td]:border [&_td]:border-line [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-line [&_th]:bg-surface-muted [&_th]:px-2 [&_th]:py-1 [&_ul]:list-disc [&_ul]:pl-6"
    />
  );
}
