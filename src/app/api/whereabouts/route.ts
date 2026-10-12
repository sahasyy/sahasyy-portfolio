import { NextResponse, type NextRequest } from "next/server";

// The visitor's own city, for their stub only. Read from the host's geolocation headers and never stored.
export function GET(request: NextRequest) {
  const decode = (value: string | null) => { try { return value ? decodeURIComponent(value) : null; } catch { return value; } };
  const city = decode(request.headers.get("x-vercel-ip-city"));
  const country = request.headers.get("x-vercel-ip-country");
  return NextResponse.json(city || country ? { city, country } : {}, { headers: { "Cache-Control": "private, no-store" } });
}
