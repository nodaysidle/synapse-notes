# frontend/src/

## Responsibility
Entry point and top-level wiring of the app.

## Entry points
- `main.tsx` — mounts React.
- `App.tsx` — router, providers, and the gate that waits for the session.
- `index.css` — Material 3 colour and shape tokens, and the app's component classes (`.screen`, `.card`, `.dock`, `.bottom-nav`, `.sheet`, …).

## Provider composition
```
<BrowserRouter>
  <SnackbarProvider>
    <SessionProvider>      ← anonymous session and the one notebook
      <WhenReady>          ← spinner, or "could not start" with retry
        <NotesProvider>    ← every note, kept live
          routes
```

## Routes
| Path | Screen |
|---|---|
| `/` | `Timeline` |
| `/notes/:id` | `NoteDetail` |
| `/ask` | `Ask` |
| `/threads` | `Threads` |
| `/threads/:tag` | `ThreadDetail` |

All routes render inside `Layout`. Anything else redirects to `/`.

## Directories
| Directory | Responsibility | Map |
|---|---|---|
| `components/` | Record dock, note card, player, layout, UI kit | [View](components/codemap.md) |
| `contexts/` | Session and notes state | [View](contexts/codemap.md) |
| `hooks/` | Android shell and keyboard hooks | [View](hooks/codemap.md) |
| `lib/` | Supabase client, Edge Function calls, recorder, upload queue | [View](lib/codemap.md) |
| `pages/` | The screens | [View](pages/codemap.md) |
| `utils/` | Formatting, saving a picture | [View](utils/codemap.md) |
