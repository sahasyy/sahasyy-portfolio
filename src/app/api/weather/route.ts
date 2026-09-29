import { NextResponse } from "next/server";

// Dallas, TX. Open-Meteo needs no key; the response is cached for 15 minutes.
const FORECAST = "https://api.open-meteo.com/v1/forecast?latitude=32.78&longitude=-96.80&current=temperature_2m,weather_code,is_day&temperature_unit=fahrenheit&timezone=America%2FChicago";

type Sky = "clear" | "cloudy" | "fog" | "rain" | "snow" | "storm";

// WMO weather interpretation codes, folded into the few icons the header draws.
function skyFor(code: number): Sky {
  if (code <= 1) return "clear";
  if (code <= 3) return "cloudy";
  if (code <= 48) return "fog";
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  return "rain";
}

export async function GET() {
  try {
    const response = await fetch(FORECAST, { next: { revalidate: 900 } });
    if (!response.ok) return NextResponse.json(null);
    const data = await response.json();
    const current = data?.current;
    if (typeof current?.temperature_2m !== "number") return NextResponse.json(null);
    return NextResponse.json({ temperature: Math.round(current.temperature_2m), sky: skyFor(current.weather_code), day: current.is_day === 1 });
  } catch {
    return NextResponse.json(null);
  }
}
