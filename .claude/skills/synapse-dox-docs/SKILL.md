---
name: synapse-dox-docs
description: Load when adding, editing, moving or auditing AGENTS.md files in synapse-notes (the DOX self-documenting hierarchy).
---

# DOX AGENTS.md hierarchy

After meaningful edits elsewhere:

1. Update the closest relevant `AGENTS.md` only if a durable local contract, file responsibility, verification command, or gotcha changed.
2. Keep docs concise and true to live files.

Child docs may specialize their parent's rules; they may not weaken parent rules or the NODAYSIDLE law. Create a child `AGENTS.md` only for a durable boundary with distinct ownership, rules, verification, or architecture. Do not document generated folders such as `dist/`, `node_modules/`, `target/`, `.build/`, `artifacts/`, `.git/`, or release outputs.

Verify a docs-only `AGENTS.md` change with:

- `find . -name AGENTS.md -not -path './.git/*' -not -path './node_modules/*' -not -path './src-tauri/target/*' -not -path './target/*' -not -path './.build/*' | sort`
- `git status --short`
- confirm no product source/config files changed unless explicitly intended.

Reusable read-only audit prompts live in `prompts/` (`dox-audit.md` audits this hierarchy).
