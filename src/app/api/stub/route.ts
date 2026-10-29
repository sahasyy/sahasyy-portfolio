import { NextResponse, type NextRequest } from "next/server";
import { run } from "../store";

// Shared counters for the visitor stub: each new visitor is issued the next number, and claims are tallied.
// Without a store, every call answers with an empty object and the page falls back to a local serial.
async function one(...command: string[]) {
  const [result] = (await run([command])) ?? [];
  return result === undefined ? null : Number(result ?? 0);
}

export async function GET() {
  try {
    const claimed = await one("GET", "stub:claimed");
    return NextResponse.json(claimed === null ? {} : { claimed });
  } catch {
    return NextResponse.json({});
  }
}

export async function POST(request: NextRequest) {
  try {
    const { action } = await request.json().catch(() => ({ action: null }));
    if (action === "issue") {
      const number = await one("INCR", "stub:issued");
      return NextResponse.json(number === null ? {} : { number });
    }
    if (action === "claim") {
      const claimed = await one("INCR", "stub:claimed");
      return NextResponse.json(claimed === null ? {} : { claimed });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch {
    return NextResponse.json({});
  }
}
