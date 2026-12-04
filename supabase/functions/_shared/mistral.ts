import { envOr, providerFetch, requireEnv } from "./http.ts";

interface MistralTranscription {
  text?: string;
  language?: string | null;
}

export interface Transcript {
  text: string;
  language: string | null;
  model: string;
}

const EXTENSIONS: Array<[string, string]> = [
  ["webm", "webm"],
  ["ogg", "ogg"],
  ["mpeg", "mp3"],
  ["mp3", "mp3"],
  ["mp4", "mp4"],
  ["m4a", "m4a"],
  ["aac", "aac"],
  ["wav", "wav"],
  ["flac", "flac"],
];

export function audioExtension(mimeType: string): string {
  const normalized = mimeType.toLowerCase();
  return EXTENSIONS.find(([needle]) => normalized.includes(needle))?.[1] ??
    "webm";
}

/** Speech to text with Mistral Voxtral, called directly. */
export async function transcribeWithMistral(
  audio: Blob,
  mimeType: string,
): Promise<Transcript> {
  const model = envOr("STT_MODEL", "voxtral-mini-transcribe-3");
  const form = new FormData();
  form.append(
    "file",
    new Blob([audio], { type: mimeType }),
    `note.${audioExtension(mimeType)}`,
  );
  form.append("model", model);

  const data = await providerFetch<MistralTranscription>(
    "mistral",
    "https://api.mistral.ai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${requireEnv("MISTRAL_API_KEY")}` },
      body: form,
    },
    90_000,
  );

  const text = data.text?.trim();
  if (!text) throw new Error("mistral returned an empty transcript");
  return { text, language: data.language ?? null, model };
}
