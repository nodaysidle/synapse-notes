/**
 * Recordings waiting to reach the server. Every recording goes through this
 * queue, so a take survives a dropped connection or the app being closed. The
 * list lives in localStorage; the audio itself is in IndexedDB (audioCache).
 */
export interface PendingUpload {
  /** Also the id the note will have, which makes a repeated upload harmless. */
  id: string
  notebookId: string
  userId: string
  mimeType: string
  /** Seconds. */
  duration: number
  createdAt: number
}

const STORAGE_KEY = 'synapse.pendingUploads.v2'
const QUEUE_CHANGED_EVENT = 'synapse:queue-changed'

let activeId: string | null = null

function isPendingUpload(item: unknown): item is PendingUpload {
  if (typeof item !== 'object' || item === null) return false
  const candidate = item as Partial<PendingUpload>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.notebookId === 'string' &&
    typeof candidate.userId === 'string' &&
    typeof candidate.createdAt === 'number'
  )
}

function readQueue(): PendingUpload[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isPendingUpload) : []
  } catch {
    return []
  }
}

function notify(): void {
  window.dispatchEvent(new CustomEvent(QUEUE_CHANGED_EVENT))
}

function writeQueue(queue: PendingUpload[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(queue))
  notify()
}

export function listPendingUploads(): PendingUpload[] {
  return readQueue().sort((a, b) => b.createdAt - a.createdAt)
}

export function enqueueUpload(item: PendingUpload): void {
  writeQueue([...readQueue().filter((queued) => queued.id !== item.id), item])
}

export function removeUpload(id: string): void {
  writeQueue(readQueue().filter((queued) => queued.id !== id))
}

/** The recording being uploaded right now, if any. */
export function activeUploadId(): string | null {
  return activeId
}

export function setActiveUpload(id: string | null): void {
  activeId = id
  notify()
}

export function subscribeQueue(listener: () => void): () => void {
  window.addEventListener(QUEUE_CHANGED_EVENT, listener)
  return () => window.removeEventListener(QUEUE_CHANGED_EVENT, listener)
}
