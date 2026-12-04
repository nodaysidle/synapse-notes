import { supabase } from './supabase'
import { processNote } from './edgeFunctions'
import { deleteAudioBlob, readAudioBlob } from './audioCache'
import {
  bumpUploadAttempts,
  listPendingUploads,
  refreshQueueListeners,
  removeUpload,
} from './uploadQueue'

const MAX_AUTO_ATTEMPTS = 10

let flushing = false

function audioExtension(mimeType: string): string {
  const t = mimeType.toLowerCase()
  if (t.includes('ogg')) return 'ogg'
  if (t.includes('mp4') || t.includes('m4a')) return 'mp4'
  if (t.includes('wav')) return 'wav'
  return 'webm'
}

async function flushOne(id: string): Promise<void> {
  const item = listPendingUploads().find((q) => q.id === id)
  if (!item) return

  const blob = await readAudioBlob(item.id).catch(() => null)
  if (!blob) {
    removeUpload(item.id)
    return
  }

  try {
    const filename = `${item.workspaceId}/${item.userId}/${item.createdAt}.${audioExtension(item.mimeType)}`
    const { error: uploadError } = await supabase.storage
      .from('audio')
      .upload(filename, blob, { contentType: item.mimeType || 'audio/webm' })
    if (uploadError) throw uploadError

    const { data: { publicUrl } } = supabase.storage.from('audio').getPublicUrl(filename)

    const { data: note, error: noteError } = await supabase
      .from('notes')
      .insert({
        workspace_id: item.workspaceId,
        created_by: item.userId,
        title: `Note - ${new Date(item.createdAt).toLocaleDateString()}`,
        audio_url: publicUrl,
        duration: Math.round(item.duration),
        embedding_status: 'pending',
      })
      .select()
      .single()
    if (noteError) throw noteError

    removeUpload(item.id)
    await deleteAudioBlob(item.id).catch(() => {})

    await processNote(note.id, blob, publicUrl).catch((err) => {
      console.error('Background processing failed for queued note:', err)
    })
  } catch (err) {
    console.error('Queued upload failed, will retry when online:', err)
    bumpUploadAttempts(item.id)
  }
}

export async function flushUploadQueue(): Promise<void> {
  if (flushing || !navigator.onLine) return
  flushing = true
  try {
    const pending = listPendingUploads().filter((q) => q.attempts < MAX_AUTO_ATTEMPTS)
    for (const item of pending) {
      await flushOne(item.id)
    }
  } finally {
    flushing = false
    refreshQueueListeners()
  }
}

export function startUploadQueueSync(): () => void {
  const handleOnline = () => {
    void flushUploadQueue()
  }
  window.addEventListener('online', handleOnline)
  void flushUploadQueue()
  return () => window.removeEventListener('online', handleOnline)
}
