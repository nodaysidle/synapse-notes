---
paths:
  - "supabase/**"
---

# supabase

- All model calls happen in Edge Functions; no provider key ever reaches `frontend/` or the APK. One module per provider in `functions/_shared/`: `mistral.ts` (speech to text), `deepseek.ts` (Distill), `anthropic.ts` (Ask, Distill fallback), `openrouter.ts` (embeddings, pictures, speech-to-text fallback). Call providers through `providerFetch` in `_shared/http.ts` so every call has a timeout, and give each step a fallback on a different provider with `firstSuccess`.
- Keep note and question embeddings on `google/gemini-embedding-001` at 768 dimensions unless a migration and full re-embedding are approved.
- The app is single-person with anonymous sign-in. Functions identify the caller with `requireCaller` in `_shared/auth.ts` and take the notebook from it, never from the request body.
- `process-note` owns the pipeline and writes progress to `notes.processing_stage`; the app only starts it and follows the row over Realtime.
- Treat migrations as persistent data changes; verify carefully before modifying.
