import { renderChart } from "./chart";
import { renderCircuit } from "./circuit";
import { renderConstruction } from "./construction";
import { renderFraction } from "./fraction";
import { renderGraph } from "./graph";
import { renderMap } from "./map";
import { renderMusic } from "./music";
import { renderVenn } from "./venn";
import { renderDiagram } from "./diagram";
import { renderPeriodic } from "./periodic";
import { renderShape } from "./shape";
import { renderSolid } from "./solid";
import { renderStats } from "./stats";
import type { Figure, Rendered } from "./types";

/**
 * Any figure to SVG. The one entry point the web (<FigureView>) and the PNG
 * route (app/api/figure) share, so screen and paper draw the same thing.
 * Null for a figure kind this build cannot draw yet — and for a map whose
 * data has not loaded yet (lib/figures/map.ts loadMap).
 */
export function renderFigure(figure: Figure): Rendered | null {
  switch (figure.kind) {
    case "graph":
      return renderGraph(figure);
    case "solid":
      return renderSolid(figure);
    case "shape":
      return renderShape(figure);
    case "construction":
      return renderConstruction(figure);
    case "chart":
      return renderChart(figure);
    case "circuit":
      return renderCircuit(figure);
    case "map":
      return renderMap(figure);
    case "fraction":
      return renderFraction(figure);
    case "stats":
      return renderStats(figure);
    case "music":
      return renderMusic(figure);
    case "venn":
      return renderVenn(figure);
    case "diagram":
      return renderDiagram(figure);
    case "periodic":
      return renderPeriodic(figure);
    default:
      return null;
  }
}
