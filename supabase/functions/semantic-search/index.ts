import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { requireCaller } from "../_shared/auth.ts";
import {
  errorResponse,
  HttpError,
  json,
  preflight,
  readJsonObject,
} from "../_shared/http.ts";
import { createEmbedding } from "../_shared/openrouter.ts";

/**
 * Finds notes by meaning: either the notes closest to one note (`noteId`,
 * used for "connects to") or the notes closest to a phrase (`query`).
 */

const MAX_RESULTS = 12;

function parseEmbedding(value: unknown): number[] | null {
  // PostgREST returns a pgvector column as the string "[0.1,0.2,…]".
  if (Array.isArray(value)) return value as number[];
  if (typeof value !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed as number[] : null;
  } catch {
    return null;
  }
}

serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  try {
    const body = await readJsonObject(req);
    const noteId = typeof body.noteId === "string" && body.noteId.trim()
      ? body.noteId.trim()
      : null;
    const query = typeof body.query === "string" ? body.query.trim() : "";
    const limit = Math.min(
      Math.max(typeof body.limit === "number" ? Math.floor(body.limit) : 5, 1),
      MAX_RESULTS,
    );
    if (!noteId && !query) {
      throw new HttpError(400, "Either noteId or query is required");
    }

    const caller = await requireCaller(req);

    let embedding: number[];
    if (noteId) {
      const { data, error } = await caller.admin
        .from("notes")
        .select("embedding")
        .eq("id", noteId)
        .eq("workspace_id", caller.notebookId)
        .maybeSingle();
      if (error) throw new Error(`Note lookup failed: ${error.message}`);

      const stored = parseEmbedding(
        (data as { embedding: unknown } | null)?.embedding,
      );
      // A note that is still being processed has nothing to compare yet.
      if (!stored) return json(req, { notes: [] });
      embedding = stored;
    } else {
      embedding = await createEmbedding(query.slice(0, 500));
    }

    const { data, error } = await caller.admin.rpc("match_notes", {
      query_embedding: embedding,
      match_workspace_id: caller.notebookId,
      match_count: limit,
      exclude_note_id: noteId,
    });
    if (error) throw new Error(`Note search failed: ${error.message}`);

    return json(req, { notes: data ?? [] });
  } catch (error) {
    return errorResponse(req, error);
  }
});
