# src/components/

## Responsibility
Reusable UI components: domain-specific audio controls and a generic design-system layer under `ui/`.

## Design
- **AskNotes** — Bottom-sheet modal (portal) for RAG Q&A: invokes `askNotes()`, renders the answer with expandable cited sources that navigate to note detail. Registers with `lib/modalStack` for Android Back dismissal.
- **AudioPlayer** — Standalone dark-neon (`#0A0A0F` / `#C8FF00` frosted glass) playback widget with speed toggles (1x, 1.25x, 1.5x, 2x), scrub bar, and elapsed/total time. Used by `NoteDetail`.
- **Layout** — Shell wrapper using React Router `<Outlet>`. Renders a bottom `<nav>` with NavLink tabs (Home, Notes, Gallery, Graph). Hides nav on workspace-setup pages and during loading.
- **ui/** — Design-system atoms (Button, Card, Input, Spinner, FAB, NavigationBar, Dialog, Snackbar, TopAppBar, ListItem) with `glass-input` / MD3 Tailwind utility classes; barrel-exported via `index.ts`. `Dialog` registers with `lib/modalStack` for Android Back dismissal.

## Flow
1. `App.tsx` mounts `<Layout>` as the parent route, which renders child page via `<Outlet>`.
2. Recording screen uses `<AudioRecorder>` (standalone) or raw `useAudioRecorder` directly.
3. Note detail page uses `<AudioPlayer audioUrl={…} duration={…}>`.

## Integration
- Consumed by: all pages
- Depends on: `hooks/useAudioRecorder`, `contexts/WorkspaceContext`, React Router
