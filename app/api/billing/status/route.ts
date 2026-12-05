import { NextResponse } from "next/server";
import { sandboxReady } from "../_shared";

export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json({ ready: sandboxReady(), environment: "sandbox" }, { headers: { "cache-control": "no-store" } });
}
