# Repository atlas: synapse-notes

## Purpose

Synapse Notes is a voice notebook for one person on Android. You hold a button and talk; the server turns the recording into a note with a title, summary, tags, to-dos and a picture, and stores an embedding so notes can be searched by meaning and asked about.

It ships as a sideloaded Android APK (Capacitor 8, `com.synapse.notes`). The React app is the APK's interface and is not published as a website.

> **History:** the project began as a shared-workspace web app (see `docs/plans/2026-01-25-*`, superseded). The `workspaces` and `workspace_members` tables remain as the container for one person's notebook.

## Data flow

```text
Recording on the phone
  -> queued on the phone, uploaded to Supabase Storage
  -> note row inserted, `process-note` started
  -> server: speech to text -> distill -> embedding + picture
  -> the app follows the note row over Realtime
```

## Entry points

- `frontend/src/main.tsx`, `frontend/src/App.tsx` — the app
- `frontend/android/` — the Capacitor Android project
- `supabase/functions/` — Edge Functions (Deno, TypeScript)
- `supabase/migrations/` — schema, row level security, pgvector

## Edge Functions

- `process-note` — the whole pipeline; modes `full`, `refresh`, `image`, `embed`
- `ask-notes` — answers a question from the closest notes
- `semantic-search` — notes closest to a note or to a phrase
- `delete-note` — removes a note with its recording and picture
- `_shared/` — one module per provider, plus `http`, `auth`, `cors`, `distill`, `storage`

## Directory map

- `frontend/` — [map](../../frontend/codemap.md)
- `supabase/` — rules in `.claude/rules/supabase.md`
- `assets/` — icon artwork
- `docs/releases/` — release notes
- `Scripts/` — release helpers

## Key decisions

- One person, no accounts: Supabase anonymous sign-in on first launch. A fresh install is a new notebook.
- The server owns processing, so a locked phone cannot strand a note.
- Each model step calls its provider directly and has a fallback on a different provider.
- Embeddings stay at 768 dimensions (`google/gemini-embedding-001`).
