// Shared counters live in an Upstash / Vercel KV Redis store, reached over its REST API. Without one configured,
// development keeps the same commands in memory (so the counters can be tried locally) and production has none.
const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
const development = process.env.NODE_ENV === "development";

export const storeReady = () => Boolean(url && token) || development;

type Entry = { value: string | Map<string, string>; expires: number };
const scope = globalThis as typeof globalThis & { __sahasStore?: Map<string, Entry> };

/** The handful of Redis commands the counters use, against a Map that survives hot reloads. Development only. */
function inMemory([name, key, ...rest]: string[]): unknown {
  const db = scope.__sahasStore ??= new Map<string, Entry>();
  const now = Date.now(), held = db.get(key);
  const entry = held && (!held.expires || held.expires > now) ? held : undefined;
  if (!entry) db.delete(key);
  const value = entry?.value;
  switch (name) {
    case "GET": return typeof value === "string" ? value : null;
    case "INCR": { const next = Number(value ?? 0) + 1; db.set(key, { value: String(next), expires: entry?.expires ?? 0 }); return next; }
    case "SET": {
      if (rest.includes("NX") && entry) return null;
      const ex = rest.indexOf("EX");
      db.set(key, { value: rest[0], expires: ex > 0 ? now + Number(rest[ex + 1]) * 1000 : 0 });
      return rest.includes("GET") ? (typeof value === "string" ? value : null) : "OK";
    }
    case "HINCRBY": {
      const map = value instanceof Map ? value : new Map<string, string>();
      const next = Number(map.get(rest[0]) ?? 0) + Number(rest[1]);
      map.set(rest[0], String(next));
      db.set(key, { value: map, expires: entry?.expires ?? 0 });
      return next;
    }
    case "HGETALL": return value instanceof Map ? [...value].flat() : [];
    case "EXPIRE": if (entry) entry.expires = now + Number(rest[0]) * 1000; return entry ? 1 : 0;
    default: return null;
  }
}

/** Runs every command in one round trip and returns each result in order, or null when there is no store. */
export async function run(commands: (string | number)[][]): Promise<unknown[] | null> {
  const text = commands.map((command) => command.map(String));
  if (url && token) {
    const response = await fetch(`${url}/pipeline`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(text), cache: "no-store" });
    if (!response.ok) return null;
    const answers: { result?: unknown }[] = await response.json();
    return answers.map((answer) => answer.result ?? null);
  }
  return development ? text.map(inMemory) : null;
}

/** HGETALL's flat [field, value, …] reply as pairs with numeric counts. */
export const counts = (reply: unknown): [string, number][] => {
  const flat = Array.isArray(reply) ? reply.map(String) : [];
  const pairs: [string, number][] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) pairs.push([flat[i], Number(flat[i + 1]) || 0]);
  return pairs;
};
