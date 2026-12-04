import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.91.1";
import { HttpError, requireEnv } from "./http.ts";

export interface Caller {
  userId: string;
  /** The caller's notebook. Every note belongs to one. */
  notebookId: string;
  /** Service-role client. Only use it for rows already checked against `notebookId`. */
  admin: SupabaseClient;
}

/**
 * Identifies the caller from their session token and resolves their notebook
 * on the server. The app signs in anonymously, so there is no login screen,
 * but every request still carries that device's token. The notebook id is
 * never taken from the request body.
 */
export async function requireCaller(req: Request): Promise<Caller> {
  const header = req.headers.get("authorization") || "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new HttpError(401, "Missing session token");

  const admin = createClient(
    requireEnv("SUPABASE_URL"),
    requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Invalid session token");

  const { data: rows, error: memberError } = await admin
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", data.user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  if (memberError) throw new Error(`Notebook lookup failed: ${memberError.message}`);
  const first = (rows as Array<{ workspace_id: string }> | null)?.[0];
  if (!first) throw new HttpError(403, "No notebook for this device yet");

  return { userId: data.user.id, notebookId: first.workspace_id, admin };
}
