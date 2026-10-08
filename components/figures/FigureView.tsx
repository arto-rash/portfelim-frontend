"use client";

import { useMemo } from "react";
import { figurePictureUrl } from "@/lib/api";
import { ExploreFigure } from "./ExploreFigure";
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
export function FigureView({ figure, className = "", interactive = false }: { figure: Figure | null | undefined; className?: string; interactive?: boolean }) {
  const rendered = useMemo(() => (figure && figure.kind !== "image" ? renderFigure(figure) : null), [figure]);
  // A caller's own width wins over the default (two max-widths would race in the CSS).
  const width = className.includes("max-w-") ? "" : "max-w-[480px]";

  // A picture: our copy, at most as wide as a graph, with the credit its license asks for.
  if (figure?.kind === "image") {
    const credit = [figure.credit?.author, figure.credit?.license].filter(Boolean).join(" · ");
    return (
      <figure data-figure="image" className={`${width} ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- our own API serves it; next/image would proxy it again */}
        <img
          src={figurePictureUrl(figure.file)}
          alt={figure.alt ?? ""}
          width={figure.width}
          height={figure.height}
          loading="lazy"
          className="block h-auto max-h-[360px] w-auto max-w-full rounded-lg border border-line bg-white object-contain"
        />
        {credit && (
          <figcaption className="mt-1 text-[11px] text-ink-muted">
            {figure.credit?.source_url ? (
              <a href={figure.credit.source_url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                {credit}
              </a>
            ) : (
              credit
            )}
          </figcaption>
        )}
      </figure>
    );
  }

  if (!rendered) return null;

  // In the quiz, a figure the teacher left open to exploring: sliders, or a solid to turn.
  if (interactive && figure && ((figure.kind === "graph" && figure.explore && figure.params?.length) || (figure.kind === "solid" && figure.explore))) {
    return <ExploreFigure figure={figure} className={className} />;
  }

  return (
    <div
      data-figure={figure?.kind}
      className={`${width} overflow-hidden rounded-lg border border-line [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: rendered.svg }}
    />
  );
}
