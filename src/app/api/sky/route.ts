import { NextResponse, type NextRequest } from "next/server";
import type { Sky, Weather } from "../../greeting";
import { heightOf, overhead } from "../../sky";
import { placeOf } from "../place";

// What the sky over the visitor is doing, for the greeting in the opening. Their place is read from the host's
// geolocation headers, rounded before anyone else is asked, and never stored or sent back.

/** World Meteorological Organization weather codes, as far as a greeting cares: ordinary cloud and rain are all one. */
const kind = (code: number): Weather =>
  code <= 2 ? "clear" : code >= 95 ? "storm" : (code >= 71 && code <= 77) || code === 85 || code === 86 ? "snow"
    : code === 65 || code === 67 || code === 82 ? "pour" : code === 45 || code === 48 ? "fog" : "dull";

/** An answer, kept for `seconds` so that the same thing is not asked again, or null if none comes in time. */
async function ask(url: string, seconds: number) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000), next: { revalidate: seconds } });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/** Weather data by Open-Meteo.com, under CC BY 4.0. Asked for a spot about ten kilometres wide. */
async function weatherAt(lat: number, lon: number): Promise<Pick<Sky, "weather" | "offset">> {
  const answer = await ask(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&current=weather_code&timezone=auto`, 900);
  const code = answer?.current?.weather_code, offset = answer?.utc_offset_seconds;
  return { weather: typeof code === "number" ? kind(code) : null, offset: typeof offset === "number" ? offset : null };
}

/** As faint as a comet may be and still be seen without anything to look through. */
const FAINTEST = 4;
const HALF_DAY = 43200;
const degrees = (text: string) => { const [whole, minutes = 0, seconds = 0] = text.replace("-", "").split(":").map(Number); return (text.startsWith("-") ? -1 : 1) * (whole + minutes / 60 + seconds / 3600); };
type Comet = { comet_fullname: string; magnitude: number; best_ra: string; best_dec: string };

/**
 * The brightest comet up right now, if there is one to see. Comet data by the COBS Comet Observation Database, under CC BY-NC-SA
 * 4.0. Most years there is none, and that much can be asked without a place; only if there is one is the place given, to the degree.
 */
async function cometOver(now: Date, lat: number, lon: number): Promise<string | null> {
  const known = await ask(`https://cobs.si/api/comet_list.api?is-observed=1&cur-mag=${FAINTEST}`, HALF_DAY);
  if (!known?.objects?.length) return null;
  const list: Comet[] | undefined = (await ask(`https://cobs.si/api/planner.api?lat=${Math.round(lat)}&long=${Math.round(lon)}&alt=0&date=${now.toISOString().slice(0, 10)}&lim_mag=${FAINTEST}&filter=1`, HALF_DAY))?.comet_list;
  const up = list?.filter(({ best_ra, best_dec }) => heightOf(degrees(best_ra) * 15, degrees(best_dec), now, lat, lon) > 10).sort((a, b) => a.magnitude - b.magnitude)[0]?.comet_fullname;
  // "C/2025 A6 (Lemmon)" and "13P/Olbers" are both written with the name last.
  return up ? /\(([^)]+)\)/.exec(up)?.[1] ?? up.split("/").pop()! : null;
}

export async function GET(request: NextRequest) {
  const { lat, lon } = await placeOf(request), now = new Date();
  let sky: Sky | null = null;
  if (lat !== null && lon !== null) {
    const [weather, comet] = await Promise.all([weatherAt(lat, lon), cometOver(now, lat, lon)]);
    sky = { ...weather, ...overhead(now, lat, lon), comet };
  }
  return NextResponse.json(sky, { headers: { "Cache-Control": "private, no-store" } });
}
