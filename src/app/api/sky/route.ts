import { NextResponse, type NextRequest } from "next/server";
import type { Sky, Weather } from "../../greeting";
import { overhead } from "../../sky";
import { placeOf } from "../place";

// What the sky over the visitor is doing, for the greeting in the opening. Their place is read from the host's
// geolocation headers, rounded to about ten kilometres before anyone else is asked, and never stored or sent back.

/** World Meteorological Organization weather codes, as far as a greeting cares. Broken cloud is left as "fair". */
const kind = (code: number): Weather =>
  code <= 1 ? "clear" : code === 2 ? "fair" : code === 3 ? "cloud" : code <= 48 ? "fog" : code >= 95 ? "storm"
    : (code >= 71 && code <= 77) || code === 85 || code === 86 ? "snow" : "rain";

/** Weather data by Open-Meteo.com, under CC BY 4.0. Asked at most once a quarter of an hour for the same spot. */
async function weatherAt(lat: number, lon: number): Promise<Pick<Sky, "weather" | "offset">> {
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&current=weather_code&timezone=auto`, { signal: AbortSignal.timeout(3000), next: { revalidate: 900 } });
    if (!response.ok) return { weather: null, offset: null };
    const answer = await response.json(), code = answer.current?.weather_code, offset = answer.utc_offset_seconds;
    return { weather: typeof code === "number" ? kind(code) : null, offset: typeof offset === "number" ? offset : null };
  } catch {
    return { weather: null, offset: null };
  }
}

export async function GET(request: NextRequest) {
  const { lat, lon } = await placeOf(request);
  const sky: Sky | null = lat === null || lon === null ? null : { ...await weatherAt(lat, lon), ...overhead(new Date(), lat, lon) };
  return NextResponse.json(sky, { headers: { "Cache-Control": "private, no-store" } });
}
