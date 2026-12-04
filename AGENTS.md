# Synapse-Notes

NODAYSIDLE quality bar: 9.7/10. Ship installable, polished apps. Finished beats fancy. Verified beats assumed.

## Rules

- Subsystem rules live in `.claude/rules/` (path-scoped to `frontend/`, `supabase/`, `assets/`, `docs/`).
- Never put the Supabase service-role key or a model provider key (Mistral, DeepSeek, Anthropic, OpenRouter) in `frontend/`; never commit secrets or local credentials.
- Zero TypeScript `any`; type all Supabase RPC results and edge function payloads.
- Keep `AGENTS.md` files operational and true to live files: no progress logs, task history or implementation receipts.
- Ask for explicit NDI approval before any action that can destroy, expose, publish, spend, deploy, or permanently alter project state:
  - new dependencies, dependency upgrades, framework swaps, runtime changes, generated migration scripts;
  - deleting files, directories, branches, tags, releases, backups, databases, caches, or generated assets outside normal build output; destructive cleanup (`rm -rf`, `git clean`, `reset --hard`, database or cache wipes) without named scope;
  - force-push, history rewrite, or merging to `main` (pushing branches only when requested);
  - publishing releases, packages, installers, app bundles, websites, docs, or mobile builds;
  - deployment, production config, DNS, Vercel/Supabase/cloud settings, or webhook changes;
  - credential, token, signing, notarization, keychain, permission, entitlement, or billing changes;
  - installing or moving artifacts outside the repo, including `/Applications`.
- If unsure, stop and ask. Do not guess.
