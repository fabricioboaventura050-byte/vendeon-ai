import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Liveness only. It intentionally reports no environment, account, database,
// deployment, credential, or internal dependency details.
export function GET() {
  return NextResponse.json(
    { status: "ok", checkedAt: new Date().toISOString() },
    { status: 200, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } },
  );
}
