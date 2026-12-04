import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.91.1";
import { requireEnv } from "./http.ts";

export type Bucket = "audio" | "images";

/**
 * Turns a stored public URL back into its object path. Returns null for a URL
 * that is not in the given bucket of this project, so a note row can never
 * point the server at some other address.
 */
export function objectPath(
  publicUrl: string | null,
  bucket: Bucket,
): string | null {
  if (!publicUrl) return null;
  const prefix = `${
    requireEnv("SUPABASE_URL").replace(/\/+$/, "")
  }/storage/v1/object/public/${bucket}/`;
  if (!publicUrl.startsWith(prefix)) return null;
  const path = publicUrl.slice(prefix.length).split("?")[0];
  try {
    return decodeURIComponent(path) || null;
  } catch {
    return null;
  }
}

/** Removes a stored file. Failing to remove one never fails the caller. */
export async function removeObject(
  admin: SupabaseClient,
  bucket: Bucket,
  publicUrl: string | null,
): Promise<void> {
  const path = objectPath(publicUrl, bucket);
  if (!path) return;
  const { error } = await admin.storage.from(bucket).remove([path]);
  if (error) console.error(`Could not remove ${bucket}/${path}:`, error.message);
}
