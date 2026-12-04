import { supabase } from './supabase'
import { startProcessing } from './api'
import { deleteAudioBlob, readAudioBlob } from './audioCache'
import { listPendingUploads, type PendingUpload, removeUpload, setActiveUpload } from './uploadQueue'

const RETRY_EVERY_MS = 30_000

let flushing = false
let flushAgain = false

export function audioExtension(mimeType: string): string {
  const type = mimeType.toLowerCase()
  if (type.includes('ogg')) return 'ogg'
  if (type.includes('mp4') || type.includes('m4a') || type.includes('aac')) return 'm4a'
  if (type.includes('wav')) return 'wav'
  return 'webm'
}

function alreadyExists(error: { message: string }): boolean {
  const status = (error as { statusCode?: string | number }).statusCode
  return String(status) === '409' || /already exists|duplicate/i.test(error.message)
}

/**
 * Uploads one recording and creates its note. Both steps use the recording's
 * own id, so if an earlier attempt got partway, this one finishes the rest
 * instead of failing on what is already there.
 */
async function uploadOne(item: PendingUpload): Promise<void> {
  const blob = await readAudioBlob(item.id)
  if (!blob) {
    // Nothing left to send; drop the entry so it cannot block the queue.
    removeUpload(item.id)
    return
  }

  const mimeType = item.mimeType || blob.type || 'audio/webm'
  const path = `${item.notebookId}/${item.userId}/${item.id}.${audioExtension(mimeType)}`
  const { error: uploadError } = await supabase.storage
    .from('audio')
    .upload(path, blob, { contentType: mimeType })
  if (uploadError && !alreadyExists(uploadError)) throw uploadError

  const { data } = supabase.storage.from('audio').getPublicUrl(path)
  const { error: insertError } = await supabase.from('notes').insert({
    id: item.id,
    workspace_id: item.notebookId,
    created_by: item.userId,
    title: 'New note',
    audio_url: data.publicUrl,
    duration: Math.round(item.duration),
    embedding_status: 'pending',
    created_at: new Date(item.createdAt).toISOString(),
  })
  // 23505: the note row is already there from an earlier attempt.
  if (insertError && insertError.code !== '23505') throw insertError

  removeUpload(item.id)
  await deleteAudioBlob(item.id).catch(() => {})

  // If this call is lost, the notes list starts the note again when it sees
  // one that has been waiting.
  await startProcessing(item.id, 'full').catch((error: unknown) => {
    console.error('Could not start processing:', error)
  })
}

export async function flushUploadQueue(): Promise<void> {
  if (flushing) {
    flushAgain = true
    return
  }
  if (!navigator.onLine) return

  flushing = true
  try {
    do {
      flushAgain = false
      for (const item of listPendingUploads().reverse()) {
        setActiveUpload(item.id)
        try {
          await uploadOne(item)
        } catch (error) {
          console.error('Upload failed; it will be retried:', error)
        }
      }
    } while (flushAgain)
  } finally {
    flushing = false
    setActiveUpload(null)
  }
}

/** Keeps trying while the app is open: at start, on reconnect, on return, and on a timer. */
export function startUploadQueueSync(): () => void {
  const flush = () => void flushUploadQueue()
  const onVisible = () => {
    if (document.visibilityState === 'visible') flush()
  }
  window.addEventListener('online', flush)
  document.addEventListener('visibilitychange', onVisible)
  const timer = window.setInterval(() => {
    if (listPendingUploads().length > 0) flush()
  }, RETRY_EVERY_MS)
  flush()

  return () => {
    window.removeEventListener('online', flush)
    document.removeEventListener('visibilitychange', onVisible)
    window.clearInterval(timer)
  }
}
