import { providerFetch, requireEnv } from "./http.ts";
import type { ChatTurn } from "./deepseek.ts";

const API_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2026-10-21";

interface AnthropicMessage {
  model?: string;
  stop_reason?: string;
  content?: Array<{ type: string; text?: string }>;
}

type Effort = "low" | "medium" | "high";

interface ClaudeRequest extends ChatTurn {
  model: string;
  effort: Effort;
  maxTokens: number;
  /** When set, the reply is constrained to this JSON schema. */
  jsonSchema?: Record<string, unknown>;
  /** Let the API re-run a declined request on its default fallback model. */
  serverFallback?: boolean;
}

/**
 * One Messages API call. Thinking stays on its default (adaptive); depth is
 * set with `effort`, which is the only control these models accept.
 */
export async function claudeText(request: ClaudeRequest): Promise<string> {
  const headers: Record<string, string> = {
    "x-api-key": requireEnv("ANTHROPIC_API_KEY"),
    "anthropic-version": API_VERSION,
    "content-type": "application/json",
  };
  if (request.serverFallback) {
    headers["anthropic-beta"] = "server-side-fallback-2026-07-01";
  }

  const data = await providerFetch<AnthropicMessage>(
    "anthropic",
    API_URL,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: request.model,
        max_tokens: request.maxTokens,
        system: request.system,
        messages: [{ role: "user", content: request.user }],
        output_config: {
          effort: request.effort,
          ...(request.jsonSchema
            ? { format: { type: "json_schema", schema: request.jsonSchema } }
            : {}),
        },
        ...(request.serverFallback ? { fallbacks: "default" } : {}),
      }),
    },
    60_000,
  );

  // A declined request is an HTTP 200, so the stop reason is checked first.
  if (data.stop_reason === "refusal") {
    throw new Error("anthropic declined the request");
  }
  if (data.stop_reason === "max_tokens") {
    throw new Error("anthropic ran out of tokens before finishing");
  }

  const text = (data.content ?? [])
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text)
    .join("")
    .trim();
  if (!text) throw new Error("anthropic returned no text");
  return text;
}

export async function claudeJson(request: ClaudeRequest): Promise<unknown> {
  const text = await claudeText(request);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("anthropic returned text that is not JSON");
  }
}
