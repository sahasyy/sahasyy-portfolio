/*
 * What the opening says first. It goes by the visitor's own clock and, when it is known, the sky over them: it only
 * mentions a moon that is up, or a sun that is out, if there really is one.
 */
export type Weather = "clear" | "fair" | "cloud" | "fog" | "rain" | "storm" | "snow";
export type Sky = {
  weather: Weather | null;
  /** The place's own offset from UTC, in seconds. */
  offset: number | null;
  /** Degrees above the horizon. */
  sun: number; moon: number;
  sinking: boolean;
  lit: number;
};

const FULL = .97, HALF = .35;

/** `forecast` says that the line was drawn from the weather, whose source then has to be named beside it. */
export function greet(now: Date, sky: Sky | null): { hello: string; line: string; forecast: boolean } {
  const hour = now.getHours(), late = hour < 5, morning = !late && hour < 12, afternoon = hour >= 12 && hour < 17;
  const hello = late ? "You're up late." : morning ? "Good morning." : afternoon ? "Good afternoon." : "Good evening.";
  // A place guessed from an address can be wrong. If it keeps different hours from the visitor's clock, go by the clock.
  const here = sky && sky.offset !== null && Math.abs(sky.offset + now.getTimezoneOffset() * 60) <= 3600 ? sky : null;
  const seen = here && under(here, late, morning, afternoon);
  return { hello, line: seen ?? quiet(hour), forecast: Boolean(seen) };
}

function under({ weather, sun, sinking, moon, lit }: Sky, late: boolean, morning: boolean, afternoon: boolean): string | null {
  const dark = sun < -6, moonUp = moon > 6;
  if (weather === "storm") return "Come in, it's loud out there.";
  if (weather === "snow") return late ? "It's snowing, and nobody has walked on it yet." : "It's snowing where you are. Stay a while.";
  if (weather === "rain") return late ? "There's rain on the roof for company." : morning ? "It's raining, so there's no rush." : "Come in out of the rain.";
  if (weather === "fog") return "The world has gone soft at the edges.";
  if (weather === "cloud") {
    if (dark) return moonUp && lit > HALF ? "The moon is behind the clouds, but it's there." : "The clouds have tucked the sky in.";
    return morning ? "Soft skies today. Easy on the eyes." : "The sun is up there somewhere.";
  }
  if (weather !== "clear") return null;
  if (dark) {
    if (!moonUp) return late ? "No moon now, just the stars and you." : morning ? null : "No moon tonight, so the stars go first.";
    if (morning) return "The moon hasn't gone home yet.";
    if (lit < HALF) return "There's a thin moon out, just enough to see by.";
    if (lit > FULL) return late ? "The moon is full, and it stayed up with you." : "The moon is full tonight. Go and look.";
    return late ? "The moon stayed up with you." : "The moonlight got here just before you.";
  }
  if (!sinking && sun < 6) return "The sun is just getting to you.";
  if (sinking && sun < 0) return "The sky is holding on to the last of the light.";
  if (sinking && sun < 8) return "You're just in time for the golden light.";
  return morning ? "The sun found you first." : afternoon ? "It's bright out there. I hope it is in there too." : "There's still some sun left in the day.";
}

/** With nothing known about the sky, nothing is claimed about it. */
function quiet(hour: number) {
  if (hour < 5) return "The quiet hours are the good ones.";
  if (hour < 7) return "You beat most of the world here.";
  if (hour < 12) return "I hope the first cup was a good one.";
  if (hour < 17) return "I hope the day is being kind to you.";
  return "Let the day set itself down.";
}
