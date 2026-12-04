export type PendingUploadStatus = 'pending_upload'

export interface PendingUpload {
  id: string
  workspaceId: string
  userId: string
  mimeType: string
  duration: number
  createdAt: number
  attempts: number
  status: PendingUploadStatus
}

export type NewPendingUpload = Omit<PendingUpload, 'attempts' | 'status'>

const STORAGE_KEY = 'synapse.pendingUploads.v1'
const QUEUE_CHANGED_EVENT = 'synapse:queue-changed'

export function newQueueId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `q-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function readQueue(): PendingUpload[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is PendingUpload =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as PendingUpload).id === 'string' &&
        typeof (item as PendingUpload).workspaceId === 'string'
    )
  } catch {
    return []
  }
}

function writeQueue(queue: PendingUpload[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue))
  } catch {
    // Quota failures are non-fatal; the IndexedDB blob cache still holds audio.
  }
  window.dispatchEvent(new CustomEvent(QUEUE_CHANGED_EVENT))
}

function notify(): void {
  window.dispatchEvent(new CustomEvent(QUEUE_CHANGED_EVENT))
}

export function listPendingUploads(): PendingUpload[] {
  return readQueue().sort((a, b) => b.createdAt - a.createdAt)
}

export function enqueueUpload(item: NewPendingUpload): PendingUpload {
  const entry: PendingUpload = { ...item, attempts: 0, status: 'pending_upload' }
  writeQueue([...readQueue().filter((q) => q.id !== entry.id), entry])
  return entry
}

export function removeUpload(id: string): void {
  writeQueue(readQueue().filter((q) => q.id !== id))
}

export function bumpUploadAttempts(id: string): void {
  writeQueue(readQueue().map((q) => (q.id === id ? { ...q, attempts: q.attempts + 1 } : q)))
}

export function resetUploadAttempts(id: string): void {
  writeQueue(readQueue().map((q) => (q.id === id ? { ...q, attempts: 0 } : q)))
}

export function subscribeQueue(listener: (items: PendingUpload[]) => void): () => void {
  const handler = () => listener(listPendingUploads())
  window.addEventListener(QUEUE_CHANGED_EVENT, handler)
  return () => window.removeEventListener(QUEUE_CHANGED_EVENT, handler)
}

export function refreshQueueListeners(): void {
  notify()
}
