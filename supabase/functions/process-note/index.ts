import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { type Caller, requireCaller } from "../_shared/auth.ts";
import { distill, fallbackCard, imagePrompt } from "../_shared/distill.ts";
import {
  errorMessage,
  errorResponse,
  firstSuccess,
  HttpError,
  json,
  preflight,
  readJsonObject,
} from "../_shared/http.ts";
import { transcribeWithMistral } from "../_shared/mistral.ts";
import {
  createEmbedding,
  generateImage,
  imageModels,
  transcribeWithOpenRouter,
} from "../_shared/openrouter.ts";
import { objectPath, removeObject } from "../_shared/storage.ts";

/**
 * Runs a note through the pipeline on the server and returns at once, so the
 * phone can be locked or the app closed while it works.
 *
 *   full     audio → transcript → card → embedding + picture   (a new recording)
 *   refresh  transcript → card → picture, embedding if missing (a note from before 0.5.0)
 *   image    a new picture only
 *   embed    a new embedding only                              (after the text was edited)
 *
 * Progress is written to `notes.processing_stage`; the app follows it over
 * Realtime.
 */
type Mode = "full" | "refresh" | "image" | "embed";
const MODES: readonly Mode[] = ["full", "refresh", "image", "embed"];

type Stage = "transcribing" | "distilling" | "painting";

interface NoteRow {
  id: string;
  workspace_id: string;
  audio_url: string | null;
  transcript: string | null;
  image_url: string | null;
  image_subject: string | null;
  embedding_status: string | null;
  has_embedding: boolean;
  updated_at: string;
}

declare const EdgeRuntime:
  | { waitUntil(promise: Promise<unknown>): void }
  | undefined;

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
/** A run that has not written progress for this long is treated as dead. */
const STALE_RUN_MS = 2 * 60 * 1000;

/** An error whose message is shown to the owner on the note. */
class NoteError extends Error {}

function isMode(value: unknown): value is Mode {
  return typeof value === "string" && MODES.includes(value as Mode);
}

async function loadNote(caller: Caller, noteId: string): Promise<NoteRow> {
  const { data, error } = await caller.admin
    .from("notes")
    .select(
      "id, workspace_id, audio_url, transcript, image_url, image_subject, embedding_status, embedding, updated_at",
    )
    .eq("id", noteId)
    .eq("workspace_id", caller.notebookId)
    .maybeSingle();

  if (error) throw new Error(`Note lookup failed: ${error.message}`);
  if (!data) throw new HttpError(404, "Note not found");

  const { embedding, ...rest } = data as
    & Omit<NoteRow, "has_embedding">
    & { embedding: unknown };
  return { ...rest, has_embedding: embedding !== null };
}

async function saveNote(
  caller: Caller,
  noteId: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const { error } = await caller.admin
    .from("notes")
    .update(patch)
    .eq("id", noteId);
  if (error) throw new Error(`Could not save the note: ${error.message}`);
}

async function downloadAudio(
  caller: Caller,
  note: NoteRow,
): Promise<{ audio: Blob; mimeType: string }> {
  const path = objectPath(note.audio_url, "audio");
  if (!path) throw new NoteError("This note has no recording to transcribe.");

  const { data, error } = await caller.admin.storage
    .from("audio")
    .download(path);
  if (error || !data) {
    throw new NoteError("The recording could not be found. Record it again.");
  }
  if (data.size > MAX_AUDIO_BYTES) {
    throw new NoteError("This recording is too long to transcribe (over 25 MB).");
  }

  const mimeType = data.type.startsWith("audio/") || data.type.startsWith("video/")
    ? data.type
    : `audio/${path.split(".").pop() || "webm"}`;
  return { audio: data, mimeType };
}

async function transcribe(caller: Caller, note: NoteRow): Promise<string> {
  const { audio, mimeType } = await downloadAudio(caller, note);
  try {
    const result = await firstSuccess([
      { label: "mistral", run: () => transcribeWithMistral(audio, mimeType) },
      {
        label: "openrouter",
        run: () => transcribeWithOpenRouter(audio, mimeType),
      },
    ]);
    return result.value.text;
  } catch (error) {
    console.error("Transcription failed:", errorMessage(error));
    throw new NoteError("Transcription failed. Your recording is safe; try again.");
  }
}

