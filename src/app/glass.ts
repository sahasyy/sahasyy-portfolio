/*
 * What the glass of Glide.tsx looks like, worked out a pixel at a time from how light goes through it, and painted once.
 *
 * It is a clear pill with a round shoulder all along its edge. What is seen of clear glass is mostly that shoulder: it bends the
 * light away and so has some depth to it, it catches the light on the side that comes from in a thin bow, and gathers it again,
 * broader, on the far side, where it has come through. Glass bends blue a little more than red, so both bows come out with a
 * cool edge and a warm one. No color is put in for that. And round the very edge runs a hairline.
 */
type Color = [number, number, number];
type Look = {
  /** How far in the shoulder reaches, as a part of half the height, and how far the colors come apart. */
  shoulder: number; split: number;
  /** The two bows: how far the glass is tipped over where they lie, how broad they are, how bright, and how far round they reach. */
  near: Bow; far: Bow;
  /** The depth of the shoulder, and how close to the edge it keeps; the hairline, and how much more there is of it where it is lit. */
  deep: number; close: number; line: number; lit: number;
  top: Color; foot: Color; edge: Color; hair: Color; shine: Color;
};
type Bow = { at: number; wide: number; bright: number; from: number };

const LIGHT: Look = {
  shoulder: .6, split: .085, near: { at: .74, wide: .2, bright: 1, from: .1 }, far: { at: .66, wide: .24, bright: .95, from: .1 },
  deep: .4, close: 2.3, line: .3, lit: .3, top: [250, 251, 255], foot: [255, 255, 255], edge: [96, 112, 238], hair: [70, 84, 220], shine: [255, 255, 255],
};
const DARK: Look = {
  shoulder: .54, split: .058, near: { at: 1.05, wide: .16, bright: .64, from: .42 }, far: { at: 1, wide: .19, bright: .54, from: .42 },
  deep: .28, close: 1.7, line: .24, lit: .66, top: [28, 30, 48], foot: [19, 21, 35], edge: [116, 130, 220], hair: [229, 233, 255], shine: [232, 237, 255],
};

/** Where the light comes from as long as no mouse says otherwise: up on the left. Clockwise from the right, in radians. */
export const SUN = -2.2;
/** How wide the piece for the middle is. It is the same all along, and stretched to what is needed. */
export const MIDDLE = 100;
/** The words go under the edge of the glass over this many pixels, and are not cut off there. */
const UNDER = 5;

const smooth = (from: number, to: number, x: number) => { const t = Math.max(0, Math.min(1, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

/** A piece of it: the round end on the left or on the right, or what is between them; and with `rim` only its very edge, to lie over the words. */
export type Piece = { canvas: HTMLCanvasElement; side: -1 | 0 | 1; rim?: boolean };

export function grind(pieces: Piece[], high: number, dark: boolean, light = SUN) {
  const look = dark ? DARK : LIGHT, sharp = Math.max(2, Math.min(4, devicePixelRatio)), half = high / 2, round = Math.ceil(half), tall = Math.round(high * sharp);
  for (const { canvas, side, rim } of pieces) {
    const wide = side ? round * sharp : 2, pen = canvas.getContext("2d");
    if (!pen) continue;
    if (canvas.width !== wide || canvas.height !== tall) { canvas.width = wide; canvas.height = tall; }
    const picture = pen.createImageData(wide, tall), dots = picture.data;
    for (let row = 0; row < tall; row++) for (let column = 0; column < wide; column++) {
      const y = (row + .5) / sharp - half, x = side < 0 ? (column + .5) / sharp - half : side > 0 ? (column + .5) / sharp - round + half : 0;
      const inside = half - Math.hypot(x, y), at = (row * wide + column) * 4;
      const there = Math.max(0, Math.min(1, inside * sharp + .5)) * (rim ? 1 - smooth(1, UNDER, inside) : 1);
      if (!there) continue;
      const over = 1 - Math.min(1, Math.max(0, inside) / (look.shoulder * half)), tipped = Math.asin(over), facing = Math.cos(Math.atan2(y, x) - light);
      const deep = over ** look.close * look.deep * (1 - .35 * facing), line = Math.max(0, 1 - Math.abs(inside - .5) / .75) * (look.line + look.lit * Math.abs(facing) ** 3);
      const near = look.near.bright * smooth(look.near.from, 1.02, facing), far = look.far.bright * smooth(look.far.from, 1.02, -facing);
      for (let c = 0; c < 3; c++) {
        const apart = (c - 1) * look.split;
        let shade = look.top[c] + (look.foot[c] - look.top[c]) * (row / tall);
        const mix = (color: Color, much: number) => { shade += (color[c] - shade) * much; };
        mix(look.edge, deep); mix(look.hair, Math.min(1, line));
        if (near) mix(look.shine, near * Math.exp(-(((tipped - look.near.at - apart) / look.near.wide) ** 2)));
        if (far) mix(look.shine, far * Math.exp(-(((tipped - look.far.at + apart) / look.far.wide) ** 2)));
        dots[at + c] = shade;
      }
      dots[at + 3] = 255 * there;
    }
    pen.putImageData(picture, 0, 0);
  }
}
