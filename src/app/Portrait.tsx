import type { CSSProperties } from "react";
import { FACE, INKS, SHADE, TINT } from "./portrait-grid";
import p from "./portrait.module.css";
import { playing } from "./soft";
import { DOT, GRID } from "./world-grid";

/*
 * The headshot, drawn the way the world is: a grid of the same square dot (DOT, from the map's own grid), one to a cell,
 * all one size and one distance apart. On the map a dot is lit or in shadow by the hour; here it is by the photograph.
 *
 * Its colours are one moment of the opening's light, kept still, and each dot is a single colour of its own. So there is
 * no light behind it that could slip out of step with the dots, and nothing here to run once it is there.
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
  const mark = level.toString(16), paths = new Map<string, string>();
  SHADE.forEach((line, row) => [...line].forEach((cell, col) => {
    if (cell !== mark) return;
    const ink = INKS[parseInt(TINT[row][col], 32)];
    paths.set(ink, `${paths.get(ink) ?? ""}M${+(col + inset).toFixed(2)} ${+(row + inset).toFixed(2)}h${DOT}v${DOT}h-${DOT}z`);
  }));
  const dark = level / (LEVELS - 1);
  return { level, paths: [...paths], ink: level === 0 ? FAINTEST : FAINTEST + (INK - FAINTEST) * dark ** 1.12, light: level === 0 ? FAINTEST : DIMMEST + (LIGHT - DIMMEST) * (Math.max(0, level - 2) / (LEVELS - 3)) ** .78 };
}).filter((shade) => shade.paths.length);

/** How much of the page's column the square takes for a cell here to be exactly as wide as a cell of the map. */
export const SHARE = across / GRID.cols;

/** How long the dots take to come, right after the opening and any other time, and how long each one of them takes, in milliseconds. */
const FIRST = 2000, AGAIN = 1000, EACH = 260;

/**
 * The dots come one by one, here and there, until there is a face: a few, then many at once, then the last few.
 * What is painted is not the dots but the page over them, cell by cell, and a cell is taken away when its dot is due. So what
 * comes out from under it is the picture itself.
 */
const populate = playing((block, opened, over) => {
  const picture = block.querySelector("svg")!, sheet = document.createElement("canvas"), pen = sheet.getContext("2d"), n = FACE.cells, last = opened ? FIRST : AGAIN;
  const box = picture.getBoundingClientRect(), base = block.getBoundingClientRect(), sharp = Math.min(devicePixelRatio || 1, 3), room = 2;
  const side = Math.round((box.width + 2 * room) * sharp), cell = box.width / across * sharp, edge = (i: number) => i === 0 ? 0 : i === n ? side : Math.round(room * sharp + (i - inset) * cell);
  const cells = Array.from({ length: n * n }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) { const other = Math.floor(Math.random() * (i + 1)); [cells[i], cells[other]] = [cells[other], cells[i]]; }
  const due = cells.map((_, i) => (.5 - Math.sin(Math.asin(1 - 2 * i / cells.length) / 3)) * last);

  let frame = 0, from = 0;
  const end = () => { cancelAnimationFrame(frame); clearTimeout(sure); sheet.remove(); over(); };
  const sure = setTimeout(end, last + EACH + 1500);                // should the painting ever fail, the picture is there all the same
  if (!pen || !side) { end(); return end; }
  sheet.width = sheet.height = side; sheet.ariaHidden = "true"; sheet.className = p.over;
  sheet.style.cssText = `left:${box.left - base.left - room}px;top:${box.top - base.top - room}px;width:${side / sharp}px;height:${side / sharp}px`;
  pen.fillStyle = getComputedStyle(picture).backgroundColor; pen.fillRect(0, 0, side, side); block.append(sheet);
  let clock = 0, first = 0;
  const paint = (now: number) => {
    clock += Math.min(from ? now - from : 0, 50); from = now;      // held up, it goes on from where it was
    for (let i = first; i < cells.length && due[i] < clock; i++) {
      const way = (clock - due[i]) / EACH, col = cells[i] % n, row = (cells[i] - col) / n, x = edge(col), y = edge(row), w = edge(col + 1) - x, h = edge(row + 1) - y;
      pen.clearRect(x, y, w, h);
      if (way < 1) { pen.globalAlpha = (1 - way) ** 2; pen.fillRect(x, y, w, h); } else if (i === first) first++;
    }
    if (first < cells.length) frame = requestAnimationFrame(paint); else end();
  };
  frame = requestAnimationFrame(paint);
  return end;
});

export default function Portrait({ className }: { className: string }) {
  return <div className={className} {...populate}>
    <svg className={p.portrait} viewBox={`${inset} ${inset} ${across} ${across}`} role="img" aria-label="Sahas Sharma, smiling, drawn in the same dots as the map">
      {shades.map(({ level, paths, ink, light }) => <g key={level} style={{ "--much": ink.toFixed(3), "--much-lit": light.toFixed(3) } as CSSProperties}>
        {paths.map(([color, d]) => <path key={color} style={{ "--color": color, "--color-lit": lit(color) } as CSSProperties} d={d} />)}
      </g>)}
    </svg>
  </div>;
}
