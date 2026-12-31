"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { FACE, INKS, SHADE, TINT } from "./portrait-grid";
import { inksAt } from "./portrait-hours";
import p from "./portrait.module.css";
import { soft } from "./soft";
import { DOT, GRID } from "./world-grid";

/*
 * The headshot, drawn the way the world is: a grid of the same square dot (DOT, from the map's own grid), one to a cell,
 * all one size and one distance apart. On the map a dot is lit or in shadow by the hour; here it is by the photograph.
 *
 * Its colours lie across it as they did across one moment of the opening's light, and which colours they are goes by the
 * visitor's own hour (portrait-hours.ts). Each dot is a single colour, so there is no light behind it that could slip out of
 * step with the dots. It is still: only the inks are looked at again, every few minutes.
 *
 * It is a drawing in lines more than a photograph: hair, brows, eyes and smile are where the dots are strong. On a dark page they
 * are strong in the same places, only drawn in light, or it would be another picture. What is behind the head is the faintest on both.
 */
const LEVELS = 16, FAINTEST = .09, INK = .93, DIMMEST = .26, LIGHT = 1;
const inset = (1 - DOT) / 2;
/** From the outside of the first dot to the outside of the last, so that the dots themselves are the edge of the square. */
const across = FACE.cells - inset * 2;
/** An ink as light: as bright as its hue goes, and the deeper it was the more white there is in it. */
const lit = (ink: string) => {
  const parts = [1, 3, 5].map((at) => parseInt(ink.slice(at, at + 2), 16) / 255), top = Math.max(...parts), pale = .54 * (1 - .21 * parts[0] - .72 * parts[1] - .07 * parts[2]);
  return `#${parts.map((part) => Math.round(255 * (part / top + (1 - part / top) * pale)).toString(16).padStart(2, "0")).join("")}`;
};
/** One path for each colour within each shade: the same squares as a rect to a cell, at a fraction of the markup. */
const shades = Array.from({ length: LEVELS }, (_, level) => {
  const mark = level.toString(16), paths = new Map<number, string>();
  SHADE.forEach((line, row) => [...line].forEach((cell, col) => {
    if (cell !== mark) return;
    const ink = parseInt(TINT[row][col], 32);
    paths.set(ink, `${paths.get(ink) ?? ""}M${+(col + inset).toFixed(2)} ${+(row + inset).toFixed(2)}h${DOT}v${DOT}h-${DOT}z`);
  }));
  const dark = level / (LEVELS - 1);
  return { level, paths: [...paths], ink: level === 0 ? FAINTEST : FAINTEST + (INK - FAINTEST) * dark ** 1.12, light: level === 0 ? FAINTEST : DIMMEST + (LIGHT - DIMMEST) * (Math.max(0, level - 2) / (LEVELS - 3)) ** .78 };
}).filter((shade) => shade.paths.length);

/** How much of the page's column the square takes for a cell here to be exactly as wide as a cell of the map. */
export const SHARE = across / GRID.cols;

/** Every ink by its number, as it is on a white page and as light. */
const inks = (colors: readonly string[]) => Object.fromEntries(colors.flatMap((color, i) => [[`--ink-${i}`, color], [`--lit-${i}`, lit(color)]]));
const AGAIN = 4 * 60_000;

export default function Portrait({ className }: { className: string }) {
  const face = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const look = () => { const now = new Date(); for (const [name, color] of Object.entries(inks(inksAt(now.getHours() + now.getMinutes() / 60)))) face.current?.style.setProperty(name, color); };
    look();
    const every = setInterval(look, AGAIN); document.addEventListener("visibilitychange", look);
    return () => { clearInterval(every); document.removeEventListener("visibilitychange", look); };
  }, []);
  return <div className={className} {...soft}>
    <svg ref={face} className={p.portrait} style={inks(INKS) as CSSProperties} viewBox={`${inset} ${inset} ${across} ${across}`} role="img" aria-label="Sahas Sharma, smiling, drawn in the same dots as the map">
      {shades.map(({ level, paths, ink, light }) => <g key={level} style={{ "--much": ink.toFixed(3), "--much-lit": light.toFixed(3) } as CSSProperties}>
        {paths.map(([ink, d]) => <path key={ink} style={{ "--color": `var(--ink-${ink})`, "--color-lit": `var(--lit-${ink})` } as CSSProperties} d={d} />)}
      </g>)}
    </svg>
  </div>;
}
