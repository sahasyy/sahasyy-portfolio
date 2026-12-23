/*
 * Where the sun and the moon stand over a place at a moment, near enough to say whether they are up. The short series
 * from the Astronomical Almanac: good to about a degree for the sun and two for the moon.
 */
const RAD = Math.PI / 180, sin = (d: number) => Math.sin(d * RAD), cos = (d: number) => Math.cos(d * RAD);
const TILT = 23.4397;

const sunAt = (day: number) => { const m = 357.5291 + .98560028 * day; return { along: m + 1.9148 * sin(m) + .02 * sin(2 * m) + 282.9372, off: 0 }; };
const moonAt = (day: number) => ({ along: 218.316 + 13.176396 * day + 6.289 * sin(134.963 + 13.064993 * day), off: 5.128 * sin(93.272 + 13.22935 * day) });

/** How high something on the ecliptic stands above the horizon, in degrees. */
const height = ({ along, off }: { along: number; off: number }, day: number, lat: number, lon: number) => {
  const up = Math.asin(sin(off) * cos(TILT) + cos(off) * sin(TILT) * sin(along)) / RAD;
  const across = Math.atan2(sin(along) * cos(TILT) - Math.tan(off * RAD) * sin(TILT), cos(along)) / RAD;
  const hour = 280.16 + 360.9856235 * day + lon - across;
  return Math.asin(sin(lat) * sin(up) + cos(lat) * cos(up) * cos(hour)) / RAD;
};

export function overhead(when: Date, lat: number, lon: number) {
  const day = when.getTime() / 86400000 - 10957.5, soon = day + 10 / 1440, sun = sunAt(day), moon = moonAt(day);
  return {
    sun: height(sun, day, lat, lon),
    sinking: height(sunAt(soon), soon, lat, lon) < height(sun, day, lat, lon),
    moon: height(moon, day, lat, lon),
    /** How much of the moon's face is lit, 0 to 1. */
    lit: (1 - cos(moon.off) * cos(moon.along - sun.along)) / 2,
  };
}
