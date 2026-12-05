import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BackIcon } from '../components/icons'
import { useDeskShell } from '../components/Layout'
import { NoteCard } from '../components/NoteCard'
import { Button, Spinner } from '../components/ui'
import { useNotes, withoutCard } from '../contexts/NotesContext'
import { useGoBack } from '../hooks/useGoBack'
import type { Note } from '../lib/database.types'
import { hapticSelect } from '../lib/haptics'
import { formatDay } from '../utils/formatting'

/** The route segment for notes that belong to no thread. */
const LOOSE = '_loose'

interface Thread {
  tag: string
  /** Newest first. */
  notes: Note[]
}

/** Groups notes by tag. A note with several tags appears in each thread. */
function buildThreads(notes: Note[]): { threads: Thread[]; loose: Note[] } {
  const byTag = new Map<string, Note[]>()
  const loose: Note[] = []
  for (const note of notes) {
    if (note.tags.length === 0) {
      if (note.embedding_status === 'completed') loose.push(note)
      continue
    }
    for (const tag of note.tags) byTag.set(tag, [...(byTag.get(tag) ?? []), note])
  }
  const threads = [...byTag.entries()]
    .map(([tag, tagged]) => ({ tag, notes: tagged }))
    // Biggest threads first; among equals, the most recently added to.
    .sort((a, b) => b.notes.length - a.notes.length || b.notes[0].created_at.localeCompare(a.notes[0].created_at))
  return { threads, loose }
}

function threadTitle(tag: string): string {
  return tag === LOOSE ? 'Loose notes' : tag.charAt(0).toUpperCase() + tag.slice(1)
}

function ThreadTile({ tag, notes }: Thread) {
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set())
  const covers = notes.filter((note) => note.image_url && !broken.has(note.image_url)).slice(0, 3)
  const markBroken = (url: string | null) => {
    if (url) setBroken((seen) => new Set(seen).add(url))
  }
  return (
    <Link to={`/threads/${encodeURIComponent(tag)}`} onClick={() => hapticSelect()} className="card">
      {/* One picture fills the tile; with more, the newest leads and the rest stack beside it. */}
      <div className="picture flex aspect-[4/3] w-full gap-px">
        {covers.slice(0, 1).map((note) => (
          <img
            key={note.id}
            src={note.image_url ?? undefined}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => markBroken(note.image_url)}
            className="min-w-0 flex-[2]"
          />
        ))}
        {covers.length > 1 && (
          <div className="flex min-w-0 flex-1 flex-col gap-px">
            {covers.slice(1).map((note) => (
              <img
                key={note.id}
                src={note.image_url ?? undefined}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => markBroken(note.image_url)}
                className="min-h-0 flex-1"
              />
            ))}
          </div>
        )}
      </div>
      <div className="p-3.5">
        <h2 className="font-display clamp-1 text-lg font-semibold leading-snug text-md3-on-surface">{threadTitle(tag)}</h2>
        <p className="text-faint mt-0.5 text-xs">
          {notes.length === 1 ? '1 note' : `${notes.length} notes`} · {formatDay(notes[0].created_at)}
        </p>
      </div>
    </Link>
  )
}

export function Threads() {
  const { notes, status, reload } = useNotes()
  const { searchQuery } = useDeskShell()
  const { threads, loose } = useMemo(() => buildThreads(notes), [notes])
  const older = withoutCard(notes).length

  const trimmed = searchQuery.trim().toLowerCase()
  const visibleThreads = useMemo(() => {
    if (!trimmed) return threads
    return threads.filter(
      (thread) =>
        thread.tag.toLowerCase().includes(trimmed) ||
        thread.notes.some((note) => note.title.toLowerCase().includes(trimmed)),
    )
  }, [threads, trimmed])

  return (
    <div className="screen">
      <header className="screen-header">
        <h1 className="screen-title">Threads</h1>
        <p className="text-soft mt-1 text-sm">Your notes, gathered by what they are about.</p>
      </header>

      {status === 'loading' && notes.length === 0 && (
        <div className="screen-loading">
          <Spinner label="Loading your threads" />
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="notice notice-error mb-4 flex items-center gap-3">
          <p className="min-w-0 flex-1">Your threads could not be loaded. Check your connection.</p>
          <Button size="sm" variant="secondary" className="shrink-0" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        {visibleThreads.map((thread) => (
          <ThreadTile key={thread.tag} {...thread} />
        ))}
        {!trimmed && loose.length > 0 && threads.length > 0 && <ThreadTile tag={LOOSE} notes={loose} />}
      </div>

      {status === 'ready' && visibleThreads.length === 0 && (
        <div className="empty-state">
          <p className="headline">{trimmed ? 'No matching threads' : 'No threads yet'}</p>
          <p className="text-soft mt-3 max-w-[19rem] text-base leading-relaxed">
            {trimmed
              ? `Nothing in your threads matches “${searchQuery.trim()}”.`
              : older > 0
                ? 'Your older notes have no tags. Upgrade them from Notes and they will gather here.'
                : 'Each note gets a few tags when it is written up. Notes that share a tag gather here.'}
          </p>
        </div>
      )}
    </div>
  )
}

export function ThreadDetail() {
  const { tag = '' } = useParams<{ tag: string }>()
  const goBack = useGoBack('/threads')
  const { notes, status, reload } = useNotes()

  const inThread = useMemo(
    () =>
      tag === LOOSE
        ? notes.filter((note) => note.tags.length === 0 && note.embedding_status === 'completed')
        : notes.filter((note) => note.tags.includes(tag)),
    [notes, tag],
  )

  return (
    <div className="screen">
      <div className="top-bar">
        <button
          type="button"
          onClick={goBack}
          className="icon-button"
          aria-label="Back"
        >
          <BackIcon />
        </button>
      </div>
      <header className="screen-header">
        <h1 className="screen-title break-words">{threadTitle(tag)}</h1>
        {inThread.length > 0 && (
          <p className="text-soft mt-1 text-sm">{inThread.length === 1 ? '1 note' : `${inThread.length} notes`}</p>
        )}
      </header>

      {status === 'loading' && notes.length === 0 && (
        <div className="screen-loading">
          <Spinner label="Loading this thread" />
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="notice notice-error mb-4 flex items-center gap-3">
          <p className="min-w-0 flex-1">This thread could not be loaded. Check your connection.</p>
          <Button size="sm" variant="secondary" className="shrink-0" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      <div className="space-y-3">
        {inThread.map((note) => (
          <NoteCard key={note.id} note={note} showDay />
        ))}
      </div>

      {status === 'ready' && inThread.length === 0 && (
        <div className="empty-state">
          <p className="headline">Nothing in this thread</p>
          <p className="text-soft mt-3 max-w-[19rem] text-base leading-relaxed">
            Its notes were deleted, or their tags changed.
          </p>
        </div>
      )}
    </div>
  )
}
