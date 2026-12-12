export function resolveGraphVersion(version?: string): string;
export function verifyMetaSignature(rawBody: string, signature: string, appSecret: string): boolean;
export function normalizeStatus(current: string, next: string): boolean;
export function buildMessagePayload(input: { to: string; type: string; text?: string; media?: Record<string, unknown>; template?: Record<string, unknown> }): Record<string, unknown>;
export function requestGraph(path: string, token: string, options?: {version?: string; init?: RequestInit; fetchImpl?: typeof fetch}): Promise<Record<string, unknown>>;
export function extractWebhookChanges(payload: Record<string, unknown>): Array<{phoneNumberId: string; value: Record<string, unknown>}>;

export function parseEmbeddedSignupMessage(origin: string, rawData: unknown): {
  event: string;
  phoneNumberId: string | null;
  businessAccountId: string | null;
  isCoexistence: boolean;
  businessId: string | null;
} | null;
