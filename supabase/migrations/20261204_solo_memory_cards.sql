-- =============================================================================
-- 0.5.0: memory cards, server-side processing, and removal of sharing leftovers
-- =============================================================================
-- Synapse Notes is a single-person phone app. Each device signs in anonymously
-- and owns one notebook (a `workspaces` row), which stays as the container that
-- RLS checks notes against. Nothing here changes or removes existing notes.
-- Every statement is safe to run twice.
-- =============================================================================


-- ── 1. Memory card fields ────────────────────────────────────────────────────
-- Written by the `process-note` edge function after transcription.

ALTER TABLE notes ADD COLUMN IF NOT EXISTS summary       TEXT;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS tags          TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE notes ADD COLUMN IF NOT EXISTS action_items  TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE notes ADD COLUMN IF NOT EXISTS language      TEXT;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS image_subject TEXT;

-- Which step the server is on, so the app can show real progress.
-- NULL when the note is not being processed.
ALTER TABLE notes ADD COLUMN IF NOT EXISTS processing_stage TEXT;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS processing_error TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'notes_processing_stage_check'
  ) THEN
    ALTER TABLE notes ADD CONSTRAINT notes_processing_stage_check
      CHECK (processing_stage IN ('transcribing', 'distilling', 'painting'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_notes_tags ON notes USING GIN (tags);


-- ── 2. Vector index that works on a small table ──────────────────────────────
-- The IVFFlat index was built with 100 lists on an empty table. A search
-- probes one list, so with a handful of notes it can miss most of them.
-- HNSW needs no training data and stays accurate at any size.

DROP INDEX IF EXISTS notes_embedding_idx;
CREATE INDEX IF NOT EXISTS notes_embedding_hnsw_idx
  ON notes USING hnsw (embedding vector_cosine_ops);


-- ── 3. match_notes returns the card fields ───────────────────────────────────
-- Same arguments as before, so the 0.4.5 app keeps working. The return type
-- gains columns, which requires dropping the function first.

DROP FUNCTION IF EXISTS public.match_notes(vector, uuid, integer, uuid);

CREATE FUNCTION public.match_notes(
  query_embedding    vector(768),
  match_workspace_id uuid,
  match_count        int  DEFAULT 5,
  exclude_note_id    uuid DEFAULT NULL
)
RETURNS TABLE (
  id         uuid,
  title      text,
  summary    text,
  transcript text,
  tags       text[],
  image_url  text,
  created_at timestamptz,
  similarity float
)
LANGUAGE sql
STABLE
-- `extensions` is where Supabase installs pgvector on newer projects; older
-- ones have it in `public`. Listing both keeps `<=>` resolvable on either.
SET search_path = public, extensions
AS $$
  SELECT
    n.id,
    n.title,
    n.summary,
    n.transcript,
    n.tags,
    n.image_url,
    n.created_at,
    1 - (n.embedding <=> query_embedding) AS similarity
  FROM notes n
  WHERE n.workspace_id = match_workspace_id
    AND n.embedding IS NOT NULL
    AND (exclude_note_id IS NULL OR n.id <> exclude_note_id)
  ORDER BY n.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- Only the edge functions call this, with the service role.
REVOKE ALL ON FUNCTION public.match_notes(vector, uuid, integer, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.match_notes(vector, uuid, integer, uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_notes(vector, uuid, integer, uuid) TO service_role;


-- ── 4. Remove what was left from the shared-workspace design ─────────────────
-- Joining, inviting and leaving no longer exist in the app. These functions
-- and policies were their server half. `create_workspace_with_member()` stays:
-- it is how a new device gets its notebook, and it runs as SECURITY DEFINER,
-- so it does not need the insert policies below.

DROP FUNCTION IF EXISTS public.leave_workspace(uuid);
DROP FUNCTION IF EXISTS public.get_workspace_by_invite_code(text);

DROP POLICY IF EXISTS "workspace_members_insert" ON workspace_members;
DROP POLICY IF EXISTS "workspace_members_delete" ON workspace_members;
DROP POLICY IF EXISTS "workspaces_insert"        ON workspaces;


-- ── 5. Live updates for notes ────────────────────────────────────────────────
-- The app follows a note's progress over Realtime, which only carries tables
-- in this publication. The first migration added `notes`, but a project can
-- have lost it since, so it is added again where missing.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'notes'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notes;
  END IF;
END $$;
