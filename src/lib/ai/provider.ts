import { z } from "zod";

const completionSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
});

export interface AICompletionInput {
  system: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface AIProvider {
  readonly model: string;
  complete(input: AICompletionInput): Promise<string>;
}

export class OpenAICompatibleProvider implements AIProvider {
  readonly model: string;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    model: string,
  ) {
    this.model = model;
  }

  async complete(input: AICompletionInput): Promise<string> {
    const response = await fetch(this.endpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "system", content: input.system }, ...input.messages],
        max_tokens: 1200,
        temperature: 0.4,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`AI provider returned HTTP ${response.status}`);
    const parsed = completionSchema.safeParse(await response.json());
    if (!parsed.success) throw new Error("AI provider returned an invalid completion.");
    const content = parsed.data.choices[0]?.message.content.trim();
    if (!content) throw new Error("AI provider returned an empty completion.");
    return content.slice(0, 20_000);
  }

  private endpoint() {
    const base = this.baseUrl.replace(/\/+$/, "");
    return base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
  }
}

export function createAIProviderFromEnvironment(): AIProvider {
  if (process.env.AI_ENABLED !== "true") throw new Error("AI assistant is disabled.");
  if (process.env.AI_PROVIDER !== "OPENAI_COMPATIBLE") {
    throw new Error("Configured AI provider is not supported.");
  }
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  const baseUrl = process.env.AI_BASE_URL || "https://api.openai.com/v1";
  if (!apiKey || !model) throw new Error("AI provider credentials are not configured.");
  return new OpenAICompatibleProvider(baseUrl, apiKey, model);
}
