/*
 * Where the sun, the moon and the big meteor showers stand over a place at a moment, near enough to say whether they are up.
 * The short series from the Astronomical Almanac: good to about a degree for the sun and two for the moon.
 */
const RAD = Math.PI / 180, sin = (d: number) => Math.sin(d * RAD), cos = (d: number) => Math.cos(d * RAD);
const TILT = 23.4397;

const daysAt = (when: Date) => when.getTime() / 86400000 - 10957.5;
const sunAt = (day: number) => { const m = 357.5291 + .98560028 * day; return { along: m + 1.9148 * sin(m) + .02 * sin(2 * m) + 282.9372, off: 0 }; };
const moonAt = (day: number) => ({ along: 218.316 + 13.176396 * day + 6.289 * sin(134.963 + 13.064993 * day), off: 5.128 * sin(93.272 + 13.22935 * day) });

/** How high a point of the sky stands above the horizon, by its right ascension and declination. All in degrees. */
export const heightOf = (across: number, up: number, when: Date, lat: number, lon: number) => {
  const day = daysAt(when), hour = 280.16 + 360.9856235 * day + lon - across;
  return Math.asin(sin(lat) * sin(up) + cos(lat) * cos(up) * cos(hour)) / RAD;
};
/** From a place along the sun's yearly path, and off to its side, to right ascension and declination. */
const placed = ({ along, off }: { along: number; off: number }): [number, number] => [
  Math.atan2(sin(along) * cos(TILT) - Math.tan(off * RAD) * sin(TILT), cos(along)) / RAD,
  Math.asin(sin(off) * cos(TILT) + cos(off) * sin(TILT) * sin(along)) / RAD,
];

/** Showers worth going outside for: how far along the sun is when each is at its height, and the point it falls from. */
const SHOWERS: [name: string, peak: number, across: number, up: number][] = [
  ["Quadrantids", 283.2, 230, 49], ["Eta Aquariids", 45.5, 338, -1], ["Perseids", 140, 48, 58], ["Geminids", 262.2, 112, 33],
];

export function overhead(when: Date, lat: number, lon: number) {
  const day = daysAt(when), sun = sunAt(day), moon = moonAt(day);
  // The sun moves about a degree a day, so this is the night of the peak, or the two nights on either side of a peak by day.
  const shower = SHOWERS.find(([, peak, across, up]) => cos(sun.along - peak) > cos(.7) && heightOf(across, up, when, lat, lon) > 25);
  return {
    sun: heightOf(...placed(sun), when, lat, lon),
    moon: heightOf(...placed(moon), when, lat, lon),
    /** How much of the moon's face is lit, 0 to 1. */
    lit: (1 - cos(moon.off) * cos(moon.along - sun.along)) / 2,
    shower: shower ? shower[0] : null,
  };
}
