import { NextResponse, type NextRequest } from "next/server";
import { placeOf } from "../place";

// The visitor's own city, for their stub only. Read from the host's geolocation headers and never stored.
export async function GET(request: NextRequest) {
  const { city, country } = await placeOf(request);
  return NextResponse.json(city || country ? { city, country } : {}, { headers: { "Cache-Control": "private, no-store" } });
}
