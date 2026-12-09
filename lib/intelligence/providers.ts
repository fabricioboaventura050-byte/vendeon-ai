export type ModelMessage = { role: "system" | "user" | "assistant"; content: string };
export type ModelRequest = { model: string; messages: ModelMessage[]; maxOutputTokens: number };
export type ModelResponse = { text: string; inputTokens: number; outputTokens: number; provider: string; model: string };

export interface IntelligenceProvider {
  complete(request: ModelRequest): Promise<ModelResponse>;
}

/** Interface reserved for a future OpenAI integration. It deliberately performs no network call. */
export class DisabledOpenAIProvider implements IntelligenceProvider {
  async complete(): Promise<ModelResponse> {
    throw new Error("Integração OpenAI indisponível: execução real permanece desativada.");
  }
}
