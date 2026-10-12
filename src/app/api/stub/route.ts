import { NextResponse, type NextRequest } from "next/server";

// Optional shared counters for the visitor stub, kept in an Upstash / Vercel KV Redis store.
// Without one configured, every call answers with an empty object and the page falls back to local numbering.
const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(...command: string[]): Promise<number | null> {
  if (!url || !token) return null;
  const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(command), cache: "no-store" });
  if (!response.ok) return null;
  const { result } = await response.json();
  return result === null ? 0 : Number(result);
}

export async function GET() {
  try {
    const claimed = await redis("GET", "stub:claimed");
    return NextResponse.json(claimed === null ? {} : { claimed });
  } catch {
    return NextResponse.json({});
  }
}

export async function POST(request: NextRequest) {
  try {
    const { action } = await request.json().catch(() => ({ action: null }));
    if (action === "issue") {
      const number = await redis("INCR", "stub:issued");
      return NextResponse.json(number === null ? {} : { number });
    }
    if (action === "claim") {
      const claimed = await redis("INCR", "stub:claimed");
      return NextResponse.json(claimed === null ? {} : { claimed });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch {
    return NextResponse.json({});
  }
}
