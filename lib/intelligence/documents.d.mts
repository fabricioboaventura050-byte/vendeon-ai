export const MAX_KNOWLEDGE_FILE_BYTES: number;
export const MAX_KNOWLEDGE_TEXT_CHARS: number;
export function sanitizeDocumentName(value?: string): string;
export function detectKnowledgeDocumentType(fileName: string, contentType: string, bytes: Uint8Array | ArrayBuffer): "text/plain" | "application/pdf" | null;
export function isUntrustedInstruction(text?: string): boolean;
