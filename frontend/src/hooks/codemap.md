# src/hooks/

## Responsibility
Hooks for things the Android shell and the browser report.

## Hooks
- **useAndroidShell.ts**
  - `useAndroidBackButton()` — Back closes the top sheet or dialog (`lib/modalStack`), otherwise goes back in history, and exits the app only from the Timeline.
  - `useRecordShortcut()` — the app-icon shortcut opens `synapse://record`; this goes to the Timeline and asks the dock to start a hands-free recording (`lib/recordRequest`).
- **useKeyboardOpen** — whether the on-screen keyboard is showing, from `visualViewport`.
- **useGoBack(fallback)** — the on-screen Back arrow: back through history when there is one, else to `fallback`.

## Integration
- Used by: `App.tsx`, `components/Layout`, `pages/NoteDetail`, `pages/Threads`.
