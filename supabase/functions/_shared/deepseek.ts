import { envOr, providerFetch, requireEnv } from "./http.ts";

interface DeepSeekCompletion {
  choices?: Array<{
    finish_reason?: string;
    message?: { content?: string | null };
  }>;
}

export interface ChatTurn {
  system: string;
  user: string;
}

async function complete(
  model: string,
  turn: ChatTurn,
  jsonMode: boolean,
): Promise<string> {
  const data = await providerFetch<DeepSeekCompletion>(
    "deepseek",
    "https://api.deepseek.com/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requireEnv("DEEPSEEK_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: turn.system },
          { role: "user", content: turn.user },
        ],
        // The model spends part of this budget on reasoning before it answers.
        max_tokens: 4000,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    },
    45_000,
  );

  const choice = data.choices?.[0];
  if (choice?.finish_reason === "length") {
    throw new Error("deepseek ran out of tokens before finishing");
  }
  const content = choice?.message?.content?.trim();
  if (!content) throw new Error("deepseek returned an empty message");
  return content;
}

/** Returns the model's reply parsed as JSON. The caller validates the shape. */
export async function deepseekJson(
  turn: ChatTurn,
  model = envOr("DISTILL_MODEL", "deepseek-flash"),
): Promise<unknown> {
  const content = await complete(model, turn, true);
  try {
    return JSON.parse(content);
  } catch {
    throw new Error("deepseek returned text that is not JSON");
  }
}

export function deepseekText(
  turn: ChatTurn,
  model = envOr("ASK_FALLBACK_MODEL", "deepseek-flash"),
): Promise<string> {
  return complete(model, turn, false);
}
