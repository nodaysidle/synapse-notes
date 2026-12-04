# src/pages/

## Responsibility
The screens. They read notes from `NotesContext` and do not query the database themselves, except `NoteDetail` when it saves an edit.

## Screens
| Screen | Route | Purpose |
|---|---|---|
| `Timeline` | `/` | All notes by day, the newest as a larger card. Search by words and by meaning. Recordings still waiting to upload. The offer to upgrade notes made before 0.5.0. |
| `NoteDetail` | `/notes/:id` | Picture, title, tags, summary, to-dos, player, text, "Connects to". The menu edits, repaints, saves the picture, or deletes. |
| `Ask` | `/ask` | A question field fixed above the tabs; answers with numbered citations and the notes cited. |
| `Threads`, `ThreadDetail` | `/threads`, `/threads/:tag` | Tiles per tag, then the notes in one tag. Notes without tags are under "Loose notes". Both are in `Threads.tsx`. |

## Rules
- Tab changes use `replace`, so Back never walks through old tabs.
- After deleting a note, leave with `replace` so Back cannot return to it.

## Integration
- Depends on: `contexts/`, `components/`, `lib/api`, `lib/askStore`, `utils/`.
