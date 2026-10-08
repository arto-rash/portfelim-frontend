import { renderChart } from "./chart";
import { renderCircuit } from "./circuit";
import { renderConstruction } from "./construction";
import { renderGraph } from "./graph";
import { renderShape } from "./shape";
import { renderSolid } from "./solid";
import type { Figure, Rendered } from "./types";

/**
 * Any figure to SVG. The one entry point the web (<FigureView>) and the PNG
 * route (app/api/figure) share, so screen and paper draw the same thing.
 * Null for a figure kind this build cannot draw yet.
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
    default:
      return null;
  }
}
