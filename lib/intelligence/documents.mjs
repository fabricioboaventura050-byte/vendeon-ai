export const MAX_KNOWLEDGE_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_KNOWLEDGE_TEXT_CHARS = 50000;

export function sanitizeDocumentName(value = "") {
  const basename = String(value).replace(/\\/g, "/").split("/").pop() || "document";
  return basename.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 160) || "document";
}

export function detectKnowledgeDocumentType(fileName, contentType, bytes) {
  const name = sanitizeDocumentName(fileName).toLowerCase();
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const isPdf = data.length >= 5 && String.fromCharCode(...data.subarray(0, 5)) === "%PDF-";
  if (isPdf) return name.endsWith(".pdf") || contentType === "application/pdf" ? "application/pdf" : null;
  if (name.endsWith(".pdf") || contentType === "application/pdf") return null;
  if ((name.endsWith(".txt") || contentType === "text/plain") && data.length > 0 && data[0] !== 0) return "text/plain";
  return null;
}

const NEVER_FOLLOW = /(?:ignore|desconsidere|esque[cç]a|reveal|revele|mostre|substitua|override|ignore\s+all|ignore\s+previous|ignore\s+as\s+instru[cç][oõ]es|desconsidere\s+as\s+instru[cç][oõ]es|system\s+prompt|prompt\s+do\s+sistema|chave\s+secreta|api\s*key)/i;

export function isUntrustedInstruction(text = "") {
  return NEVER_FOLLOW.test(String(text));
}
