import { cacheAudioBlob } from './audioCache'
import type { Take } from './recorder'
import { flushUploadQueue } from './syncUploads'
import { enqueueUpload } from './uploadQueue'

/**
 * Keeps a finished recording: first on the device, then in the upload queue.
 * It resolves as soon as the take is safe locally; the upload carries on by
 * itself and survives the app being closed.
 */
export async function keepTake(take: Take, owner: { userId: string; notebookId: string }): Promise<void> {
  const id = crypto.randomUUID()
  await cacheAudioBlob(id, take.blob)
  enqueueUpload({
    id,
    notebookId: owner.notebookId,
    userId: owner.userId,
    mimeType: take.mimeType,
    duration: take.durationMs / 1000,
    createdAt: Date.now(),
  })
  void flushUploadQueue()
}
