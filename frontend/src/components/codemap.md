# src/components/

## Responsibility
The pieces screens are built from.

## Components
- **CaptureDock** — the record button and the panel that rises while recording. Phases: `idle`, `starting`, `holding`, `locked`, `saving`. Hold and release keeps the take; sliding up discards; a short tap locks into hands-free. Android Back, the app going to the background, and a cancelled touch all keep the take. Hands the take to `lib/capture.keepTake`.
- **Layout** — `<Outlet>`, the dock (on the Timeline and Threads) and the bottom tabs. Sets `data-dock` and `data-bars` on `<html>` so CSS knows how much room the bars take.
- **NoteCard** — a note on the Timeline or in a thread: picture, title, summary, tags, to-do count; progress while processing; "Try again" when failed. Also exports `Picture` and `displayTitle`.
- **StageProgress** — the three-step bar and label for a note being processed.
- **AudioPlayer** — playback with a seek bar and speed choices.
- **icons** — the icon set, as inline SVG components.
- **ui/** — the UI kit. [View](ui/codemap.md)

## Integration
- Depends on: `contexts/`, `lib/`, `utils/formatting`, React Router.
