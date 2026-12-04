# src/lib/

## Responsibility
Data-access and integration layer: Supabase client, typed database schema, and edge-function call wrappers.

## Design
- **supabase.ts** — Creates a single typed `SupabaseClient<Database>` from env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). Singleton exported as `supabase`. Realtime capped at 10 events/s.
- **database.types.ts** — Full TypeScript type map generated from the PostgreSQL schema. Key tables: `workspaces`, `workspace_members`, `notes` (with `embedding vector(768)`, `image_url`, `audio_url`, `transcript`).
- **edgeFunctions.ts** — Client-side wrappers for the five Supabase Edge Functions:
  - `transcribeAudio(blob)` → calls `transcribe`, returns `{ transcript }`
  - `generateImage(transcript)` → calls `generate-image`, returns `{ imageBase64 }`
  - `generateEmbedding(text)` → calls `generate-embedding`, returns `{ embedding: number[] }`
  - `semanticSearch(query, workspaceId)` → calls `semantic-search`, returns `SimilarNote[]`
  - `askNotes(question, workspaceId, limit)` → calls `ask-notes`, returns `{ answer, sources }`
  - `processNote(noteId, blob, existingAudioUrl?)` — transcribes, then awaits embedding and optional image generation before settling.
  - `retryProcessNote(noteId, audioUrl)` — reuses stored audio for recovery without re-recording.
- **audioCache.ts** — IndexedDB (`synapse-notes` / `audio-blobs`) blob cache: `cacheAudioBlob`, `readAudioBlob`, `deleteAudioBlob`.
- **uploadQueue.ts** — localStorage pending-upload ledger with `synapse:queue-changed` events: `enqueueUpload`, `removeUpload`, `bumpUploadAttempts`, `subscribeQueue`.
- **syncUploads.ts** — background worker: `startUploadQueueSync()` flushes on `online` events + app start (upload → insert note → `processNote`).
- **haptics.ts** — `@capacitor/haptics` wrappers (`hapticMicStart`, `hapticMicStop`) with `navigator.vibrate` web fallback.
- **modalStack.ts** — LIFO modal dismiss registry consumed by `useAndroidBackButton` so Back dismisses modals before popping routes.

## Flow
`processNote()` pipeline:
```
upload/reuse audio → transcribe → save transcript → embedding + image in parallel
                  → save embedding and mark completed after both settle
```

## Integration
- Consumed by: `pages/Record`, `pages/NoteDetail`, `pages/NotesList`
- Depends on: Supabase Edge Functions, env vars
