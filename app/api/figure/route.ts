import { readFile } from "node:fs/promises";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { generalPosition } from "@/lib/figures/construction";
import { resolveCurves } from "@/lib/figures/curves";
import { loadMap, setMapSource } from "@/lib/figures/map";
import { loadDiagram, setDiagramSource } from "@/lib/figures/diagram";
import { diagramDef } from "@/lib/figures/diagrams";
import { renderFigure } from "@/lib/figures/render";
import type { Figure } from "@/lib/figures/types";

/**
 * A figure as a PNG, for the PDF and Word exports (backend App\Support\FigureImages).
 *
 * The web draws figures inline with the same renderer; paper needs pixels,
 * and PhpWord cannot read SVG. One renderer means the printed figure is the
 * one the teacher saw. Only the API calls this: it carries a shared secret,
 * and without one configured the route is closed rather than open.
 *
 * 422 means "this figure cannot be drawn" — the backend drops such a figure
 * instead of saving it.
 */

export const runtime = "nodejs";

const MAX_BODY = 16_384;

/** Twice the figure's own size: sharp on paper, small enough to embed. */
const SCALE = 2;

/** Bundled fonts (see outputFileTracingIncludes), never the system's: the same glyphs everywhere. */
const FONT_FILES = ["DejaVuSans.ttf", "DejaVuSans-Oblique.ttf"].map((f) => path.join(process.cwd(), "lib/figures/fonts", f));

/** Map data from disk (see outputFileTracingIncludes), the relief embedded: the rasteriser fetches nothing. */
const MAPS = path.join(process.cwd(), "public/maps");
setMapSource({
  json: async (file) => JSON.parse(await readFile(path.join(MAPS, file), "utf8")),
  tile: async (file) => `data:image/jpeg;base64,${(await readFile(path.join(MAPS, "relief", file))).toString("base64")}`,
});

/** Diagram art from disk, by catalogue id only (never a path from the request). */
const DIAGRAMS = path.join(process.cwd(), "public/diagrams");
setDiagramSource({
  svg: async (id) => {
    if (!diagramDef(id)) throw new Error(`Unknown diagram ${id}`);
    return readFile(path.join(DIAGRAMS, `${id}.svg`), "utf8");
  },
});

function problem(status: number, message: string) {
  return Response.json({ message }, { status });
}

/** Why a figure can't be drawn, or null. */
function invalid(figure: Figure): string | null {
  if (figure.kind === "graph") {
    const curves = resolveCurves(figure);
    for (const [i, f] of (figure.functions ?? []).entries()) {
      const error = curves[i].error;
      if (error) return `${f.expr}: ${error.message}`;
    }
    if (!(figure.functions?.length || figure.points?.length || figure.segments?.length)) return "Nothing to draw";
  }
  return null;
}

export async function POST(request: Request) {
  const secret = process.env.FIGURE_RENDER_SECRET;
  if (!secret) return problem(503, "Figure rendering is not configured");
  if (request.headers.get("x-figure-secret") !== secret) return problem(403, "Forbidden");

  const text = await request.text();
  if (text.length === 0 || text.length > MAX_BODY) return problem(413, "Body too large");

  let figure: Figure;
  let strict = false;
  try {
    ({ figure, strict = false } = JSON.parse(text) as { figure: Figure; strict?: boolean });
  } catch {
    return problem(400, "Invalid JSON");
  }
  if (!figure || typeof figure !== "object") return problem(422, "No figure");

  // A check (strict): everything meant to be seen must be buildable. A
  // construction that fails only through a special position comes back
  // nudged into a general one, for the caller to keep instead.
  if (strict && figure.kind === "construction") {
    const general = generalPosition(figure);
    if (!general) return problem(422, "Part of the construction cannot be built");
    if (general !== figure) return Response.json({ figure: general }, { status: 200, headers: { "X-Figure-Repaired": "1" } });
  }

  const reason = invalid(figure);
  if (reason) return problem(422, reason);

  if (figure.kind === "map") {
    try {
      await loadMap(figure);
    } catch {
      return problem(422, "Unknown map area");
    }
  }
  if (figure.kind === "diagram") {
    try {
      await loadDiagram(figure);
    } catch {
      return problem(422, "Unknown diagram");
    }
  }

  const rendered = renderFigure(figure);
  if (!rendered) return problem(422, `Unknown figure kind: ${String((figure as { kind?: unknown }).kind)}`);

  const png = new Resvg(rendered.svg, {
    fitTo: { mode: "width", value: rendered.width * SCALE },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: "DejaVu Sans" },
  })
    .render()
    .asPng();

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      // The figure's own size in CSS pixels; the PNG is SCALE times that.
      "X-Figure-Width": String(rendered.width),
      "X-Figure-Height": String(rendered.height),
      "Cache-Control": "no-store",
    },
  });
}
