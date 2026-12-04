import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AudioPlayer from '../components/AudioPlayer'
import {
  BackIcon,
  DownloadIcon,
  EditIcon,
  ImageIcon,
  MoreIcon,
  TodoIcon,
  TrashIcon,
} from '../components/icons'
import { displayTitle, NoteRow, Picture } from '../components/NoteCard'
import { StageProgress } from '../components/StageProgress'
import { Button, Dialog, Sheet, Spinner, useSnackbar } from '../components/ui'
import { isInProgress, retryMode, useNotes } from '../contexts/NotesContext'
import { deleteNote, findConnections, type NoteMatch, startProcessing } from '../lib/api'
import type { Note } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { useGoBack } from '../hooks/useGoBack'
import { formatLength, formatMoment } from '../utils/formatting'
import { saveImageToDevice } from '../utils/saveImageToDevice'

/**
 * Notes less alike than this are not worth calling a connection. Measured on
 * sample notes with the embedding model in use: related pairs scored 0.65 to
 * 0.80, unrelated pairs 0.43 to 0.65.
 */
const CONNECTION_FLOOR = 0.66
const LONG_TRANSCRIPT = 700

function Connections({ note }: { note: Note }) {
  const [matches, setMatches] = useState<NoteMatch[]>([])
  const ready = note.embedding_status === 'completed'

  useEffect(() => {
    setMatches([])
    if (!ready) return
    let cancelled = false
    findConnections(note.id)
      .then((found) => {
        if (!cancelled) setMatches(found.filter((match) => match.similarity >= CONNECTION_FLOOR).slice(0, 3))
      })
      .catch((error: unknown) => console.error('Could not load connections:', error))
    return () => {
      cancelled = true
    }
  }, [note.id, ready])

  if (matches.length === 0) return null

  return (
    <section className="mt-6">
      <h2 className="eyebrow mb-2">Connects to</h2>
      <div className="card divide-y divide-md3-outline-variant/70">
        {matches.map((match) => (
          <NoteRow
            key={match.id}
            id={match.id}
            title={match.title}
            transcript={match.transcript}
            imageUrl={match.image_url}
            createdAt={match.created_at}
          />
        ))}
      </div>
    </section>
  )
}

function Editor({ note, onDone }: { note: Note; onDone: () => void }) {
  const { show } = useSnackbar()
  const original = note.transcript ?? note.content ?? ''
  const [title, setTitle] = useState(displayTitle(note))
  const [text, setText] = useState(original)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    const nextTitle = title.trim() || displayTitle(note)
    const nextText = text.trim()
    setSaving(true)
    const { error } = await supabase.from('notes').update({ title: nextTitle, transcript: nextText }).eq('id', note.id)
    setSaving(false)
    if (error) {
      console.error('Could not save the note:', error)
      show('Your changes could not be saved. Try again.')
      return
    }
    // Search and Ask work from the text, so changed text is indexed again.
    if (nextText && nextText !== original.trim()) {
      void startProcessing(note.id, 'embed').catch((indexError: unknown) => {
        console.error('Could not re-index the note:', indexError)
      })
    }
    onDone()
  }

  return (
    <div className="mt-2 space-y-4">
      <label className="block">
        <span className="eyebrow mb-2 block">Title</span>
        <input value={title} onChange={(event) => setTitle(event.target.value)} className="field" maxLength={120} />
      </label>
      <label className="block">
        <span className="eyebrow mb-2 block">Text</span>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={Math.min(16, Math.max(6, Math.ceil(text.length / 38)))}
          className="field resize-none py-3 leading-relaxed"
        />
      </label>
      <div className="flex gap-3">
        <Button onClick={save} loading={saving} className="flex-1">
          Save
        </Button>
        <Button variant="secondary" onClick={onDone} disabled={saving} className="flex-1">
          Cancel
        </Button>
      </div>
    </div>
  )
}

