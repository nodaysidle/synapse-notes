import { useState } from 'react'
import { Link } from 'react-router-dom'
import { isInProgress, retryMode } from '../contexts/NotesContext'
import { startProcessing } from '../lib/api'
import type { Note } from '../lib/database.types'
import { formatDay, formatLength, formatMoment, formatTime } from '../utils/formatting'
import { ChevronIcon, TodoIcon } from './icons'
import { StageProgress, stageLabel } from './StageProgress'
import { Button, useSnackbar } from './ui'

type Titled = Pick<Note, 'title'> & { transcript?: string | null }

function ownTitle(note: Titled): string | null {
  return note.title && note.title !== 'New note' && !note.title.startsWith('Note - ') ? note.title : null
}

/** Whether the note has words of its own to show: a title, or at least its text. */
export function hasWords(note: Titled): boolean {
  return Boolean(ownTitle(note) || note.transcript?.trim())
}

/** What to call a note: its title, else its opening words, else what it is. */
export function displayTitle(note: Titled): string {
  const title = ownTitle(note)
  if (title) return title
  const opening = note.transcript?.trim().split(/\s+/).slice(0, 7).join(' ')
  return opening ? `${opening}…` : 'Recording'
}

/** A note's picture. Draws nothing when there is no picture: never an empty box. */
export function Picture({ src, className }: { src: string | null; className: string }) {
  // Remembered per address, so a new picture is tried even after one failed.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  if (!src || brokenUrl === src) return null
  return (
    <div className={`picture ${className}`}>
      <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBrokenUrl(src)} />
    </div>
  )
}

interface NoteRowProps {
  id: string
  title: string
  transcript?: string | null
  imageUrl: string | null
  createdAt: string
  badge?: number
}

/** Compact linked note row used inside divided lists (Connections and Ask sources). */
export function NoteRow({ id, title, transcript, imageUrl, createdAt, badge }: NoteRowProps) {
  return (
    <Link
      to={`/notes/${id}`}
      className="flex min-h-[4rem] items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 active:bg-md3-surface-container-high"
    >
      <Picture src={imageUrl} className="h-11 w-11 shrink-0 rounded-md3-sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {badge !== undefined && (
            <span className="inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-md3-primary-container px-1.5 text-xs font-semibold text-md3-on-primary-container">
              {badge}
            </span>
          )}
          <p className="font-display clamp-1 text-base font-semibold leading-snug text-md3-on-surface">
            {displayTitle({ title, transcript })}
          </p>
        </div>
        <p className="text-faint mt-0.5 text-xs">{formatDay(createdAt)}</p>
      </div>
      <ChevronIcon className="text-faint h-5 w-5 shrink-0" />
    </Link>
  )
}

function Meta({ note, showDay }: { note: Note; showDay?: boolean }) {
  const length = formatLength(note.duration)
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <span className="text-faint text-xs">
        {showDay ? formatMoment(note.created_at) : formatTime(note.created_at)}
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
  /** Include the day before the time when the list is not grouped by day. */
  showDay?: boolean
}

/** One note as a memory card: picture, title, the gist, and where it belongs. */
export function NoteCard({ note, hero = false, showDay = false }: NoteCardProps) {
  const { show } = useSnackbar()
  const [retrying, setRetrying] = useState(false)
  const working = isInProgress(note)
  const failed = note.embedding_status === 'failed'
  const gist = note.summary || note.transcript || note.content
  const showHero = hero && Boolean(note.image_url)
  // Until a note has words of its own, its heading says what is happening to it.
  const untitled = working && !hasWords(note)

  const retry = async () => {
    setRetrying(true)
    try {
      await startProcessing(note.id, retryMode(note))
    } catch (error) {
      console.error('Retry failed:', error)
      show('This note could not be written up. Check your connection and try again.')
    } finally {
      setRetrying(false)
    }
  }

  return (
    <article className="card">
      <Link to={`/notes/${note.id}`} className="block transition-colors duration-150 active:bg-md3-surface-container-high">
        {showHero && <Picture src={note.image_url} className="aspect-[3/2] w-full" />}
        <div className="flex gap-3.5 p-3.5">
          {!showHero && (
            <Picture src={note.image_url} className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-md3-sm" />
          )}
          <div className="min-w-0 flex-1">
            <h3
              className={`font-display clamp-2 font-semibold text-md3-on-surface ${showHero ? 'text-[1.375rem] leading-7' : 'text-lg leading-snug'}`}
            >
              {untitled ? `${stageLabel(note)}…` : displayTitle(note)}
            </h3>
            {working ? (
              <div className="mt-2.5">
                <StageProgress note={note} labelHidden={untitled} />
              </div>
            ) : (
              <>
                {gist && <p className="text-soft clamp-2 mt-1 text-sm leading-snug">{gist}</p>}
                <Meta note={note} showDay={showDay} />
              </>
            )}
          </div>
        </div>
      </Link>

      {failed && (
        <div className="flex items-center gap-3 border-t border-md3-outline-variant px-3.5 py-2">
          <p className="min-w-0 flex-1 text-sm text-md3-error">
            {note.processing_error ?? 'This note could not be written up.'}
          </p>
          <Button size="sm" variant="secondary" className="shrink-0" onClick={retry} loading={retrying}>
            Try again
          </Button>
        </div>
      )}
    </article>
  )
}
