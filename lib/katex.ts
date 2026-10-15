/**
 * The one KaTeX the app draws formulas with, chemistry included: mhchem adds
 * \ce{…} ("\ce{2H2 + O2 -> 2H2O}", "\ce{Fe^3+}", "\ce{N2 + 3H2 <=> 2NH3}"),
 * upright letters, charges, states and arrows. Import katex from here, never
 * from "katex" directly, so every place knows \ce.
 */
import katex from "katex";
import "katex/contrib/mhchem";

export default katex;
