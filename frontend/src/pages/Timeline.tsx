import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { RefreshIcon } from '../components/icons'
import { useDeskShell } from '../components/Layout'
import { NoteCard } from '../components/NoteCard'
import { DevelopingPolaroidCard, PendingPolaroidCard } from '../components/PolaroidCard'
import { Button, Spinner, useSnackbar } from '../components/ui'
import { isInProgress, useNotes, withoutCard } from '../contexts/NotesContext'
import { type NoteMatch, searchByMeaning, startProcessing } from '../lib/api'
import type { Note } from '../lib/database.types'
import { hapticSelect } from '../lib/haptics'
import { activeUploadId, listPendingUploads, type PendingUpload, subscribeQueue } from '../lib/uploadQueue'
import { formatDay } from '../utils/formatting'

/**
 * A note scoring below this against the search words is not about them.
 * Measured with the embedding model in use: for one- to three-word searches,
 * the right notes scored 0.51 to 0.61 and unrelated notes up to 0.53.
 */
const MEANING_FLOOR = 0.54

/** Lowercase with accents removed, so "caffe" finds "caffè". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

function matchesWords(note: Note, words: string[]): boolean {
  const haystack = fold([note.title, note.summary, note.transcript, note.content, note.tags.join(' ')].join(' '))
  return words.every((word) => haystack.includes(word))
}

function groupByDay(notes: Note[]): Array<{ day: string; notes: Note[] }> {
  const groups: Array<{ day: string; notes: Note[] }> = []
  for (const note of notes) {
    const day = formatDay(note.created_at)
    const last = groups[groups.length - 1]
    if (last?.day === day) last.notes.push(note)
    else groups.push({ day, notes: [note] })
  }
  return groups
}

// The queue changes outside React; a snapshot string keeps renders cheap.
function queueSnapshot(): string {
  return JSON.stringify({ items: listPendingUploads(), active: activeUploadId() })
}

function usePendingUploads(): { items: PendingUpload[]; active: string | null } {
  const snapshot = useSyncExternalStore(subscribeQueue, queueSnapshot)
  return useMemo(() => JSON.parse(snapshot) as { items: PendingUpload[]; active: string | null }, [snapshot])
}

function useMeaningSearch(query: string): { matches: NoteMatch[]; searching: boolean } {
  const [matches, setMatches] = useState<NoteMatch[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    setMatches([])
    if (query.length < 3 || !navigator.onLine) {
      setSearching(false)
      return
    }
    let cancelled = false
    setSearching(true)
    // Wait for a pause in typing before asking the server.
    const timer = window.setTimeout(() => {
      searchByMeaning(query)
        .then((found) => !cancelled && setMatches(found))
        .catch((error: unknown) => console.error('Search by meaning failed:', error))
        .finally(() => !cancelled && setSearching(false))
    }, 500)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query])

  return { matches, searching }
}

export default function Timeline() {
  const { notes, status, reload } = useNotes()
  const { searchQuery, openAsk } = useDeskShell()
  const pending = usePendingUploads()
  const { show } = useSnackbar()
  const [upgrading, setUpgrading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const trimmed = searchQuery.trim()
  const { matches, searching } = useMeaningSearch(trimmed)

  const wordMatches = useMemo(() => {
    if (!trimmed) return []
    const words = fold(trimmed).split(/\s+/).filter(Boolean)
    return notes.filter((note) => matchesWords(note, words))
  }, [notes, trimmed])

  const related = useMemo(() => {
    const shown = new Set(wordMatches.map((note) => note.id))
    return matches
      .filter((match) => match.similarity >= MEANING_FLOOR)
      .map((match) => notes.find((note) => note.id === match.id))
      .filter((note): note is Note => note !== undefined && !shown.has(note.id))
      .slice(0, 3)
  }, [matches, notes, wordMatches])

  const older = useMemo(() => withoutCard(notes), [notes])
  const inProgressNotes = useMemo(() => notes.filter(isInProgress), [notes])
  const settledNotes = useMemo(() => notes.filter((note) => !isInProgress(note)), [notes])
  const groups = useMemo(() => groupByDay(settledNotes), [settledNotes])
  const newestSettledId = settledNotes[0]?.id
  const hasPolaroids = pending.items.length > 0 || inProgressNotes.length > 0

  const handleRefresh = () => {
    hapticSelect()
    setRefreshing(true)
    reload()
    window.setTimeout(() => setRefreshing(false), 650)
  }

  const upgradeOlder = async () => {
    setUpgrading(true)
    let failed = 0
    for (const note of older) {
      try {
        await startProcessing(note.id, 'refresh')
      } catch {
        failed += 1
      }
    }
    setUpgrading(false)
    if (failed > 0) show(`${failed === 1 ? '1 note' : `${failed} notes`} could not be started. Check your connection and try again.`)
  }

  return (
    <div className="screen">
      <header className="flex items-center justify-between pb-4 pt-1">
        <h1 className="wordmark text-[1.625rem] leading-tight">
          Synapse <em>Notes</em>
        </h1>
        <button
          type="button"
          onClick={handleRefresh}
          aria-label="Refresh notes"
          className="icon-button -mr-2"
        >
          <RefreshIcon className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </header>

      {status === 'loading' && notes.length === 0 && (
        <div className="screen-loading">
          <Spinner label="Loading your notes" />
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="notice notice-error mb-4 flex items-center gap-3">
          <p className="min-w-0 flex-1">Your notes could not be loaded. You can still record; it will upload later.</p>
          <Button size="sm" variant="secondary" className="shrink-0" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {trimmed ? (
        <div className="space-y-3">
          {wordMatches.map((note) => (
            <NoteCard key={note.id} note={note} showDay />
          ))}

          {related.length > 0 && (
            <section className="pt-3">
              <h2 className="eyebrow mb-2">Related by meaning</h2>
              <div className="space-y-3">
                {related.map((note) => (
                  <NoteCard key={note.id} note={note} showDay />
                ))}
              </div>
            </section>
          )}

          {searching && wordMatches.length === 0 && related.length === 0 && (
            <div className="flex justify-center py-10">
              <Spinner label="Searching" />
            </div>
          )}

          {!searching && wordMatches.length === 0 && related.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-soft text-sm">Nothing in your notes matches “{trimmed}”.</p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-4"
                onClick={() => {
                  hapticSelect()
                  openAsk(trimmed)
                }}
              >
                Ask your notes instead
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {older.length > 0 && (
            <div className="notice">
              <p className="font-semibold">
                {older.length === 1 ? '1 older note has' : `${older.length} older notes have`} no summary or tags yet
              </p>
              <p className="text-soft mt-1">
                Upgrading writes a summary, tags and a new picture for each. A title you typed yourself is kept.
              </p>
              <Button size="sm" className="mt-3" onClick={upgradeOlder} loading={upgrading}>
                {older.length === 1 ? 'Upgrade it' : 'Upgrade them'}
              </Button>
            </div>
          )}

          {pending.items.map((item) => (
            <PendingPolaroidCard key={item.id} upload={item} uploading={pending.active === item.id} />
          ))}

          {inProgressNotes.map((note) => (
            <DevelopingPolaroidCard key={note.id} note={note} />
          ))}

          {groups.map((group) => (
            <section key={group.day} className="pt-2">
              <h2 className="eyebrow mb-2">{group.day}</h2>
              <div className="space-y-3">
                {group.notes.map((note) => (
                  <NoteCard key={note.id} note={note} hero={!hasPolaroids && note.id === newestSettledId} />
                ))}
              </div>
            </section>
          ))}

          {status === 'ready' && notes.length === 0 && pending.items.length === 0 && (
            <div className="empty-state">
              <p className="headline">Your desk is clear</p>
              <p className="text-soft mt-3 max-w-[19rem] text-base leading-relaxed">
                Hold the mic below to capture a thought, tap it for hands-free recording, or type a quick note in the bar.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
