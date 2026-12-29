/*
 * How the glass of Glide.tsx moves: where its two ends are and how far it is lifted off the page, each on a spring, and from
 * that where every piece of it goes. Nothing here touches the page.
 */

/** A choice: its words, where they begin, and where it reaches from and to. */
export type Label = { text: string; x: number; from: number; to: number };
/** Where the ends of the glass are, how far it is lifted, and how fast each of these is changing. */
export type Glass = { l: number; r: number; up: number; vl: number; vr: number; vup: number };
export type Aim = { l: number; r: number; up: number };
/** Where every piece is, by its name, and how much of it is seen if that changes. */
export type Pose = Record<string, { transform: string; opacity?: number }>;

/** How tight the springs are, and how damped. The end in front is on a tighter one than the end behind, so that it stretches as it sets off. */
const TIGHT = 21.5, EASE = .84, LEAD = 4.2, LIFT = [25, .7];
/** Lifted, it stands this much larger, and reaches out this much further at either end. */
const GROW = .17, REACH = 3;
/** How much thinner it gets for being stretched. */
const THIN = .22;
/** Lifted, it is a lens: the words in its middle are this much larger, and at its ends they are bent down to the middle line by this much. */
const LENS = .15, BEND = .44;
/** An end bends what is under it from this far in, a slice at a time. Where each begins, as a part of the way in. */
const BAND = 30;
export const SLICES = [0, .13, .25, .35, .44, .53, .63, .74, .86];
/** The middle reaches this far in under the two ends, so that no line shows where they meet. */
const LAP = 3;
/** Frames worked out for each second, and the steps each one is worked out in. */
export const RATE = 60;
const STEPS = 4;
/** One in so many of these frames is handed over to be played, and what is between them is filled in. */
export const KEY = 2;

