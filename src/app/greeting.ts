/*
 * What the opening says first: hello by the visitor's own clock, and then one line. If something is going on in the sky over
 * them that is worth looking up for, the line is about that, and only if it really is there. The rest of the time it is a
 * short thought for the hour, a different one from visit to visit.
 */
export type Weather = "clear" | "dull" | "fog" | "pour" | "snow" | "storm";
export type Sky = {
  weather: Weather | null;
  /** The place's own offset from UTC, in seconds. */
  offset: number | null;
  /** Degrees above the horizon, and how much of the moon's face is lit, 0 to 1. */
  sun: number; moon: number; lit: number;
  /** A great meteor shower or a bright comet, by name, if one is up. */
  shower: string | null; comet: string | null;
};
/** Whose data a line was drawn from, which then has to be named beside it. */
type Source = "weather" | "comet";
type Part = "late" | "dawn" | "morning" | "afternoon" | "evening";

const HELLO: Record<Part, string> = { late: "You're up late.", dawn: "Good morning.", morning: "Good morning.", afternoon: "Good afternoon.", evening: "Good evening." };
const THOUGHTS: Record<Part, string[]> = {
  late: ["Only the owls and the dreamers are up.", "The best thoughts keep odd hours.", "Some ideas only come out in the dark.", "The world is quiet. Think as far as you like."],
  dawn: ["The day hasn't been touched yet.", "You're here before the noise.", "May today be lighter than you expect.", "Everything is still possible at this hour."],
  morning: ["I hope today is one of the bright ones.", "May something small delight you today.", "The day is yours. Take the scenic way.", "Go gently. The good parts take their time."],
  afternoon: ["There's still time for today to surprise you.", "I hope the day is being gentle with you.", "Take a breath. The day can wait for you.", "Something in today is worth keeping."],
  evening: ["You carried today far enough. Set it down.", "Whatever today was, it's softer now.", "The day did its best, and so did you.", "Leave the door open for a good idea tonight."],
};
const FULL = .97, HALF = .5, THIN = .3, NEW = .03;

/** `luck` is from 0 to 1, and picks the thought: the same luck gives the same one. */
export function greet(now: Date, sky: Sky | null, luck: number): { hello: string; line: string; from: Source | null } {
  const hour = now.getHours(), part: Part = hour < 5 ? "late" : hour < 8 ? "dawn" : hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  // A place guessed from an address can be wrong. If it keeps different hours from the visitor's clock, leave its sky out of it.
  const here = sky && sky.offset !== null && Math.abs(sky.offset + now.getTimezoneOffset() * 60) <= 3600 ? sky : null;
  const [line, from] = (here && sight(here, part)) ?? [THOUGHTS[part][Math.floor(luck * THOUGHTS[part].length)], null];
  return { hello: HELLO[part], line, from };
}

/** What there is to see, if it is anything much. An ordinary day or a plain dark night is not. */
function sight({ weather, sun, moon, lit, shower, comet }: Sky, part: Part): [string, Source] | null {
  const late = part === "late", night = late || part === "evening";
  if (weather === "storm") return ["Come in, it's loud out there.", "weather"];
  if (weather === "snow") return [late ? "It's snowing, and nobody has walked on it yet." : "It's snowing where you are. Stay a while.", "weather"];
  if (weather === "pour") return [late ? "Hear that rain? It's keeping you company." : "It's pouring out there. Come in and stay a while.", "weather"];
  if (weather === "fog") return ["The world has gone soft at the edges.", "weather"];
  // For the rest it has to be dark, and the sky open.
  if (weather !== "clear" || sun > -6) return null;
  const moonUp = moon > 6 && lit > NEW;
  if (comet && sun < -12) return [night ? `Comet ${comet} is out tonight. Go and look up.` : `Comet ${comet} is still out. Go and look up.`, "comet"];
  if (shower && sun < -12 && !(moonUp && lit > HALF)) return [night ? `The ${shower} are falling tonight. Keep a wish ready.` : `The ${shower} are still falling. Keep a wish ready.`, "weather"];
  if (!moonUp) return null;
  if (lit > FULL) return [late ? "The moon is full, and it stayed up with you." : night ? "The moon is full tonight. Go and look." : "The moon is full, and it waited for you.", "weather"];
  if (lit < THIN) return ["There's a thin moon out, like a door left ajar.", "weather"];
  return [late ? "The moon is up too. You're in good company." : night ? "The moon got here just before you." : "The moon hasn't gone home yet.", "weather"];
}
