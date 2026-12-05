---
paths:
  - "frontend/**"
---

# frontend

- Android only. One person, no accounts: `SessionContext` must never sign in again or create a notebook when a saved session exists but could not be confirmed, because a new anonymous sign-in hides every note.
- A recording is never lost: every take goes through `lib/capture.keepTake` into the upload queue before anything else. Android Back, the app going to the background and a cancelled touch keep the take.
- A Realtime channel subscribes only after `await supabase.realtime.setAuth()`. Joined without the sign-in token, it is accepted but receives no row changes, with no error.
- The app does not run the pipeline. It calls `startProcessing` and follows the note row; do not call a model provider from here.
- Screens use `.screen` and stay single-column on phone widths. Bar heights come from `--bars-height` and `--bottom-clearance` on `:root`; `.bottom-nav` is a sibling of the page with `z-index: 200`.
- Every tappable control is at least 48px in both directions.
- Buttons come from `ui/Button`, or `buttonClasses()` on a link; do not style one by hand. Rufous is for the record button and the active tab only: a delete button uses `destructive`.
- Tab screens open with `.screen-header`, sub-screens with `.top-bar`; loading is `.screen-loading`, an empty screen is `.empty-state`, a load failure is `.notice.notice-error` with "Try again".
- No placeholders, anywhere: no `placeholder` attribute (label a field with a `sr-only` label), no sample or suggested content, no stand-in title, no empty box where a picture will be. Show a thing when it exists; until then say what is happening.
- The phone's notebook is the owner's: never record or leave a test note in it. Test the pipeline against a throwaway notebook and the screens against the mock.
- Tab links use `replace`. Back is handled in `src/hooks/useAndroidShell.ts`: close the top sheet or dialog, else go back, exit only from the Timeline.
- Build the APK with JDK 21. Check its signing certificate against the installed app before calling it an in-place upgrade.
