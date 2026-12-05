import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { DownloadIcon } from '../components/icons'
import { useDeskShell } from '../components/Layout'
import { displayTitle, Picture } from '../components/NoteCard'
import { Button, buttonClasses, Sheet, Spinner, useSnackbar } from '../components/ui'
import { useNotes } from '../contexts/NotesContext'
import type { Note } from '../lib/database.types'
import { hapticSelect } from '../lib/haptics'
import { formatDay, formatMoment } from '../utils/formatting'
import { saveImageToDevice } from '../utils/saveImageToDevice'

/** Every picture painted for a note, newest first. Tap one to see it large and save it. */
export default function Gallery() {
  const { notes, status, reload } = useNotes()
  const { searchQuery } = useDeskShell()
  const { show } = useSnackbar()
  const [openId, setOpenId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Addresses that failed to load, so a dead picture leaves no empty tile.
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set())

  const trimmed = searchQuery.trim().toLowerCase()
  const pictured = useMemo(
    () =>
      notes.filter((note) => {
        if (!note.image_url || broken.has(note.image_url)) return false
        if (!trimmed) return true
        return (
          note.title.toLowerCase().includes(trimmed) ||
          (note.summary?.toLowerCase().includes(trimmed) ?? false) ||
          note.tags.some((tag) => tag.toLowerCase().includes(trimmed))
        )
      }),
    [notes, broken, trimmed],
  )
  // Looked up by id, so the sheet closes by itself if the note is deleted.
  const open = pictured.find((note) => note.id === openId)

  const save = async (note: Note) => {
    if (!note.image_url) return
    hapticSelect()
    setSaving(true)
    try {
      show(await saveImageToDevice(note.image_url, displayTitle(note)))
    } catch (error) {
      console.error('Saving the picture failed:', error)
      show('The picture could not be saved to your phone. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="screen">
      <header className="screen-header">
        <h1 className="screen-title">Gallery</h1>
        {pictured.length > 0 && (
          <p className="text-soft mt-1 text-sm">
            {pictured.length === 1 ? '1 picture' : `${pictured.length} pictures`}. Tap one to save it to your phone.
          </p>
        )}
      </header>

      {status === 'loading' && notes.length === 0 && (
        <div className="screen-loading">
          <Spinner label="Loading your pictures" />
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="notice notice-error mb-4 flex items-center gap-3">
          <p className="min-w-0 flex-1">Your pictures could not be loaded. Check your connection.</p>
          <Button size="sm" variant="secondary" className="shrink-0" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {/* The newest picture leads at full width; the rest follow two to a row. */}
      <div className="grid grid-cols-2 gap-3">
        {pictured.map((note, index) => (
          <button
            key={note.id}
            type="button"
            onClick={() => {
              hapticSelect()
              setOpenId(note.id)
            }}
            aria-label={`${displayTitle(note)}, ${formatDay(note.created_at)}`}
            className={`picture rounded-md3-md transition-transform duration-150 active:scale-[0.985] ${
              index === 0 ? 'col-span-2 aspect-[3/2]' : 'aspect-square'
            }`}
          >
            <img
              src={note.image_url ?? undefined}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setBroken((seen) => new Set(seen).add(note.image_url ?? ''))}
            />
          </button>
        ))}
      </div>

      {status === 'ready' && pictured.length === 0 && (
        <div className="empty-state">
          <p className="headline">{trimmed ? 'No matching pictures' : 'No pictures yet'}</p>
          <p className="text-soft mt-3 max-w-[19rem] text-base leading-relaxed">
            {trimmed
              ? `Nothing in your gallery matches “${searchQuery.trim()}”.`
              : 'Each note gets a picture when it is written up. They gather here, and you can save any of them to your phone.'}
          </p>
        </div>
      )}

      <Sheet open={open !== undefined} onClose={() => setOpenId(null)} label="Picture">
        {open && (
          <div className="px-2.5 pb-1">
            <Picture src={open.image_url} className="aspect-square w-full rounded-md3-md" />
            <p className="font-display mt-4 text-xl font-semibold leading-7 text-md3-on-surface">{displayTitle(open)}</p>
            <p className="text-faint mt-1 text-sm">{formatMoment(open.created_at)}</p>
            <div className="mt-4 flex gap-3">
              <Button className="flex-1" onClick={() => void save(open)} loading={saving}>
                {!saving && <DownloadIcon className="h-5 w-5" />}
                Save to phone
              </Button>
              <Link to={`/notes/${open.id}`} className={buttonClasses({ variant: 'secondary', className: 'shrink-0' })}>
                Open note
              </Link>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
