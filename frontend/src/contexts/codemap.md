# src/contexts/

## Responsibility
The two pieces of app-wide state.

## Contexts
- **SessionContext** — who this phone is. On first launch it signs in anonymously and creates the notebook; afterwards it reuses the saved session. `useSessionState()` gives `starting`, `ready` or `error` plus `retry`; `useSession()` gives `{ userId, notebookId }` once ready. The ids are cached in `localStorage` so the app opens offline.
- **NotesContext** — every note in the notebook, newest first, without embeddings. Kept live by Supabase Realtime (the channel joins only after `supabase.realtime.setAuth()` resolves, or the server sends it nothing), a reload when the app returns or reconnects, and a short poll while any note is being processed. `useNotes()` gives `{ notes, status, reload, forget }`. Also exports `isInProgress` and `withoutCard`.

## Rules
- Sign-in is anonymous, so a new sign-in is a new, empty notebook. `SessionContext` never signs in again when a saved session exists but could not be confirmed, and never creates a notebook when the lookup failed.

## Integration
- Depends on: `lib/supabase`, `lib/api`, `lib/uploadQueue`.
