import { INKS } from "./portrait-grid";

/*
 * The headshot's colours, by the clock of whoever is looking: navy to pale blue at night, blue to rose and gold as it gets
 * light, sky blue with some sun in it through the day, the opening's own light in the evening, and embers under indigo when that
 * has gone. They run over into each other, so there is never a moment at which it changes.
 */
const TIMES = {
  night: ["#12164f", "#1f2a93", "#3047cf", "#4a74e6", "#6f9fee"],
  dawn: ["#2a3ec4", "#5b54d6", "#a25fc9", "#e56d8f", "#f98f58", "#f2a33c"],
  day: ["#1c3fc4", "#2465ea", "#2f8df2", "#2f97e2", "#69a5cc", "#f0a848", "#f98a2c"],
  evening: INKS,
  dusk: ["#171a63", "#35299a", "#6a35ac", "#a93d92", "#dc4f58", "#ee6a2c"],
};
/** The hour at which each is at its fullest. Where one stands twice it holds for all the time between. */
const DAY: [number, keyof typeof TIMES][] = [[0, "night"], [4.75, "night"], [6.75, "dawn"], [9, "day"], [15.5, "day"], [18, "evening"], [20, "dusk"], [22, "night"], [24, "night"]];

// Mixed the way the eye does it (OKLab), or blue on its way to orange would go through mud.
type Mix = [number, number, number];
const open = (hex: string): Mix => {
  const [r, g, b] = [1, 3, 5].map((at) => { const v = parseInt(hex.slice(at, at + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
};
const shut = ([L, a, b]: Mix) => {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return `#${[4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
    .map((v) => { const c = Math.max(0, Math.min(1, v)); return Math.round(255 * (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055)).toString(16).padStart(2, "0"); }).join("")}`;
};
const mix = (a: Mix, b: Mix, t: number) => a.map((v, i) => v + (b[i] - v) * t) as Mix;
/** From one colour to another as the hours pass: round by violet and rose, the way the sky goes, and not straight across, where there is only grey. */
const turn = (a: Mix, b: Mix, t: number): Mix => {
  const [L, C, h] = mix([a[0], Math.hypot(a[1], a[2]), Math.atan2(a[2], a[1])], [b[0], Math.hypot(b[1], b[2]), Math.atan2(b[2], b[1])], t);
  return [L, C * Math.cos(h), C * Math.sin(h)];
};
/** One of the inks, `share` of the way along a row of colours. */
const along = (row: Mix[], share: number) => { const at = share * (row.length - 1), i = Math.min(row.length - 2, Math.floor(at)); return mix(row[i], row[i + 1], at - i); };

/** All the inks at an hour of the day, 0 to 24. */
export function inksAt(hour: number) {
  const next = Math.max(1, DAY.findIndex(([from]) => from > hour)), [from, a] = DAY[next - 1], [to, b] = DAY[next], part = (hour - from) / (to - from), t = part * part * (3 - 2 * part);
  const [one, other] = [TIMES[a].map(open), TIMES[b].map(open)];
  return INKS.map((_, i) => { const share = i / (INKS.length - 1); return shut(turn(along(one, share), along(other, share), t)); });
}
