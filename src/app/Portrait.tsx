import { BorderBeam } from "border-beam";
import Lit from "./Lit";
import { FACE, SHADE } from "./portrait-grid";
import { DOT, GRID } from "./world-grid";
import p from "./portrait.module.css";

/*
 * The headshot, drawn the way the world is: a grid of the same square dot (DOT, from the map's own grid), one to a cell,
 * all one size and one distance apart. On the map a dot is lit or in shadow by the hour; here it is by the photograph. Like
 * the name, it is printed in the opening's light.
 */
const LEVELS = 16, FAINTEST = .09, INK = .93;
/** Bare cells between the dots and the edge of the square. */
const MARGIN = 1;
const across = FACE.cells + MARGIN * 2;
const inset = (1 - DOT) / 2;
/** One path for each shade that is used: the same squares as a rect to a cell, at a fraction of the markup. */
const shades = Array.from({ length: LEVELS }, (_, level) => {
  const mark = level.toString(16);
  const d = SHADE.map((line, row) => [...line].map((cell, col) => cell === mark ? `M${+(col + inset).toFixed(2)} ${+(row + inset).toFixed(2)}h${DOT}v${DOT}h-${DOT}z` : "").join("")).join("");
  return { level, d, opacity: +(level === 0 ? FAINTEST : FAINTEST + (INK - FAINTEST) * (level / (LEVELS - 1)) ** 1.12).toFixed(3) };
}).filter((shade) => shade.d);

/** How much of the page's column the square takes, so that a cell here is exactly as wide as a cell of the map. */
export const SHARE = across / GRID.cols;

export default function Portrait() {
  return <BorderBeam className={p.beam} size="md" theme="light" colorVariant="ocean" staticColors strength={1} duration={6} borderRadius={14}>
    <div className={p.portrait}><Lit className={p.light} deep={1.85} near={.9} brisk={.3}>
      <svg viewBox={`${-MARGIN} ${-MARGIN} ${across} ${across}`} role="img" aria-label="Sahas Sharma, smiling, drawn in the same dots as the map">
        {shades.map((shade) => <path key={shade.level} d={shade.d} fillOpacity={shade.opacity} style={shade.level ? { animationDelay: `${(LEVELS - shade.level) * 55}ms` } : undefined} />)}
      </svg>
    </Lit></div>
  </BorderBeam>;
}
