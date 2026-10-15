"use client";

import { useEffect, useMemo, useState } from "react";
import { figurePictureUrl } from "@/lib/api";
import { ExploreFigure } from "./ExploreFigure";
import { ZoomableMap } from "./ZoomableMap";
import { loadMap, mapReady } from "@/lib/figures/map";
import { diagramReady, loadDiagram, renderDiagram } from "@/lib/figures/diagram";
import { diagramDef } from "@/lib/figures/diagrams";
import type { DiagramFigure } from "@/lib/figures/types";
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
  // A map or a diagram draws once its data has arrived (fetched once, then shared by every figure on the page).
  const [loaded, setLoaded] = useState(0);
  const waiting = (figure?.kind === "map" && !mapReady(figure)) || (figure?.kind === "diagram" && !diagramReady(figure));
  useEffect(() => {
    if (!figure || !waiting) return;
    let live = true;
    (figure.kind === "map" ? loadMap(figure) : figure.kind === "diagram" ? loadDiagram(figure) : Promise.resolve()).then(
      () => live && setLoaded((n) => n + 1),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [figure, waiting]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `loaded` redraws a map or diagram whose data just arrived
  const rendered = useMemo(() => (figure && figure.kind !== "image" ? renderFigure(figure) : null), [figure, loaded]);
  // A caller's own width wins over the default (two max-widths would race in the CSS).
  // A library diagram has small parts to tell apart: it may be wider.
  const width = className.includes("max-w-") ? "" : figure?.kind === "diagram" ? "max-w-[640px]" : figure?.kind === "periodic" ? (figure.view === "cell" ? "max-w-[240px]" : "max-w-[760px]") : figure?.kind === "solubility" && figure.view !== "part" ? "max-w-[860px]" : figure?.kind === "activity" ? "max-w-[640px]" : figure?.kind === "molecule" || figure?.kind === "atom" ? "max-w-[400px]" : "max-w-[480px]";

  // A picture: our copy, at most as wide as a graph, with its small credit (the site it came from, or author · license).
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

  if (waiting) return <div data-figure={figure?.kind} aria-busy="true" className={`${width} ${figure?.kind === "diagram" ? "aspect-[4/3]" : "aspect-[2/1]"} animate-pulse rounded-lg border border-line bg-slate-50 ${className}`} />;

  if (!rendered) return null;

  // A map on screen can always be looked at closer (paper gets the whole map).
  if (figure?.kind === "map") return <ZoomableMap figure={figure} version={loaded} data-figure="map" className={`${width} ${className}`} />;

  // In the quiz, a figure the teacher left open to exploring: sliders, or a solid to turn.
  if (interactive && figure && ((figure.kind === "graph" && figure.explore && figure.params?.length) || (figure.kind === "solid" && figure.explore))) {
    return <ExploreFigure figure={figure} className={className} />;
  }

  if (figure?.kind === "diagram" && (figure.labels === "names" || figure.labels === "blanks" || Object.keys(figure.answers ?? {}).length)) {
    return <WordyDiagram figure={figure} svg={rendered.svg} className={`${width} ${className}`} />;
  }

  // Wide tables stay readable on a phone: they scroll sideways rather than shrinking.
  const wide =
    figure?.kind === "periodic" && (figure.view ?? "full") === "full"
      ? "overflow-x-auto [&>svg]:min-w-[620px]"
      : figure?.kind === "solubility" && figure.view !== "part"
        ? "overflow-x-auto [&>svg]:min-w-[680px]"
        : "overflow-hidden";
  return (
    <div
      data-figure={figure?.kind}
      className={`${width} ${wide} rounded-lg border border-line [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: rendered.svg }}
    />
  );
}

/**
 * A diagram with words beside its parts (names, boxes to write in, answers)
 * is drawn as it prints on a wide screen; on a phone the words would be too
 * small to read, so the parts get number badges and the words a list under
 * the drawing, in the page's own type.
 */
function WordyDiagram({ figure, svg, className }: { figure: DiagramFigure; svg: string; className: string }) {
  const compact = useMemo(() => renderDiagram({ ...figure, labels: "numbers", answers: undefined }), [figure]);
  const def = diagramDef(figure.id);
  const box = "overflow-hidden rounded-lg border border-line [&>svg]:block [&>svg]:h-auto [&>svg]:w-full";
  const items = [...(figure.numbered ?? [])].sort((a, b) => a.n - b.n);
  return (
    <div data-figure="diagram" className={className}>
      <div className={`hidden sm:block ${box}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="sm:hidden">
        {compact && <div className={box} dangerouslySetInnerHTML={{ __html: compact.svg }} />}
        <ol className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-[15px] min-[360px]:grid-cols-2">
          {items.map((x) => {
            const answer = figure.answers?.[x.part];
            const name = def?.parts.find((p) => p.id === x.part)?.names[figure.lang ?? "az"];
            return (
              <li key={x.part} className="flex min-w-0 items-baseline gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center self-center rounded-full border-[1.5px] border-ink text-xs font-bold text-ink">{x.n}</span>
                {answer ? (
                  <span className="font-semibold text-[#4f36dd]">{answer}</span>
                ) : figure.labels === "names" ? (
                  <span className="text-ink">{name}</span>
                ) : (
                  <span aria-hidden className="h-5 flex-1 border-b border-dashed border-ink-muted" />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
