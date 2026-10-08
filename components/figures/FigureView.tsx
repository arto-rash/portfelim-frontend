"use client";

import { useMemo } from "react";
import { renderFigure } from "@/lib/figures/render";
import type { Figure } from "@/lib/figures/types";

/**
 * A question's figure on screen: the same SVG the PDF prints (lib/figures),
 * drawn inline — crisp at any size, no request. Scales down on a phone and
 * never past its own width on a wide screen. Nothing for a figure this
 * build cannot draw.
 *
 * The SVG is our renderer's output, with every text escaped there, so it is
 * safe to inject.
 */
export function FigureView({ figure, className = "" }: { figure: Figure | null | undefined; className?: string }) {
  const rendered = useMemo(() => (figure ? renderFigure(figure) : null), [figure]);
  if (!rendered) return null;

  return (
    <div
      data-figure={figure?.kind}
      className={`max-w-[480px] overflow-hidden rounded-lg border border-line [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: rendered.svg }}
    />
  );
}
