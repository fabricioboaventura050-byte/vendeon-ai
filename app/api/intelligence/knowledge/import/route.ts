import { NextResponse } from "next/server";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { getIntelligenceAuth } from "../../_auth";

export const runtime = "nodejs";
export const maxDuration = 20;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TEXT_CHARS = 50000;

export async function POST(request: Request) {
  const auth = await getIntelligenceAuth(request);
  if (!auth) return NextResponse.json({ error: "Sessão inválida. Entre novamente." }, { status: 401 });
  const form = await request.formData();
  const organizationId = String(form.get("organizationId") || "");
  const file = form.get("file");
  if (!organizationId || !(file instanceof File)) return NextResponse.json({ error: "Arquivo ou empresa ausente." }, { status: 400 });
  if (file.size < 1 || file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "Envie um arquivo de até 5 MB." }, { status: 413 });
  const { data: membership } = await auth.client.from("organization_members").select("role").eq("organization_id", organizationId).eq("user_id", auth.userId).maybeSingle();
  if (!membership || !["owner", "admin"].includes(membership.role)) return NextResponse.json({ error: "Somente administradores podem importar documentos." }, { status: 403 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  let content = "";
  if (file.type === "text/plain" || file.name.toLowerCase().endsWith(".txt")) {
    content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } else if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    try {
      const document = await getDocument({ data: bytes, useSystemFonts: true }).promise;
      const pages: string[] = [];
      for (let pageNumber = 1; pageNumber <= Math.min(document.numPages, 100); pageNumber++) {
        const page = await document.getPage(pageNumber);
        const text = await page.getTextContent();
        pages.push(text.items.map((item) => "str" in item ? item.str : "").join(" "));
        if (pages.join("\n").length > MAX_TEXT_CHARS) break;
      }
      content = pages.join("\n");
    } catch {
      return NextResponse.json({ error: "Não foi possível ler este PDF. Use um PDF com texto selecionável." }, { status: 422 });
    }
  } else return NextResponse.json({ error: "Formato não aceito. Envie PDF ou TXT." }, { status: 415 });
  content = content.replace(/\u0000/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT_CHARS);
  if (content.length < 10) return NextResponse.json({ error: "O documento não contém texto suficiente para importar." }, { status: 422 });
  const { data, error } = await auth.client.from("intelligence_knowledge_entries").insert({
    organization_id: organizationId, entry_type: "document", title: file.name.slice(0, 200), content,
    source_name: file.name.slice(0, 200), created_by: auth.userId,
  }).select("id,title,entry_type,created_at").single();
  if (error) return NextResponse.json({ error: "Falha ao salvar o documento na base desta empresa." }, { status: 500 });
  await auth.client.from("intelligence_audit_events").insert({ organization_id: organizationId, actor_id: auth.userId, action: "knowledge.document_imported", resource_type: "knowledge", resource_id: data.id, metadata: { fileName: file.name.slice(0, 200), characterCount: content.length } });
  return NextResponse.json({ entry: data, characterCount: content.length });
}
