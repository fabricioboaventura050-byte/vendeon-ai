import { NextResponse } from "next/server";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { getIntelligenceAuth } from "../../_auth";
import { detectKnowledgeDocumentType, MAX_KNOWLEDGE_FILE_BYTES, MAX_KNOWLEDGE_TEXT_CHARS, sanitizeDocumentName } from "../../../../../lib/intelligence/documents.mjs";

export const runtime = "nodejs";
export const maxDuration = 20;
const MAX_PDF_PAGES = 50;

export async function POST(request: Request) {
  const auth = await getIntelligenceAuth(request);
  if (!auth) return NextResponse.json({ error: "Sessão inválida. Entre novamente." }, { status: 401 });
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_KNOWLEDGE_FILE_BYTES + 128 * 1024) {
    return NextResponse.json({ error: "O envio excede o limite de 4 MB." }, { status: 413 });
  }
  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ error: "Não foi possível ler o formulário do documento." }, { status: 400 }); }
  const organizationId = String(form.get("organizationId") || "");
  const file = form.get("file");
  if (!organizationId || !(file instanceof File)) return NextResponse.json({ error: "Arquivo ou empresa ausente." }, { status: 400 });
  if (file.size < 1 || file.size > MAX_KNOWLEDGE_FILE_BYTES) return NextResponse.json({ error: "Envie um arquivo de até 4 MB." }, { status: 413 });
  const { data: membership } = await auth.client.from("organization_members").select("role").eq("organization_id", organizationId).eq("user_id", auth.userId).maybeSingle();
  if (!membership || !["owner", "admin"].includes(membership.role)) return NextResponse.json({ error: "Somente administradores podem importar documentos." }, { status: 403 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const documentType = detectKnowledgeDocumentType(file.name, file.type, bytes);
  if (!documentType) return NextResponse.json({ error: "O conteúdo não corresponde a um PDF ou TXT válido." }, { status: 415 });
  const safeName = sanitizeDocumentName(file.name);
  let content = "";
  if (documentType === "text/plain") {
    try { content = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch { return NextResponse.json({ error: "O arquivo TXT precisa estar codificado em UTF-8." }, { status: 422 }); }
  } else {
    let loading: ReturnType<typeof getDocument> | undefined;
    try {
      loading = getDocument({ data: bytes, useSystemFonts: true, stopAtErrors: true });
      const document = await loading.promise;
      if (document.numPages > MAX_PDF_PAGES) return NextResponse.json({ error: `O PDF pode ter no máximo ${MAX_PDF_PAGES} páginas.` }, { status: 413 });
      const pages: string[] = [];
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
        const page = await document.getPage(pageNumber);
        const text = await page.getTextContent();
        pages.push(text.items.map((item) => "str" in item ? item.str : "").join(" "));
        if (pages.join("\n").length > MAX_KNOWLEDGE_TEXT_CHARS) break;
      }
      content = pages.join("\n");
    } catch {
      return NextResponse.json({ error: "Não foi possível ler este PDF. Use um PDF com texto selecionável." }, { status: 422 });
    } finally {
      await loading?.destroy().catch(() => undefined);
    }
  }
  content = content.replace(/\u0000/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_KNOWLEDGE_TEXT_CHARS);
  if (content.length < 10) return NextResponse.json({ error: "O documento não contém texto suficiente para importar." }, { status: 422 });
  const { data, error } = await auth.client.from("intelligence_knowledge_entries").insert({
    organization_id: organizationId, entry_type: "document", title: safeName.slice(0, 200), content,
    source_name: safeName, created_by: auth.userId,
  }).select("id,title,entry_type,created_at").single();
  if (error) return NextResponse.json({ error: "Falha ao salvar o documento na base desta empresa." }, { status: 500 });
  const { error: auditError } = await auth.client.rpc("record_intelligence_audit_event", {
    p_organization_id: organizationId, p_actor_id: auth.userId, p_action: "knowledge.document_imported", p_resource_type: "knowledge", p_resource_id: data.id,
    p_metadata: { fileName: safeName, characterCount: content.length },
  });
  if (auditError) {
    await auth.client.from("intelligence_knowledge_entries").delete().eq("organization_id", organizationId).eq("id", data.id);
    return NextResponse.json({ error: "Não foi possível registrar a auditoria do documento." }, { status: 500 });
  }
  return NextResponse.json({ entry: data, characterCount: content.length });
}
