import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.91.1";
import { requireEnv } from "./http.ts";

export type Bucket = "audio" | "images";

/** Whose file a stored address must turn out to be. */
export interface FileOwner {
  notebookId: string;
  noteId: string;
}

/**
 * True for the places this app has ever stored a note's files:
 *   <notebook>/…                      recordings and pictures since 0.5.0
 *   <note>/audio.<ext>                recordings from 0.4
 *   images/<note>-<time>.<ext>        pictures from 0.4
 */
function belongsTo(segments: string[], owner: FileOwner): boolean {
  if (segments[0] === owner.notebookId) return true;
  if (segments.length !== 2) return false;
  const [folder, file] = segments;
  if (folder === owner.noteId) return /^audio\.[a-z0-9]+$/i.test(file);
  return folder === "images" && file.startsWith(`${owner.noteId}-`);
}

/**
 * Turns a stored public URL back into its object path. The app can write any
 * address onto its own note rows, and these functions act on storage with full
 * rights, so the address is only accepted when it is in the given bucket of
 * this project and is one of the note's own files. Anything else is null.
 */
export function objectPath(
  publicUrl: string | null,
  bucket: Bucket,
  owner: FileOwner,
): string | null {
  if (!publicUrl) return null;
  const prefix = `${
    requireEnv("SUPABASE_URL").replace(/\/+$/, "")
  }/storage/v1/object/public/${bucket}/`;
  if (!publicUrl.startsWith(prefix)) return null;

  let path: string;
  try {
    path = decodeURIComponent(publicUrl.slice(prefix.length).split(/[?#]/)[0]);
  } catch {
    return null;
  }
  const segments = path.split("/");
  if (segments.some((part) => !part || part === "." || part === "..")) {
    return null;
  }
  return belongsTo(segments, owner) ? path : null;
}

/** Removes a stored file. Failing to remove one never fails the caller. */
export async function removeObject(
  admin: SupabaseClient,
  bucket: Bucket,
  publicUrl: string | null,
  owner: FileOwner,
): Promise<void> {
  const path = objectPath(publicUrl, bucket, owner);
  if (!path) return;
  const { error } = await admin.storage.from(bucket).remove([path]);
  if (error) console.error(`Could not remove ${bucket}/${path}:`, error.message);
}
