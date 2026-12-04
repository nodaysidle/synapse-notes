# src/components/ui/

## Responsibility
The small UI kit, exported from `index.ts`.

## Components
- **Button** — `primary` (filled), `secondary` (outlined), `ghost` (text) and `destructive` (delete); sizes `sm` (48px) and `md` (52px); `loading` state. `buttonClasses()` gives a link the same look.
- **Spinner** — a labelled busy indicator.
- **Sheet** — a bottom sheet for a short list of actions.
- **Dialog** — a confirmation. A `destructive` dialog puts focus on Cancel.
- **Snackbar** — `SnackbarProvider` and `useSnackbar().show(text)` for one-line messages above the bars.

## Rules
- Every tappable control is at least 48px high and wide.
- `Sheet` and `Dialog` register with `lib/modalStack`, so Android Back closes them before it changes screen.
