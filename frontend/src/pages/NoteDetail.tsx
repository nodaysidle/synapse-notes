import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AudioPlayer from '../components/AudioPlayer'
import {
  BackIcon,
  ChevronIcon,
  DownloadIcon,
  EditIcon,
  ImageIcon,
  MoreIcon,
  TodoIcon,
  TrashIcon,
} from '../components/icons'
import { displayTitle, Picture } from '../components/NoteCard'
import { StageProgress } from '../components/StageProgress'
import { Button, Dialog, Sheet, Spinner, useSnackbar } from '../components/ui'
import { isInProgress, retryMode, useNotes } from '../contexts/NotesContext'
import { deleteNote, findConnections, type NoteMatch, startProcessing } from '../lib/api'
import type { Note } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { useGoBack } from '../hooks/useGoBack'
import { formatDay, formatLength, formatMoment } from '../utils/formatting'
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
    <section className="mt-8">
      <h2 className="eyebrow mb-2">Connects to</h2>
      <div className="card divide-y divide-md3-outline-variant/70">
        {matches.map((match) => (
          <Link
            key={match.id}
            to={`/notes/${match.id}`}
            className="flex min-h-[4rem] items-center gap-3 px-3.5 py-2.5 active:bg-md3-surface-container-high"
          >
            <div className="picture h-11 w-11 shrink-0 rounded-xl">
              {match.image_url && <img src={match.image_url} alt="" loading="lazy" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="clamp-1 text-sm font-semibold text-md3-on-surface">{match.title}</p>
              <p className="text-faint text-xs">{formatDay(match.created_at)}</p>
            </div>
            <ChevronIcon className="text-faint h-5 w-5 shrink-0" />
          </Link>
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
  const { notes, status, forget } = useNotes()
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
      <div className="screen flex flex-col items-center justify-center text-center">
        {status === 'loading' || deleting ? (
          <Spinner label={deleting ? 'Deleting the note' : 'Loading the note'} />
        ) : (
          <>
            <p className="text-title-large">This note is not here</p>
            <p className="text-soft mt-2 text-sm">It may have been deleted.</p>
            <Button className="mt-6" onClick={goBack}>
              Back
            </Button>
          </>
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
    run(() => startProcessing(note.id, retryMode(note)), 'That did not start. Check your connection.')

  const repaint = () => run(() => startProcessing(note.id, 'image'), 'A new picture could not be started.')

  const savePicture = () =>
    run(async () => {
      if (note.image_url) show(await saveImageToDevice(note.image_url, displayTitle(note)))
    }, 'The picture could not be saved to your phone.')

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
      <div className="-mx-2 mb-1 flex items-center justify-between">
        <button type="button" onClick={goBack} className="icon-button" aria-label="Back">
          <BackIcon />
        </button>
        {!editing && (
          <button type="button" onClick={() => setMenuOpen(true)} className="icon-button" aria-label="Note options">
            {busy ? <Spinner size="sm" label="Working" /> : <MoreIcon />}
          </button>
        )}
      </div>

      {editing ? (
        <Editor note={note} onDone={() => setEditing(false)} />
      ) : (
        <>
          {(note.image_url || working) && <Picture note={note} className="aspect-[3/2] w-full rounded-3xl" />}

          <h1 className="screen-title mt-4 break-words">{displayTitle(note)}</h1>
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

          {working && (
            <div className="notice mt-5">
              <StageProgress note={note} />
              <p className="text-soft mt-2 text-xs">This carries on if you lock your phone or leave the app.</p>
            </div>
          )}

          {failed && (
            <div role="alert" className="notice notice-error mt-5">
              <p className="font-semibold">{note.processing_error ?? 'This note could not be processed.'}</p>
              <Button size="sm" variant="secondary" className="mt-3" onClick={retry} loading={busy}>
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
                <button
                  type="button"
                  onClick={() => setExpanded((open) => !open)}
                  aria-expanded={expanded}
                  className="-ml-3 mt-1 min-h-[48px] rounded-full px-3 text-sm font-semibold text-md3-primary"
                >
                  {expanded ? 'Show less' : 'Show all'}
                </button>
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
        The note, its recording and its picture are removed for good.
      </Dialog>
    </div>
  )
}