export default function NoteDetail() {
  const { id } = useParams<{ id: string }>()
  const goBack = useGoBack()
  const { notes, status, reload, forget } = useNotes()
  const { show } = useSnackbar()
  const note = notes.find((candidate) => candidate.id === id)

  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // The same screen shows the next note when a connection is followed.
  // Nothing opened for the last note may stay open over this one.
  useEffect(() => {
    setEditing(false)
    setExpanded(false)
    setMenuOpen(false)
    setConfirmDelete(false)
    setDeleting(false)
    window.scrollTo(0, 0)
  }, [id])

  if (!note) {
    return (
      <div className="screen">
        <div className="top-bar">
          <button type="button" onClick={goBack} className="icon-button" aria-label="Back">
            <BackIcon />
          </button>
        </div>

        {status === 'loading' || deleting ? (
          <div className="screen-loading">
            <Spinner label={deleting ? 'Deleting the note' : 'Loading the note'} />
          </div>
        ) : status === 'error' ? (
          <div role="alert" className="notice notice-error mb-4 flex items-center gap-3">
            <p className="min-w-0 flex-1">This note could not be loaded. Check your connection.</p>
            <Button size="sm" variant="secondary" className="shrink-0" onClick={reload}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="empty-state">
            <p className="headline">This note is not here</p>
            <p className="text-soft mt-3 max-w-[19rem] text-base leading-relaxed">It may have been deleted.</p>
          </div>
        )}
      </div>
    )
  }

  const working = isInProgress(note)
  const failed = note.embedding_status === 'failed'
  const text = note.transcript ?? note.content ?? ''
  const long = text.length > LONG_TRANSCRIPT
  const length = formatLength(note.duration)

  const run = async (action: () => Promise<void>, failure: string) => {
    setMenuOpen(false)
    setBusy(true)
    try {
      await action()
    } catch (error) {
      console.error(failure, error)
      show(failure)
    } finally {
      setBusy(false)
    }
  }

  const retry = () =>
    run(() => startProcessing(note.id, retryMode(note)), 'This note could not be written up. Check your connection and try again.')

  const repaint = () =>
    run(() => startProcessing(note.id, 'image'), 'A new picture could not be started. Check your connection and try again.')

  const savePicture = () =>
    run(async () => {
      if (note.image_url) show(await saveImageToDevice(note.image_url, displayTitle(note)))
    }, 'The picture could not be saved to your phone. Try again.')

  const remove = () =>
    run(async () => {
      // The note leaves the list the moment the server deletes it, which can be
      // before this call returns. `deleting` keeps "not here" off the screen.
      setDeleting(true)
      try {
        await deleteNote(note.id)
      } catch (error) {
        setDeleting(false)
        throw error
      }
      forget(note.id)
      // Unless Back was already pressed while it was deleting.
      if (mounted.current) goBack()
    }, 'This note could not be deleted. Try again.')

  return (
    <div className="screen">
      <div className="top-bar">
        <button type="button" onClick={goBack} className="icon-button" aria-label="Back">
          <BackIcon />
        </button>
        {!editing && (
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            disabled={busy}
            className="icon-button"
            aria-label="Note options"
          >
            {busy ? <Spinner size="sm" label="Working" /> : <MoreIcon />}
          </button>
        )}
      </div>

      {editing ? (
        <Editor note={note} onDone={() => setEditing(false)} />
      ) : (
        <>
          {(note.image_url || working) && (
            <Picture src={note.image_url} pending={working} className="mb-4 aspect-[3/2] w-full rounded-md3-md" />
          )}

          <header className="screen-header">
            <h1 className="screen-title break-words">{displayTitle(note)}</h1>
            <p className="text-faint mt-1 text-sm">
              {formatMoment(note.created_at)}
              {length ? ` · ${length}` : ''}
            </p>

            {note.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {note.tags.map((tag) => (
                  <Link key={tag} to={`/threads/${encodeURIComponent(tag)}`} className="chip-button">
                    {tag}
                  </Link>
                ))}
              </div>
            )}
          </header>

          {working && (
            <div className="notice mt-5">
              <StageProgress note={note} />
              <p className="text-soft mt-2 text-xs">This carries on if you lock your phone or leave the app.</p>
            </div>
          )}

          {failed && (
            <div role="alert" className="notice notice-error mt-5 flex items-center gap-3">
              <p className="min-w-0 flex-1">{note.processing_error ?? 'This note could not be written up.'}</p>
              <Button size="sm" variant="secondary" className="shrink-0" onClick={retry} loading={busy}>
                Try again
              </Button>
            </div>
          )}

          {note.processing_error && !failed && !working && (
            <p role="status" className="notice mt-5 text-sm">
              {note.processing_error}
            </p>
          )}

          {note.summary && <p className="mt-5 text-[1.0625rem] leading-relaxed text-md3-on-surface">{note.summary}</p>}

          {note.action_items.length > 0 && (
            <section className="mt-6">
              <h2 className="eyebrow mb-2">To do</h2>
              <ul className="card divide-y divide-md3-outline-variant/70">
                {note.action_items.map((item, index) => (
                  <li key={`${index}:${item}`} className="flex items-start gap-3 px-3.5 py-3">
                    <TodoIcon className="mt-0.5 h-5 w-5 shrink-0 text-md3-primary" />
                    <span className="min-w-0 text-[0.9375rem] leading-snug text-md3-on-surface">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {note.audio_url && (
            <section className="mt-6">
              <h2 className="eyebrow mb-2">Recording</h2>
              <AudioPlayer audioUrl={note.audio_url} duration={note.duration ?? undefined} />
            </section>
          )}

          {text && (
            <section className="mt-6">
              <h2 className="eyebrow mb-2">{note.summary ? 'What you said' : 'Note'}</h2>
              <p className={`text-soft whitespace-pre-wrap text-[0.9375rem] leading-relaxed ${long && !expanded ? 'clamp-3' : ''}`}>
                {text}
              </p>
              {long && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setExpanded((open) => !open)}
                  aria-expanded={expanded}
                  className="-ml-4 mt-1 text-md3-primary"
                >
                  {expanded ? 'Show less' : 'Show all'}
                </Button>
              )}
            </section>
          )}

          <Connections note={note} />
        </>
      )}

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} label="Note options">
        <button
          type="button"
          className="sheet-action"
          onClick={() => {
            setMenuOpen(false)
            setEditing(true)
          }}
        >
          <EditIcon /> Edit title and text
        </button>
        {text && !working && (
          <button type="button" className="sheet-action" onClick={repaint}>
            <ImageIcon /> Paint a new picture
          </button>
        )}
        {note.image_url && (
          <button type="button" className="sheet-action" onClick={savePicture}>
            <DownloadIcon /> Save picture to phone
          </button>
        )}
        <button
          type="button"
          className="sheet-action"
          data-tone="danger"
          onClick={() => {
            setMenuOpen(false)
            setConfirmDelete(true)
          }}
        >
          <TrashIcon /> Delete note
        </button>
      </Sheet>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        variant="destructive"
        title="Delete this note?"
        confirmLabel="Delete"
      >
        The note, its recording and its picture are deleted for good.
      </Dialog>
    </div>
  )
}
