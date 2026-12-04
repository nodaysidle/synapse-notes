---
paths:
  - "frontend/**"
---

# frontend

- Android only. One person, no accounts: `SessionContext` must never sign in again or create a notebook when a saved session exists but could not be confirmed, because a new anonymous sign-in hides every note.
- A recording is never lost: every take goes through `lib/capture.keepTake` into the upload queue before anything else. Android Back, the app going to the background and a cancelled touch keep the take.
- The app does not run the pipeline. It calls `startProcessing` and follows the note row; do not call a model provider from here.
- Screens use `.screen` and stay single-column on phone widths. Bar heights come from `--bars-height` and `--bottom-clearance` on `:root`; `.bottom-nav` is a sibling of the page with `z-index: 200`.
- Every tappable control is at least 48px in both directions.
- Tab links use `replace`. Back is handled in `src/hooks/useAndroidShell.ts`: close the top sheet or dialog, else go back, exit only from the Timeline.
- Build the APK with JDK 21. Check its signing certificate against the installed app before calling it an in-place upgrade.
