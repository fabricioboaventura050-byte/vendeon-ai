import { NextResponse } from "next/server";

// Real outbound messaging is intentionally disabled in this test branch.
export async function POST() {
  return NextResponse.json({ success: false, error: "Envio real desativado no ambiente de testes." }, { status: 403 });
}
