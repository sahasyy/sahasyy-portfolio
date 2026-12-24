import { FACE, INKS, SHADE, TINT } from "./portrait-grid";
import { DOT, GRID } from "./world-grid";
import p from "./portrait.module.css";

/*
 * The headshot, drawn the way the world is: a grid of the same square dot (DOT, from the map's own grid), one to a cell,
 * all one size and one distance apart. On the map a dot is lit or in shadow by the hour; here it is by the photograph.
 *
 * Its colours are one moment of the opening's light, kept still, and each dot is a single colour of its own. So there is
 * no light behind it that could slip out of step with the dots, and nothing here to run.
 */
const LEVELS = 16, FAINTEST = .09, INK = .93;
const inset = (1 - DOT) / 2;
/** From the outside of the first dot to the outside of the last, so that the dots themselves are the edge of the square. */
const across = FACE.cells - inset * 2;
/** One path for each colour within each shade: the same squares as a rect to a cell, at a fraction of the markup. */
const shades = Array.from({ length: LEVELS }, (_, level) => {
  const mark = level.toString(16), paths = new Map<string, string>();
  SHADE.forEach((line, row) => [...line].forEach((cell, col) => {
    if (cell !== mark) return;
    const ink = INKS[parseInt(TINT[row][col], 32)];
    paths.set(ink, `${paths.get(ink) ?? ""}M${+(col + inset).toFixed(2)} ${+(row + inset).toFixed(2)}h${DOT}v${DOT}h-${DOT}z`);
  }));
  return { level, paths: [...paths], opacity: +(level === 0 ? FAINTEST : FAINTEST + (INK - FAINTEST) * (level / (LEVELS - 1)) ** 1.12).toFixed(3) };
}).filter((shade) => shade.paths.length);

/** How much of the page's column the square takes for a cell here to be exactly as wide as a cell of the map. */
export const SHARE = across / GRID.cols;

export default function Portrait() {
  return <svg className={p.portrait} viewBox={`${inset} ${inset} ${across} ${across}`} role="img" aria-label="Sahas Sharma, smiling, drawn in the same dots as the map">
    {shades.map((shade) => <g key={shade.level} fillOpacity={shade.opacity}>{shade.paths.map(([ink, d]) => <path key={ink} fill={ink} d={d} />)}</g>)}
  </svg>;
}
