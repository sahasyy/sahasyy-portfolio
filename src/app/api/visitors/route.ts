import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { GRID, project } from "../../world-grid";
import { placeOf, type Place } from "../place";
import { counts, run, storeReady } from "../store";

/*
 * Who has been here: a count of visits by country, city and map cell, all time and over the last day. Only those
 * tallies and the last visitor's city are kept: no addresses, no identifiers, nothing that follows a person.
 */
const HOUR = 3_600_000, KEEP_HOURS = 25 * 3600, TOP = 10;
// Vercel's edge may hold the tallies for half a minute; browsers always ask again, so a new count shows on reload.
const CACHE = { "Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "max-age=30, stale-while-revalidate=120" };
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch/i;

const cellOf = ({ lat, lon }: Place) => {
  if (lat === null || lon === null) return null;
  const { x, y } = project(lat, lon), col = Math.floor(x), row = Math.floor(y);
  return col >= 0 && col < GRID.cols && row >= 0 && row < GRID.rows ? `${col},${row}` : null;
};
const you = (place: Place) => ({ city: place.city, country: place.country, cell: cellOf(place) });

/** Counts this visit. `count: false` (already counted this session, or a privacy signal) only reports where you are. */
export async function POST(request: NextRequest) {
  if (!storeReady()) return NextResponse.json({ available: false });
  const { count = true } = await request.json().catch(() => ({}));
  const place = await placeOf(request);
  if (!count || BOT.test(request.headers.get("user-agent") ?? "")) return NextResponse.json({ available: true, you: you(place) });
  try {
    // A reload, or a second tab, shouldn't count twice. A day-salted hash of the network address is held for half an
    // hour to notice that; it can't be turned back into an address, and nothing is stored alongside it.
    const address = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || request.headers.get("x-real-ip") || "";
    if (address) {
      const day = new Date().toISOString().slice(0, 10);
      const seen = createHash("sha256").update(`${process.env.VISITOR_SALT ?? "sahassharma.com"}:${day}:${address}`).digest("hex").slice(0, 24);
      const [fresh] = (await run([["SET", `v:seen:${seen}`, "1", "NX", "EX", 1800]])) ?? [];
      if (fresh !== "OK") return NextResponse.json({ available: true, you: you(place) });
    }
    const hour = `v:h:${Math.floor(Date.now() / HOUR)}`, cell = cellOf(place);
    const tally = (name: string, field: string | null) => field ? [["HINCRBY", `v:${name}`, field, 1], ["HINCRBY", `${hour}:${name}`, field, 1], ["EXPIRE", `${hour}:${name}`, KEEP_HOURS]] : [];
    const last = place.city ? JSON.stringify({ city: place.city, country: place.country, at: Date.now() }) : null;
    const replies = await run([
      ["INCR", "v:total"], ["INCR", `${hour}:total`], ["EXPIRE", `${hour}:total`, KEEP_HOURS],
      ...tally("countries", place.country), ...tally("cities", place.city ? `${place.city}|${place.country ?? ""}` : null), ...tally("cells", cell),
      // Swap in this visitor and hand back the one before, so "last visitor" is never just yourself.
      ...(last ? [["SET", "v:last", last, "GET"]] : [["GET", "v:last"]]),
    ]);
    const previous = typeof replies?.at(-1) === "string" ? JSON.parse(replies.at(-1) as string) : null;
    return NextResponse.json({ available: true, you: you(place), visit: Number(replies?.[0]) || null, previous });
  } catch {
    return NextResponse.json({ available: true, you: you(place) });
  }
}

const top = (pairs: [string, number][]) => pairs.sort((a, b) => b[1] - a[1]).slice(0, TOP);
const merge = (replies: unknown[]) => {
  const totals = new Map<string, number>();
  replies.forEach((reply) => counts(reply).forEach(([field, value]) => totals.set(field, (totals.get(field) ?? 0) + value)));
  return [...totals];
};

/** The tallies for `?range=all` (the default) or `?range=day`, the last 24 hours. */
export async function GET(request: NextRequest) {
  if (!storeReady()) return NextResponse.json({ available: false });
  const day = request.nextUrl.searchParams.get("range") === "day";
  try {
    let total: number, countries: [string, number][], cities: [string, number][], cells: [string, number][], last: unknown;
    if (day) {
      const now = Math.floor(Date.now() / HOUR), hours = Array.from({ length: 24 }, (_, i) => `v:h:${now - i}`);
      const replies = await run([...hours.flatMap((hour) => [["GET", `${hour}:total`], ["HGETALL", `${hour}:countries`], ["HGETALL", `${hour}:cities`], ["HGETALL", `${hour}:cells`]]), ["GET", "v:last"]]) ?? [];
      const column = (offset: number) => hours.map((_, i) => replies[i * 4 + offset]);
      total = column(0).reduce<number>((sum, value) => sum + (Number(value) || 0), 0);
      countries = merge(column(1)); cities = merge(column(2)); cells = merge(column(3)); last = replies.at(-1);
    } else {
      const replies = await run([["GET", "v:total"], ["HGETALL", "v:countries"], ["HGETALL", "v:cities"], ["HGETALL", "v:cells"], ["GET", "v:last"]]) ?? [];
      total = Number(replies[0]) || 0; countries = counts(replies[1]); cities = counts(replies[2]); cells = counts(replies[3]); last = replies[4];
    }
    const lastVisitor = typeof last === "string" ? JSON.parse(last) : null;
    return NextResponse.json({
      available: true, range: day ? "day" : "all", total,
      nations: countries.length, places: cities.length,
      countries: top(countries).map(([code, value]) => ({ code, count: value })),
      cities: top(cities).map(([key, value]) => { const [city, country] = key.split("|"); return { city, country, count: value }; }),
      cells: cells.map(([key, value]) => { const [x, y] = key.split(",").map(Number); return { x, y, count: value }; }),
      last: lastVisitor && (!day || Date.now() - lastVisitor.at < 86_400_000) ? lastVisitor : null,
    }, { headers: CACHE });
  } catch {
    return NextResponse.json({ available: false });
  }
}
