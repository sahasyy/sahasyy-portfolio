import type { NextRequest } from "next/server";

export type Place = { city: string | null; country: string | null; lat: number | null; lon: number | null };
const nowhere: Place = { city: null, country: null, lat: null, lon: null };

// Local development has no host location headers, so ask a lookup service where this machine is — its own IP,
// nobody else's — so everything that uses a location can be checked end to end. Production never makes this call.
async function developmentPlace(): Promise<Place> {
  try {
    const response = await fetch("https://ipwho.is/?fields=success,city,country_code,latitude,longitude", { signal: AbortSignal.timeout(2500), next: { revalidate: 3600 } });
    if (!response.ok) return nowhere;
    const answer = await response.json();
    if (!answer.success || typeof answer.city !== "string") return nowhere;
    const lat = Number(answer.latitude), lon = Number(answer.longitude);
    return { city: answer.city, country: typeof answer.country_code === "string" ? answer.country_code : null, lat: Number.isFinite(lat) ? lat : null, lon: Number.isFinite(lon) ? lon : null };
  } catch {
    return nowhere;
  }
}

/** Where a request comes from, at city level, from the host's geolocation headers. Never stored against anyone. */
export async function placeOf(request: NextRequest): Promise<Place> {
  const header = (name: string) => {
    const value = request.headers.get(name);
    try { return value ? decodeURIComponent(value) : null; } catch { return value; }
  };
  const city = header("x-vercel-ip-city"), country = header("x-vercel-ip-country");
  if (!city && !country) return process.env.NODE_ENV === "development" ? developmentPlace() : nowhere;
  const coordinate = (name: string) => { const value = header(name); return value === null || !Number.isFinite(Number(value)) ? null : Number(value); };
  return { city, country, lat: coordinate("x-vercel-ip-latitude"), lon: coordinate("x-vercel-ip-longitude") };
}
