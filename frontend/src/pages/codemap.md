# src/pages/

## Responsibility
Route-level views. Each page owns its own data-fetching, local state, and layout.

## Pages

| Page | Route | Purpose |
|------|-------|---------|
| `Home` | `/` | Dashboard with 5 most recent notes; mic FAB (haptic) navigates to Record |
| `NotesList` | `/notes` | Full list with substring search, Ask Synapse entry point, offline-queue banner with retry |
| `NoteDetail` | `/notes/:id` | Full note view: transcript, retryable processing, custom dark-neon `AudioPlayer`, downloadable AI image, similar notes |
| `Gallery` | `/gallery` | Grid of AI-generated note images with date labels and device-save shortcuts |
| `GraphView` | `/graph` | Interactive Three.js 3D force-directed graph; edges from pairwise embedding cosine similarity with live threshold slider (default 0.70) |
| `Record` | `/record` | Full-screen recorder; caches every take to IndexedDB, uploads to Storage, triggers `processNote()`; offline takes enqueue for background sync |

## Design Patterns
- **Data fetching**: `useEffect` + `supabase.from(…).select(…)` directly in pages (no dedicated query layer).
- **Realtime**: `NoteDetail` subscribes to `supabase.channel()` to watch transcription and image generation progress live.
- **3D Graph** (`GraphView`): Three.js scene + `OrbitControls` in a `useRef` canvas. Force-directed layout; edges from `utils/similarity.cosineSimilarity()` over stored 768-d embeddings (opacity ∝ similarity). Nodes are `THREE.Mesh` spheres; edges are `THREE.Line` objects. Click/tap handler navigates to note.
- **Offline queue**: `Record` caches takes in IndexedDB (`lib/audioCache`) and enqueues failures (`lib/uploadQueue`); `App` starts the `online`-event sync worker (`lib/syncUploads`) that uploads, inserts, and processes queued takes.
- **Ask Notes** (`components/AskNotes` modal, opened from `NotesList`): invokes `askNotes()` RAG wrapper, renders answer + expandable cited sources that navigate to note detail.
- **Modals**: `AskNotes` and `ui/Dialog` register dismiss callbacks in `lib/modalStack` so Android Back dismisses them before popping routes.

## Flow (Record → Note appears in list)
1. User taps mic (haptic) → Record captures blob → take cached to IndexedDB.
2. On save → blob uploaded to Supabase Storage; on network failure the take is
   enqueued (`pending_upload`) and the sync worker uploads it on reconnect.
3. `processNote()` called → transcribe → generate image + embedding in parallel, awaiting both before completion.
4. Realtime channel in `NoteDetail` fires UI updates as each step completes.

Failed or interrupted processing can be retried from the stored `audio_url`; users do not need to record again. Android image downloads use the native `ImageSaver` MediaStore bridge and appear under `Pictures/Synapse Notes`.

## Integration
- Depends on: `contexts/`, `hooks/`, `lib/supabase`, `lib/edgeFunctions`, `utils/`
- Consumed by: `App.tsx` router
