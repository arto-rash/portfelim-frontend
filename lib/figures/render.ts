import { renderGraph } from "./graph";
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
    default:
      return null;
  }
}
