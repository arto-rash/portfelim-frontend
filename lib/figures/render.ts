import { renderChart } from "./chart";
import { renderCircuit } from "./circuit";
import { renderConstruction } from "./construction";
import { renderFraction } from "./fraction";
import { renderMotion } from "./motion";
import { renderProjectile } from "./projectile";
import { renderMachine } from "./machine";
import { renderWave } from "./wave";
import { renderHeating } from "./heating";
import { renderOptics } from "./optics";
import { renderPressure } from "./pressure";
import { renderOhm } from "./ohm";
import { renderEnergy } from "./energy";
import { renderMagnet } from "./magnet";
import { renderBuoyancy } from "./buoyancy";
import { renderGas } from "./gas";
import { renderCharges } from "./charges";
import { renderOscillation } from "./oscillation";
import { renderNucleus } from "./nucleus";
import { renderCollision } from "./collision";
import { renderCircular } from "./circular";
import { renderInstrument } from "./instrument";
import { renderAtomModel } from "./atommodel";
import { renderEmForce } from "./emforce";
import { renderSolar } from "./solar";
import { renderMoon } from "./moon";
import { renderEarth } from "./earth";
import { renderSky } from "./sky";
import { renderKepler } from "./kepler";
import { renderPower } from "./power";
import { renderSound } from "./sound";
import { renderHeat } from "./heat";
import { renderVectors } from "./vectors";
import { renderGraph } from "./graph";
import { renderMap } from "./map";
import { renderMusic } from "./music";
import { renderVenn } from "./venn";
import { renderDiagram } from "./diagram";
import { renderPeriodic } from "./periodic";
import { renderAtom } from "./atom";
import { renderMolecule } from "./molecule";
import { renderSolubility } from "./solubility";
import { renderActivity } from "./activity";
import { renderPh } from "./ph";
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
    case "solar":
      return renderSolar(figure);
    case "moon":
      return renderMoon(figure);
    case "earth":
      return renderEarth(figure);
    case "sky":
      return renderSky(figure);
    case "kepler":
      return renderKepler(figure);
    case "emforce":
      return renderEmForce(figure);
    case "power":
      return renderPower(figure);
    case "sound":
      return renderSound(figure);
    case "heat":
      return renderHeat(figure);
    case "vectors":
      return renderVectors(figure);
    case "atommodel":
      return renderAtomModel(figure);
    case "instrument":
      return renderInstrument(figure);
    case "collision":
      return renderCollision(figure);
    case "circular":
      return renderCircular(figure);
    case "oscillation":
      return renderOscillation(figure);
    case "nucleus":
      return renderNucleus(figure);
    case "charges":
      return renderCharges(figure);
    case "gas":
      return renderGas(figure);
    case "buoyancy":
      return renderBuoyancy(figure);
    case "magnet":
      return renderMagnet(figure);
    case "energy":
      return renderEnergy(figure);
    case "ohm":
      return renderOhm(figure);
    case "pressure":
      return renderPressure(figure);
    case "optics":
      return renderOptics(figure);
    case "heating":
      return renderHeating(figure);
    case "wave":
      return renderWave(figure);
    case "machine":
      return renderMachine(figure);
    case "projectile":
      return renderProjectile(figure);
    case "motion":
      return renderMotion(figure);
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
    case "atom":
      return renderAtom(figure);
    case "molecule":
      return renderMolecule(figure);
    case "solubility":
      return renderSolubility(figure);
    case "activity":
      return renderActivity(figure);
    case "ph":
      return renderPh(figure);
    default:
      return null;
  }
}