export const smooth = (from: number, to: number, x: number) => { const t = Math.max(0, Math.min(1, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
/** How far in the ends bend things, which with small choices is less. */
export const bandOf = (labels: Label[]) => Math.min(BAND, Math.floor(Math.min(...labels.map(({ from, to }) => to - from)) / 2) - 2);

/** How wide the glass is with its middle here: as wide as a choice when over it, and something between two of them on the way. */
export function girth(labels: Label[], middle: number) {
  const all = labels.map(({ from, to }) => ({ at: (from + to) / 2, wide: to - from })), next = all.findIndex(({ at }) => at >= middle);
  if (next < 1) return all.at(next)!.wide;
  const [a, b] = [all[next - 1], all[next]];
  return a.wide + (b.wide - a.wide) * (middle - a.at) / (b.at - a.at);
}

/** Moves the glass on by `time` seconds, towards where it is to be. */
export function pull(glass: Glass, aim: Aim, time: number) {
  const steps = Math.max(1, Math.round(time * RATE * STEPS)), step = time / steps;
  const spring = (at: number, going: number, to: number, tight: number, damp: number) => (tight * tight * (to - at) - 2 * damp * tight * going) * step;
  for (let i = 0; i < steps; i++) {
    const lead = LEAD * Math.max(-1, Math.min(1, (aim.l + aim.r - glass.l - glass.r) / 40));
    glass.vl += spring(glass.l, glass.vl, aim.l, TIGHT - lead, EASE); glass.vr += spring(glass.r, glass.vr, aim.r, TIGHT + lead, EASE); glass.vup += spring(glass.up, glass.vup, aim.up, LIFT[0], LIFT[1]);
    glass.l += glass.vl * step; glass.r += glass.vr * step; glass.up += glass.vup * step;
  }
}
/** Whether it is there, near enough, and as good as still. */
export const still = (glass: Glass, aim: Aim) => Math.max(Math.abs(glass.l - aim.l), Math.abs(glass.r - aim.r), 30 * Math.abs(glass.up - aim.up)) < .15 && Math.max(Math.abs(glass.vl), Math.abs(glass.vr), 30 * Math.abs(glass.vup)) < 5;

/** Where every piece goes. `high` is how tall the glass is, and `wide` how wide the row of words in it. */
export function poser(labels: Label[], high: number, wide: number, base: number) {
  const px = (value: number) => `${value.toFixed(2)}px`, round = Math.ceil(high / 2), band = bandOf(labels), stops = [...SLICES, 1].map((at) => at * band);
  return ({ l, r, up }: Glass): Pose => {
    const left = l - REACH * up, stretch = (r - l) / girth(labels, (l + r) / 2) - 1, tall = 1 + GROW * up - THIN * Math.max(-.3, Math.min(.6, stretch));
    // The two ends never pass each other, however hard the glass is squeezed.
    const right = Math.max(r + REACH * up, left + 2 * tall * Math.max(round, band)), across = right - left, lens = 1 + LENS * Math.max(0, up), bend = BEND * Math.max(0, Math.min(1, up));
    // The bent slices take over from the plain words as it is lifted, and the plain ones then keep to the middle.
    const bent = smooth(.05, .35, up), inner = bent === 1 ? tall * band - .5 : 0, from = left + inner, to = right - inner - wide;
    // How far in from the end of the glass something really is that is seen this far in. At the end itself it is where it is
    // seen, so that a word goes in under the glass without a break; in the middle it is spread out, and the room for that is
    // made in between, ever closer to the end.
    const reach = tall * band, spare = across / 2 * (1 - 1 / lens), source = (at: number) => reach / lens + spare - (reach - at) / lens - spare * ((reach - at) / reach) ** 3;
    const pose: Pose = {};
    for (let i = 0; i < SLICES.length; i++) {
      const at = source(stops[i] * tall), end = source(stops[i + 1] * tall), narrow = (stops[i + 1] - stops[i]) / (end - at), low = lens / tall * (1 - bend * (1 - (stops[i] + stops[i + 1]) / 2 / band) ** 2);
      // Tilted by less than can be seen: letters that stand quite level are moved to whole pixels, each slice by its own bit.
      const size = `scale(${narrow.toFixed(4)}, ${low.toFixed(4)}) skewY(.01deg)`;
      pose[`near${i}`] = { transform: `translateX(${px(-(left + at) * narrow)}) ${size}` };
      pose[`far${i}`] = { transform: `translateX(${px((at - right) * narrow + stops[i + 1] - stops[i] + .5)}) ${size}` };
    }
    const size = `scale(${tall.toFixed(4)})`, shade = `translateX(${px(left)}) scale(${(across / base).toFixed(4)}, ${tall.toFixed(4)})`;
    return {
      ...pose,
      shade: { transform: shade }, lift: { transform: shade, opacity: Math.max(0, Math.min(1, up)) },
      middle: { transform: `translateX(${px(left + round * tall - LAP)}) scale(${((across - 2 * round * tall + 2 * LAP) / base).toFixed(4)}, ${tall.toFixed(4)})` },
      left: { transform: `translateX(${px(left)}) ${size}` }, right: { transform: `translateX(${px(right)}) ${size}` },
      near: { transform: `translateX(${px(left)}) ${size}`, opacity: bent }, far: { transform: `translateX(${px(right)}) ${size}`, opacity: bent },
      // The words through the middle are a second row of them, cut off at one end by the first of these and at the other by the
      // second, and moved back by as much as those two have moved it. It is magnified from the middle of the glass.
      from: { transform: `translateX(${px(from)})` }, to: { transform: `translateX(${px(to - from)})` },
      row: { transform: `translateX(${px((left + right) / 2 * (1 - lens) - to)}) scale(${lens.toFixed(4)})` },
    };
  };
}

/** The whole run to a choice, worked out ahead a frame at a time. It is lifted on the way, and as it comes in it is set down, or kept lifted. */
export function journey(start: Glass, to: { l: number; r: number }, up: number) {
  const path = [{ ...start }], glass = { ...start }, far = Math.abs(to.l + to.r - start.l - start.r) / 2, end = { ...to, up };
  for (let frame = 1; frame < RATE * 1.4; frame++) {
    const left = Math.abs(to.l + to.r - glass.l - glass.r) / 2;
    pull(glass, { ...to, up: left > Math.max(6, .22 * far) ? 1 : up }, 1 / RATE);
    if (still(glass, end)) break;
    path.push({ ...glass });
  }
  do path.push({ ...end, vl: 0, vr: 0, vup: 0 }); while ((path.length - 1) % KEY);
  return path;
}
