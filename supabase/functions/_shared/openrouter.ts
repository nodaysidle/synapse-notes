import { envOr, providerFetch, requireEnv } from "./http.ts";
import { audioExtension, type Transcript } from "./mistral.ts";

const BASE_URL = "https://openrouter.ai/api/v1";

function post<T>(
  path: string,
  body: Record<string, unknown>,
  timeoutMs: number,
): Promise<T> {
  return providerFetch<T>(
    "openrouter",
    `${BASE_URL}${path}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requireEnv("OPENROUTER_API_KEY")}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://github.com/nodaysidle/synapse-notes",
        "X-Title": "Synapse Notes",
      },
      body: JSON.stringify(body),
    },
    timeoutMs,
  );
}

// ── Embeddings ──────────────────────────────────────────────────────────────

/** The pgvector column and `match_notes` are both vector(768). */
export const EMBEDDING_DIMENSIONS = 768;
const EMBEDDING_INPUT_LIMIT = 8000;

interface EmbeddingResponse {
  data?: Array<{ embedding?: number[] }>;
}

/**
 * Notes and questions must be embedded by the same model, or similarity
 * between them means nothing. Changing the model means re-embedding every note.
 */
export async function createEmbedding(text: string): Promise<number[]> {
  const model = envOr(
    "OPENROUTER_EMBEDDING_MODEL",
    "google/gemini-embedding-001",
  );
  const response = await post<EmbeddingResponse>("/embeddings", {
    model,
    input: text.slice(0, EMBEDDING_INPUT_LIMIT),
    dimensions: EMBEDDING_DIMENSIONS,
    encoding_format: "float",
  }, 30_000);

  const embedding = response.data?.[0]?.embedding;
  if (!embedding || embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `openrouter returned ${
        embedding?.length ?? 0
      } embedding dimensions; expected ${EMBEDDING_DIMENSIONS}`,
    );
  }
  return embedding;
}

// ── Speech to text (fallback when Mistral is unavailable) ───────────────────

interface TranscriptionResponse {
  text?: string;
}

/**
 * Encoded a piece at a time. Each piece is a multiple of three bytes, so the
 * pieces join into valid base64 without a second full copy of the recording.
 */
function toBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  const chunkSize = 3 * 4096;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    parts.push(
      btoa(String.fromCharCode(...bytes.subarray(index, index + chunkSize))),
    );
  }
  return parts.join("");
}

export async function transcribeWithOpenRouter(
  audio: Blob,
  mimeType: string,
): Promise<Transcript> {
  const model = envOr("STT_FALLBACK_MODEL", "openai/gpt-4o-mini-transcribe");
  const response = await post<TranscriptionResponse>("/audio/transcriptions", {
    model,
    input_audio: {
      data: toBase64(new Uint8Array(await audio.arrayBuffer())),
      format: audioExtension(mimeType),
    },
    temperature: 0,
  }, 90_000);

  const text = response.text?.trim();
  if (!text) throw new Error("openrouter returned an empty transcript");
  return { text, language: null, model };
}

// ── Images ──────────────────────────────────────────────────────────────────

interface ImageResponse {
  data?: Array<{ b64_json?: string; media_type?: string }>;
}

export interface GeneratedImage {
  bytes: Uint8Array;
  mimeType: string;
  model: string;
}

export function imageModels(): string[] {
  const primary = envOr("IMAGE_MODEL", "black-forest-labs/flux-3-1-image");
  const fallbacks = envOr(
    "IMAGE_FALLBACK_MODELS",
    "bytedance-seed/seedream-5-0-flash",
  ).split(",").map((model) => model.trim()).filter(Boolean);
  return [...new Set([primary, ...fallbacks])];
}

/**
 * Generates one square image. When `styleAnchorUrl` is set it is sent as a
 * reference image so every note's picture shares one look.
 */
export async function generateImage(
  model: string,
  prompt: string,
  styleAnchorUrl: string | null,
): Promise<GeneratedImage> {
  const response = await post<ImageResponse>("/images", {
    model,
    prompt,
    resolution: "1K",
    aspect_ratio: "1:1",
    n: 1,
    ...(styleAnchorUrl
      ? {
        input_references: [{
          type: "image_url",
          image_url: { url: styleAnchorUrl },
        }],
      }
      : {}),
  }, 90_000);

  const image = response.data?.[0];
  if (!image?.b64_json) throw new Error(`${model} returned no image data`);

  const binary = atob(image.b64_json);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return { bytes, mimeType: image.media_type || "image/jpeg", model };
}
