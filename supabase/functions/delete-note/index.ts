import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireCaller } from "../_shared/auth.ts";
import {
  errorResponse,
  HttpError,
  json,
  preflight,
  readJsonObject,
} from "../_shared/http.ts";
import { removeObject } from "../_shared/storage.ts";

/**
 * Deletes a note together with its recording and picture. The app cannot do
 * this itself: it may delete the row, but not files in storage, so deleting
 * from the app alone would leave the recording behind.
 */
serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  try {
    const body = await readJsonObject(req);
    const noteId = body.noteId;
    if (typeof noteId !== "string" || !noteId) {
      throw new HttpError(400, "noteId is required");
    }

    const caller = await requireCaller(req);

    const { data, error } = await caller.admin
      .from("notes")
      .select("audio_url, image_url")
      .eq("id", noteId)
      .eq("workspace_id", caller.notebookId)
      .maybeSingle();
    if (error) throw new Error(`Note lookup failed: ${error.message}`);
    if (!data) throw new HttpError(404, "Note not found");

    const note = data as { audio_url: string | null; image_url: string | null };

    // Row first: if this fails nothing is lost, and the files are only
    // removed once the note is really gone.
    const { error: deleteError } = await caller.admin
      .from("notes")
      .delete()
      .eq("id", noteId)
      .eq("workspace_id", caller.notebookId);
    if (deleteError) {
      throw new Error(`Could not delete the note: ${deleteError.message}`);
    }

    const owner = { notebookId: caller.notebookId, noteId };
    await Promise.all([
      removeObject(caller.admin, "audio", note.audio_url, owner),
      removeObject(caller.admin, "images", note.image_url, owner),
    ]);

    return json(req, { deleted: true });
  } catch (error) {
    return errorResponse(req, error);
  }
});
