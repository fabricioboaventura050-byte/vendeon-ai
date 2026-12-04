import { NextResponse } from "next/server";

// This route is deliberately closed in the test branch. No prompt is sent
// to an AI provider and no automated reply can be generated here.
export async function POST() {
  return NextResponse.json(
    { error: "Agente de IA desativado no ambiente de testes." },
    { status: 403 }
  );
}

