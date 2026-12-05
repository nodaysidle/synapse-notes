import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { isInProgress, useNotes } from '../contexts/NotesContext'
import type { ProcessingStage } from '../lib/database.types'
import { hapticSelect } from '../lib/haptics'
import { activeUploadId, listPendingUploads, subscribeQueue, type PendingUpload } from '../lib/uploadQueue'
import { ChevronIcon } from './icons'
import { stageLabel } from './StageProgress'

const STAGES: ProcessingStage[] = ['transcribing', 'distilling', 'painting']

interface LiveTapeStripProps {
  hidden?: boolean
}

/**
 * Compact developing indicator docked above the bottom bar whenever an upload is
 * queued or a note is processing while the user is browsing another lens or note.
 */
export default function LiveTapeStrip({ hidden = false }: LiveTapeStripProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { notes } = useNotes()
  const [uploads, setUploads] = useState<PendingUpload[]>(() => listPendingUploads())
  const [uploadingId, setUploadingId] = useState<string | null>(() => activeUploadId())

  useEffect(() => {
    const sync = () => {
      setUploads(listPendingUploads())
      setUploadingId(activeUploadId())
    }
    sync()
    return subscribeQueue(sync)
  }, [])

  // On `/`, PolaroidCard already renders at index 0 of the Notes desk.
  if (hidden || pathname === '/') return null

  const processing = notes.filter(isInProgress)
  const total = uploads.length + processing.length
  if (total === 0) return null

  // If the user is already viewing the single processing note, no need for a duplicate banner.
  if (uploads.length === 0 && processing.length === 1 && pathname === `/notes/${processing[0].id}`) {
    return null
  }

  const activeUpload = uploads[0] ?? null
  const activeNote = processing[0] ?? null
  const currentStep = activeUpload
    ? 0
    : activeNote?.processing_stage
      ? STAGES.indexOf(activeNote.processing_stage)
      : -1

  let label = 'Processing note…'
  if (activeUpload) {
    label = activeUpload.id === uploadingId ? 'Uploading recording…' : 'Saved offline · waiting to upload'
  } else if (activeNote) {
    label = `${stageLabel(activeNote)}…`
  }

  const target = uploads.length > 0 || processing.length > 1 || !activeNote ? '/' : `/notes/${activeNote.id}`

  const handleOpen = () => {
    hapticSelect()
    navigate(target)
  }

  return (
    <div className="live-tape-strip" role="status" aria-live="polite">
      <button
        type="button"
        onClick={handleOpen}
        className="mx-auto flex w-full max-w-[34rem] items-center gap-3 rounded-md3-lg border border-md3-outline-variant bg-md3-surface-container-high px-3.5 py-2.5 text-left shadow-elevation-2 transition-transform duration-150 active:scale-[0.985]"
      >
        <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-md3-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="clamp-1 text-xs font-semibold text-md3-on-surface">{label}</span>
            {total > 1 && (
              <span className="shrink-0 rounded-full bg-md3-primary-container px-1.5 py-0.5 text-[11px] font-semibold text-md3-on-primary-container">
                {total}
              </span>
            )}
          </div>
          <div className="mt-1.5 flex gap-1" aria-hidden="true">
            {STAGES.map((stage, index) => (
              <span
                key={stage}
                className="stage-step"
                data-state={index < currentStep ? 'done' : index === currentStep ? 'active' : 'todo'}
              />
            ))}
          </div>
        </div>
        <ChevronIcon className="h-4 w-4 shrink-0 text-md3-on-surface-variant" />
      </button>
    </div>
  )
}
