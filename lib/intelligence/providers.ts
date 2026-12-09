import "server-only";
import OpenAI from "openai";
import { buildOpenAIResponsesPayload, getOpenAIExecutionConfig } from "./core.mjs";

export type ModelMessage = { role: "system" | "user" | "assistant"; content: string };
export type ModelRequest = { model: string; messages: ModelMessage[]; maxOutputTokens: number };
export type ModelResponse = { text: string; inputTokens: number; outputTokens: number; provider: string; model: string };
export type ProviderCallOptions = { signal?: AbortSignal; reservationId?: string; timeoutMs?: number };

export interface IntelligenceProvider {
  complete(request: ModelRequest, options?: ProviderCallOptions): Promise<ModelResponse>;
}

/** Official Responses API adapter. Construction performs no request; the guarded executor owns the call. */
export class OpenAIResponsesProvider implements IntelligenceProvider {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(config: { apiKey: string; model: string; timeoutMs?: number }) {
    if (!config.apiKey || config.apiKey.length < 20 || /\s/.test(config.apiKey)) throw new Error("OpenAI API key is missing or invalid.");
    if (!/^[a-z0-9][a-z0-9._-]{1,99}$/i.test(config.model)) throw new Error("OpenAI model is missing or invalid.");
    this.model = config.model;
    this.client = new OpenAI({ apiKey: config.apiKey, timeout: config.timeoutMs ?? 15000, maxRetries: 0 });
  }

  async complete(request: ModelRequest, options: ProviderCallOptions = {}): Promise<ModelResponse> {
    if (!options.reservationId) throw new Error("A successful usage reservation is required before provider execution.");
    if (request.model !== this.model) throw new Error("Request model does not match the configured OpenAI model.");
    const payload = buildOpenAIResponsesPayload(request);
    const response = await this.client.responses.create(payload, {
      signal: options.signal,
      timeout: options.timeoutMs ?? 15000,
      maxRetries: 0,
    });
    return {
      text: response.output_text,
      inputTokens: response.usage?.input_tokens ?? -1,
      outputTokens: response.usage?.output_tokens ?? -1,
      provider: "openai",
      model: response.model,
    };
  }
}

/** Creates a client only when the strict feature flag and server-side credentials are valid. */
export function createConfiguredOpenAIProvider(env: Record<string, string | undefined> = process.env): OpenAIResponsesProvider | null {
  const config = getOpenAIExecutionConfig(env);
  if (!config.enabled) return null;
  return new OpenAIResponsesProvider({ apiKey: config.apiKey, model: config.model, timeoutMs: config.timeoutMs });
}