/** The tags already in use, most common first, so new notes join existing threads. */
async function existingTags(caller: Caller): Promise<string[]> {
  const { data, error } = await caller.admin
    .from("notes")
    .select("tags")
    .eq("workspace_id", caller.notebookId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return [];

  const counts = new Map<string, number>();
  for (const row of (data as Array<{ tags: string[] | null }>)) {
    for (const tag of row.tags ?? []) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([tag]) => tag);
}

async function paint(
  caller: Caller,
  note: NoteRow,
  subject: string,
): Promise<void> {
  const anchor = Deno.env.get("IMAGE_STYLE_ANCHOR_URL")?.trim() || null;
  const prompt = imagePrompt(subject, anchor !== null);

  const result = await firstSuccess(
    imageModels().map((model) => ({
      label: model,
      run: () => generateImage(model, prompt, anchor),
    })),
  );
  const image = result.value;

  const extension = image.mimeType.includes("png") ? "png" : "jpg";
  const path = `${caller.notebookId}/${note.id}-${Date.now()}.${extension}`;
  const { error } = await caller.admin.storage
    .from("images")
    .upload(path, image.bytes, { contentType: image.mimeType });
  if (error) throw new Error(`Image upload failed: ${error.message}`);

  const { data } = caller.admin.storage.from("images").getPublicUrl(path);
  await saveNote(caller, note.id, { image_url: data.publicUrl });
  await removeObject(caller.admin, "images", note.image_url);
}

async function run(caller: Caller, note: NoteRow, mode: Mode): Promise<void> {
  const setStage = (stage: Stage) =>
    saveNote(caller, note.id, {
      embedding_status: "processing",
      processing_stage: stage,
      processing_error: null,
    });

  try {
    let transcript = note.transcript?.trim() ?? "";
    let subject = note.image_subject;

    if (mode === "full") {
      await setStage("transcribing");
      transcript = await transcribe(caller, note);
      await saveNote(caller, note.id, { transcript });
    }
    if (!transcript) throw new NoteError("There is no text in this note yet.");

    const needsCard = mode === "full" || mode === "refresh" ||
      (mode === "image" && !subject);
    if (needsCard) {
      await setStage("distilling");
      const tags = await existingTags(caller);
      const card = await distill(transcript, tags)
        .then((result) => result.card)
        .catch((error) => {
          console.error("Distill failed, using the plain card:", errorMessage(error));
          return fallbackCard(transcript);
        });
      subject = card.imageSubject;
      await saveNote(caller, note.id, {
        // Repainting must not rename a note the owner may have retitled.
        ...(mode === "image" ? {} : {
          title: card.title,
          summary: card.summary || null,
          tags: card.tags,
          action_items: card.actionItems,
          language: card.language,
        }),
        image_subject: card.imageSubject,
      });
    }

    const wantsImage = mode !== "embed";
    const wantsEmbedding = mode === "full" || mode === "embed" ||
      !note.has_embedding;
    if (wantsImage) await setStage("painting");

    // The picture is a nicety; the embedding is what makes the note findable.
    const [embedded, painted] = await Promise.allSettled([
      wantsEmbedding ? createEmbedding(transcript) : Promise.resolve(null),
      wantsImage && subject ? paint(caller, note, subject) : Promise.resolve(),
    ]);
    if (painted.status === "rejected") {
      console.error("Picture failed:", errorMessage(painted.reason));
    }
    if (embedded.status === "rejected") {
      console.error("Embedding failed:", errorMessage(embedded.reason));
      throw new NoteError(
        "The note was saved but could not be indexed for search. Try again.",
      );
    }

    await saveNote(caller, note.id, {
      ...(embedded.value ? { embedding: embedded.value } : {}),
      embedding_status: "completed",
      processing_stage: null,
      processing_error: null,
    });
  } catch (error) {
    console.error(`process-note ${mode} failed:`, errorMessage(error));
    await saveNote(caller, note.id, {
      embedding_status: "failed",
      processing_stage: null,
      processing_error: error instanceof NoteError
        ? error.message
        : "Something went wrong while processing this note. Try again.",
    }).catch((saveError) =>
      console.error("Could not record the failure:", errorMessage(saveError))
    );
  }
}

serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  try {
    const body = await readJsonObject(req);
    const noteId = body.noteId;
    const mode = body.mode ?? "full";
    if (typeof noteId !== "string" || !noteId) {
      throw new HttpError(400, "noteId is required");
    }
    if (!isMode(mode)) throw new HttpError(400, "Unknown mode");

    const caller = await requireCaller(req);
    const note = await loadNote(caller, noteId);

    const sinceUpdate = Date.now() - new Date(note.updated_at).getTime();
    if (note.embedding_status === "processing" && sinceUpdate < STALE_RUN_MS) {
      return json(req, { accepted: false, reason: "already-running" });
    }

    const work = run(caller, note, mode);
    if (typeof EdgeRuntime !== "undefined") {
      EdgeRuntime.waitUntil(work);
      return json(req, { accepted: true }, 202);
    }
    // No background support (local `deno run`): finish before answering.
    await work;
    return json(req, { accepted: true });
  } catch (error) {
    return errorResponse(req, error);
  }
});
