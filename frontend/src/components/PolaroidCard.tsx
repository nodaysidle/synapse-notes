import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Note, ProcessingStage } from '../lib/database.types'
import type { PendingUpload } from '../lib/uploadQueue'
import { formatLength, formatTime } from '../utils/formatting'
import { displayTitle, hasWords } from './NoteCard'
import { stageLabel } from './StageProgress'

const STAGES: Array<{ key: ProcessingStage; label: string }> = [
  { key: 'transcribing', label: 'Transcribing' },
  { key: 'distilling', label: 'Writing it up' },
  { key: 'painting', label: 'Painting' },
]

function StagePips({ current, firstLabel }: { current: number; firstLabel?: string }) {
  return (
    <div className="mt-3" role="status" aria-live="polite">
      <div className="flex gap-1.5" aria-hidden="true">
        {STAGES.map((stage, index) => (
          <span
            key={stage.key}
            className="stage-step"
            data-state={index < current ? 'done' : index === current ? 'active' : 'todo'}
          />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[0.7rem] tracking-wide">
        {STAGES.map((stage, index) => {
          const text = index === 0 && firstLabel ? firstLabel : stage.label
          const active = index === current
          const done = index < current
          return (
            <span
              key={stage.key}
              className={`whitespace-nowrap ${
                active
                  ? 'font-semibold text-md3-primary'
                  : done
                    ? 'text-md3-on-surface-variant'
                    : 'text-faint'
              }`}
            >
              {text}
            </span>
          )
        })}
      </div>
    </div>
  )
}

/** A recording waiting on this phone to upload, rendered as a Developing Polaroid. */
export function PendingPolaroidCard({ upload, uploading }: { upload: PendingUpload; uploading: boolean }) {
  const status = uploading ? 'Uploading…' : 'Saved offline'
  const length = formatLength(upload.duration)

  return (
    <article className="polaroid-card">
      <div className="polaroid-media relative aspect-[3/2] w-full flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-md3-surface-container-high/80 via-md3-surface-container to-md3-surface-container-lowest" />
        <div className="relative z-10 flex flex-col items-center gap-1.5 px-4 text-center">
          <span
            className={`inline-flex items-center gap-2 rounded-full bg-md3-surface-container-lowest/80 px-3 py-1 text-xs font-semibold text-md3-primary ${
              uploading ? 'animate-pulse' : ''
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-md3-primary" />
            {status}
          </span>
          {length && <span className="text-faint text-xs tabular-nums">{length}</span>}
        </div>
      </div>

      <div className="p-3.5">
        <h3 className="font-display text-lg font-semibold leading-snug text-md3-on-surface">{status}</h3>
        <StagePips current={0} firstLabel={uploading ? 'Uploading' : 'Saved offline'} />
        {!uploading && (
          <p className="text-soft mt-2.5 text-xs leading-snug">
            Uploads automatically when back online. Nothing is lost.
          </p>
        )}
      </div>
    </article>
  )
}

/** An in-progress note developing live as Realtime delivers transcript, summary, tags, and risograph art. */
export function DevelopingPolaroidCard({ note }: { note: Note }) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!note.image_url) setLoadedUrl(null)
  }, [note.image_url])

  const stageIndex = note.processing_stage
    ? STAGES.findIndex((stage) => stage.key === note.processing_stage)
    : 0
  const current = stageIndex >= 0 ? stageIndex : 0
  const hasImage = Boolean(note.image_url && brokenUrl !== note.image_url)
  const imageReady = hasImage && loadedUrl === note.image_url
  const untitled = !hasWords(note)
  const length = formatLength(note.duration)

  return (
    <article className="polaroid-card">
      <Link to={`/notes/${note.id}`} className="block transition-colors duration-150 active:bg-md3-surface-container-high/40">
        <div className="polaroid-media relative aspect-[3/2] w-full overflow-hidden">
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-md3-surface-container-high/80 via-md3-surface-container to-md3-surface-container-lowest transition-opacity duration-700 ${
              imageReady ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <span className="inline-flex animate-pulse items-center gap-2 rounded-full bg-md3-surface-container-lowest/80 px-3 py-1 text-xs font-semibold text-md3-primary">
              <span className="h-2 w-2 rounded-full bg-md3-primary" />
              {stageLabel(note)}…
            </span>
          </div>

          {hasImage && (
            <img
              src={note.image_url ?? undefined}
              alt=""
              decoding="async"
              onLoad={() => setLoadedUrl(note.image_url)}
              onError={() => setBrokenUrl(note.image_url)}
              className={`h-full w-full object-cover transition-opacity duration-700 ease-out ${
                imageReady ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}
        </div>

        <div className="p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display clamp-2 text-[1.25rem] font-semibold leading-snug text-md3-on-surface">
              {untitled ? `${stageLabel(note)}…` : displayTitle(note)}
            </h3>
            <span className="text-faint shrink-0 text-xs tabular-nums">
              {formatTime(note.created_at)}
              {length ? ` · ${length}` : ''}
            </span>
          </div>

          {note.summary && (
            <p className="text-soft clamp-2 mt-1.5 text-sm leading-snug">{note.summary}</p>
          )}

          {note.tags.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {note.tags.slice(0, 3).map((tag) => (
                <span key={tag} className="chip">
                  {tag}
                </span>
              ))}
            </div>
          )}

          <StagePips current={current} />
        </div>
      </Link>
    </article>
  )
}

export default DevelopingPolaroidCard
