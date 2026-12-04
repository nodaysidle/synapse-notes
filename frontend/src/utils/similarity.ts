export function parseEmbedding(value: unknown): number[] | null {
  if (Array.isArray(value)) {
    const vector = value.filter(
      (n): n is number => typeof n === 'number' && Number.isFinite(n)
    )
    return vector.length > 0 ? vector : null
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return null
    try {
      const parsed: unknown = JSON.parse(trimmed)
      return Array.isArray(parsed) ? parseEmbedding(parsed) : null
    } catch {
      return null
    }
  }
  return null
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}
