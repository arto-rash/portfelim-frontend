/**
 * The one KaTeX the app draws formulas with, chemistry included: mhchem adds
 * \ce{…} ("\ce{2H2 + O2 -> 2H2O}", "\ce{Fe^3+}", "\ce{N2 + 3H2 <=> 2NH3}"),
 * upright letters, charges, states and arrows. Import katex from here, never
 * from "katex" directly, so every place knows \ce.
 */
import katex from "katex";
import "katex/contrib/mhchem";

/**
 * A plus typed without spaces between two formulas ("2H2+O2") is "plus", not
 * a charge: mhchem would draw H₂⁺. A charge stays one when nothing follows it
 * or a space does ("Fe3+", "H+ + OH-").
 */
export const tidyChem = (ce: string) => ce.replace(/(?<=[A-Za-z0-9)\]])\+(?=\d*[A-Z(\[])/g, " + ");

/** Every \ce{…} in a formula tidied (see tidyChem). */
const tidyCe = (tex: string) => (tex.includes("\\ce") ? tex.replace(/\\ce\s*\{([^{}]*)\}/g, (_, body: string) => `\\ce{${tidyChem(body)}}`) : tex);

export default { ...katex, renderToString: (tex: string, options?: katex.KatexOptions) => katex.renderToString(tidyCe(tex), options) } as typeof katex;
