# src/lib/

## Responsibility
Everything that talks to Supabase or the device.

## Modules
- **supabase.ts** — the one typed Supabase client.
- **database.types.ts** — the schema as TypeScript. `Note` is a note row without its embedding.
- **api.ts** — typed calls to the Edge Functions: `startProcessing(noteId, mode)`, `askNotes(question)`, `findConnections(noteId)`, `searchByMeaning(query)`, `deleteNote(noteId)`.
- **recorder.ts** — `Recorder`, a wrapper round `MediaRecorder` with a level meter. `stop()` resolves to a `Take`.
- **capture.ts** — `keepTake(take, session)`: store the audio, queue it, start the upload.
- **audioCache.ts** — recordings waiting to upload, in IndexedDB.
- **uploadQueue.ts** — the list of waiting recordings, in `localStorage`, with change notifications.
- **syncUploads.ts** — `flushUploadQueue()` uploads each waiting recording, inserts its note and starts processing; `startUploadQueueSync()` runs it on start, on reconnect, when the app returns, and on a timer.
- **askStore.ts** — the questions asked since the app opened, kept outside the Ask screen so they survive a tab switch.
- **recordRequest.ts** — a request to start recording that comes from outside the dock.
- **keepAwake.ts**, **haptics.ts** — the native screen-on flag and vibration.
- **modalStack.ts** — open sheets and dialogs, so Android Back can close the top one.

## Flow: from a take to a note
```
Recorder.stop() → keepTake → audio in IndexedDB + entry in the queue
flushUploadQueue → upload to Storage → insert the note row (its id is the queue entry's id)
                 → startProcessing(id, 'full') → the server does the rest
```
The note id is fixed before upload, so a retry after a half-finished attempt finishes the same note and never makes a second one.

## Integration
- No provider key is used here. Model calls happen in `supabase/functions/`.
