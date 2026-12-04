import { useState } from 'react'
import { Link } from 'react-router-dom'
import { isInProgress, retryMode } from '../contexts/NotesContext'
import { startProcessing } from '../lib/api'
import type { Note } from '../lib/database.types'
import { formatLength, formatTime } from '../utils/formatting'
import { RetryIcon, TodoIcon } from './icons'
import { StageProgress } from './StageProgress'

/** What to call a note that has no generated title yet. */
export function displayTitle(note: Note): string {
  if (note.title && note.title !== 'New note' && !note.title.startsWith('Note - ')) return note.title
  const opening = note.transcript?.trim().split(/\s+/).slice(0, 7).join(' ')
  return opening ? `${opening}…` : 'New note'
}

export function Picture({ note, className }: { note: Note; className: string }) {
  // Remembered per address, so a new picture is tried even after one failed.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const broken = brokenUrl === note.image_url
  const waiting = isInProgress(note) && !note.image_url
  return (
    <div className={`picture ${waiting ? 'picture-pending' : ''} ${className}`}>
      {note.image_url && !broken && (
        <img src={note.image_url} alt="" loading="lazy" decoding="async" onError={() => setBrokenUrl(note.image_url)} />
      )}
    </div>
  )
}

function Meta({ note, showDay }: { note: Note; showDay?: string }) {
  const length = formatLength(note.duration)
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <span className="text-faint text-xs">
        {showDay ? `${showDay} · ` : ''}
        {formatTime(note.created_at)}
        {length ? ` · ${length}` : ''}
      </span>
      {note.tags.slice(0, 2).map((tag) => (
        <span key={tag} className="chip">
          {tag}
        </span>
      ))}
      {note.action_items.length > 0 && (
        <span className="chip gap-1 !bg-md3-primary-container !text-md3-on-primary-container">
          <TodoIcon className="h-3 w-3" strokeWidth={2.5} />
          {note.action_items.length}
          <span className="sr-only">{note.action_items.length === 1 ? 'to-do' : 'to-dos'}</span>
        </span>
      )}
    </div>
  )
}

interface NoteCardProps {
  note: Note
  /** Lead with a wide picture. Used for the newest note. */
  hero?: boolean
  /** Shown before the time when the list is not grouped by day. */
  day?: string
}

/** One note as a memory card: picture, title, the gist, and where it belongs. */
export function NoteCard({ note, hero = false, day }: NoteCardProps) {
  const [retrying, setRetrying] = useState(false)
  const working = isInProgress(note)
  const failed = note.embedding_status === 'failed'
  const gist = note.summary || note.transcript || note.content

  const retry = async () => {
    setRetrying(true)
    try {
      await startProcessing(note.id, retryMode(note))
    } catch (error) {
      console.error('Retry failed:', error)
    } finally {
      setRetrying(false)
    }
  }

  return (
    <article className="card">
      <Link to={`/notes/${note.id}`} className="block active:bg-md3-surface-container-high">
        {hero && note.image_url && <Picture note={note} className="aspect-[16/9] w-full" />}
        <div className="flex gap-3.5 p-3.5">
          {!(hero && note.image_url) && <Picture note={note} className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-2xl" />}
          <div className="min-w-0 flex-1">
            <h3 className={`clamp-2 font-semibold text-md3-on-surface ${hero ? 'text-lg leading-6' : 'text-base leading-snug'}`}>
              {displayTitle(note)}
            </h3>
            {working ? (
              <div className="mt-2.5">
                <StageProgress note={note} />
              </div>
            ) : (
              <>
                {gist && <p className="text-soft clamp-2 mt-1 text-sm leading-snug">{gist}</p>}
                <Meta note={note} showDay={day} />
              </>
            )}
          </div>
        </div>
      </Link>

      {failed && (
        <div className="flex items-center gap-3 border-t border-md3-outline-variant px-3.5 py-1.5">
          <p className="min-w-0 flex-1 text-sm text-md3-error">
            {note.processing_error ?? 'This note could not be processed.'}
          </p>
          <button
            type="button"
            onClick={retry}
            disabled={retrying}
            className="flex min-h-[48px] shrink-0 items-center gap-2 rounded-full px-3 text-sm font-semibold text-md3-on-surface disabled:opacity-50"
          >
            <RetryIcon className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
            Try again
          </button>
        </div>
      )}
    </article>
  )
}
