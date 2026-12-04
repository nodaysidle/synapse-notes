# src/utils/

## Responsibility
Pure utility functions with no side effects or React dependencies.

## Modules
- **formatting.ts** — `formatDateShort(dateStr)` → locale date string; `formatDurationPadded(ms)` → `"MM:SS"` padded string used in recorder UI.
- **textAnalysis.ts** — `analyzeText(text)` → extracts keywords by stripping stop-words and counting frequency; mood analysis drives `GraphView` node colors.
- **similarity.ts** — `parseEmbedding(value)` → tolerant 768-d vector parser (array or pgvector string form); `cosineSimilarity(a, b)` → pairwise score driving `GraphView` edges.

## Integration
- Consumed by: `pages/GraphView`, `pages/Home`, `pages/NotesList`, `pages/Record`, `pages/Gallery`
- No external dependencies
