import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js'
import { type ProcessMode, startProcessing } from '../lib/api'
import type { Note, NoteRow } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { listPendingUploads, subscribeQueue } from '../lib/uploadQueue'
import { useSession } from './SessionContext'

/**
 * The notebook's notes, loaded once and kept current over Realtime. Screens
 * read from here, so a change on the server updates a card in place instead of
 * reloading a list.
 */

// Everything except the embedding vector, which the app never needs.
const NOTE_COLUMNS =
  'id, workspace_id, created_by, title, content, transcript, audio_url, image_url, duration, embedding_status, summary, tags, action_items, language, image_subject, processing_stage, processing_error, created_at, updated_at'

/** How often to check on notes the server is working on, in case Realtime is quiet. */
const PROGRESS_POLL_MS = 5_000
/** A note that has waited this long was never picked up by the server. */
const UNSTARTED_AFTER_MS = 20_000
/**
 * A note "processing" this long with no progress was interrupted. Longer than
 * the server's own limit for a silent run, so the server agrees it is dead.
 */
const STALLED_AFTER_MS = 4 * 60_000
/** How many times the app restarts one stuck note, and how far apart. */
const MAX_RESTARTS = 3
const RESTART_GAP_MS = 30_000

type LoadStatus = 'loading' | 'ready' | 'error'

interface NotesContextValue {
  notes: Note[]
  status: LoadStatus
  reload: () => void
  /** Drops a note from the list at once, before the server confirms. */
  forget: (id: string) => void
}

const NotesContext = createContext<NotesContextValue | undefined>(undefined)

function newestFirst(a: Note, b: Note): number {
  return b.created_at.localeCompare(a.created_at)
}

/**
 * Applies a changed row. Realtime leaves out large columns that did not change
 * (a long transcript, say), so only the columns that arrived are copied over.
 */
function merge(notes: Note[], row: Partial<NoteRow> & { id: string }): Note[] | null {
  const { embedding, ...columns } = row
  const arrived = Object.fromEntries(Object.entries(columns).filter(([, value]) => value !== undefined))
  const index = notes.findIndex((note) => note.id === row.id)
  if (index === -1) return null
  // Events can arrive late. One older than what is held must not undo it.
  if (isOlder(row.updated_at, notes[index].updated_at)) return notes
  const next = [...notes]
  next[index] = { ...next[index], ...arrived }
  return next
}

function isOlder(incoming: string | undefined, held: string): boolean {
  if (!incoming) return false
  const incomingAt = Date.parse(incoming)
  const heldAt = Date.parse(held)
  return Number.isFinite(incomingAt) && Number.isFinite(heldAt) && incomingAt < heldAt
}

function needsRestart(note: Note, now: number): boolean {
  if (!note.audio_url && !note.transcript) return false
  if (note.embedding_status === 'pending') {
    // Since the row was saved, not since it was recorded: a note recorded
    // offline hours ago has only just reached the server.
    return now - new Date(note.updated_at).getTime() > UNSTARTED_AFTER_MS
  }
  if (note.embedding_status === 'processing') {
    return now - new Date(note.updated_at).getTime() > STALLED_AFTER_MS
  }
  return false
}

export function NotesProvider({ children }: { children: ReactNode }) {
  const { notebookId } = useSession()
  const [notes, setNotes] = useState<Note[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const statusRef = useRef<LoadStatus>('loading')
  const updateStatus = useCallback((next: LoadStatus | ((current: LoadStatus) => LoadStatus)) => {
    const resolved = typeof next === 'function' ? next(statusRef.current) : next
    statusRef.current = resolved
    setStatus(resolved)
  }, [])
  const restarts = useRef(new Map<string, { count: number; at: number }>())
  // Notes deleted here. A list request already on its way must not bring one back.
  const forgotten = useRef(new Set<string>())
  const loadCount = useRef(0)
  const inFlight = useRef(false)
  // Realtime events arrive faster than renders, so the latest list is also
  // held in a ref and every change goes through `commit`.
  const latest = useRef<Note[]>([])
  const commit = useCallback((next: Note[]) => {
    latest.current = next
    setNotes(next)
  }, [])

  const load = useCallback(async () => {
    const request = ++loadCount.current
    inFlight.current = true
    try {
      const { data, error } = await supabase
        .from('notes')
        .select(NOTE_COLUMNS)
        .eq('workspace_id', notebookId)
        .order('created_at', { ascending: false })
      // A newer request is on its way; its answer is the one to show.
      if (request !== loadCount.current) return
      if (error) {
        console.error('Could not load notes:', error)
        // Keep what is on screen; only an empty first load is an error state.
        updateStatus((current) => (current === 'ready' ? 'ready' : 'error'))
        return
      }
      // Realtime may have delivered something newer while this was in flight.
      const held = new Map(latest.current.map((note) => [note.id, note]))
      const loaded = data
        .filter((note) => !forgotten.current.has(note.id))
        .map((note) => {
          const current = held.get(note.id)
          return current && isOlder(note.updated_at, current.updated_at) ? current : note
        })
      commit(loaded)
      updateStatus('ready')

      // Pick up notes the server never started or never finished. A few tries,
      // spaced out, so a note that cannot be processed is not asked for forever.
      const now = Date.now()
      for (const note of loaded) {
        if (!needsRestart(note, now)) continue
        const tried = restarts.current.get(note.id) ?? { count: 0, at: 0 }
        if (tried.count >= MAX_RESTARTS || now - tried.at < RESTART_GAP_MS) continue
        restarts.current.set(note.id, { count: tried.count + 1, at: now })
        void startProcessing(note.id, note.transcript ? 'refresh' : 'full').catch((error: unknown) => {
          console.error('Could not restart a waiting note:', error)
        })
      }
    } finally {
      if (request === loadCount.current) inFlight.current = false
    }
  }, [notebookId, commit, updateStatus])

  const forget = useCallback(
    (id: string) => {
      forgotten.current.add(id)
      commit(latest.current.filter((note) => note.id !== id))
    },
    [commit],
  )

  useEffect(() => {
    updateStatus('loading')
    void load()

    const onChange = (payload: RealtimePostgresChangesPayload<NoteRow>) => {
      if (payload.eventType === 'DELETE') {
        const id = payload.old.id
        if (id) forget(id)
        return
      }
      const merged = merge(latest.current, payload.new)
      if (merged) {
        if (merged !== latest.current) commit(merged)
      }
      // A row we do not hold yet: a new note, or one missed while away.
      else void load()
    }

    // A channel that joins before the saved session is read back joins without
    // the sign-in token, and the server then hides every change from it for
    // good. So the token is handed to Realtime first, and the join comes after.
    let channel: RealtimeChannel | null = null
    let stopped = false
    void supabase.realtime
      .setAuth()
      .catch((error: unknown) => console.error('Could not sign Realtime in:', error))
      .then(() => {
        if (stopped) return
        channel = supabase
          .channel(`notes:${notebookId}`)
          .on<NoteRow>(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'notes', filter: `workspace_id=eq.${notebookId}` },
            onChange,
          )
          .on<NoteRow>(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'notes', filter: `workspace_id=eq.${notebookId}` },
            onChange,
          )
          // Deletes carry only the id, so they cannot be filtered by notebook.
          .on<NoteRow>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'notes' }, onChange)
          .subscribe((state) => {
            // Anything that changed between the first load and the join.
            if (state === 'SUBSCRIBED') void load()
          })
      })

    // Realtime drops while the app is in the background; catch up on return.
    const refresh = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)

    // A recording that leaves the upload queue has just become a note.
    let queued = listPendingUploads().length
    const unsubscribeQueue = subscribeQueue(() => {
      const now = listPendingUploads().length
      if (now < queued) void load()
      queued = now
    })

    // Recover from an initial load failure once a fresh auth token arrives.
    const {
      data: { subscription: authSubscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (stopped) return
      if (
        (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') &&
        statusRef.current === 'error' &&
        !inFlight.current
      ) {
        void load()
      }
    })

    return () => {
      stopped = true
      if (channel) void supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
      unsubscribeQueue()
      authSubscription.unsubscribe()
    }
  }, [notebookId, load, commit, forget, updateStatus])

  // Realtime normally reports each stage. This keeps progress moving if it does not.
  const anyInProgress = notes.some(isInProgress)
  useEffect(() => {
    if (!anyInProgress) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, PROGRESS_POLL_MS)
    return () => window.clearInterval(timer)
  }, [anyInProgress, load])

  const value = useMemo<NotesContextValue>(
    () => ({
      notes: [...notes].sort(newestFirst),
      status,
      reload: () => void load(),
      forget,
    }),
    [notes, status, load, forget],
  )

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>
}

export function useNotes(): NotesContextValue {
  const context = useContext(NotesContext)
  if (!context) throw new Error('useNotes must be used within NotesProvider')
  return context
}

/** True while the server is still working on a note. */
export function isInProgress(note: Note): boolean {
  return note.embedding_status === 'pending' || note.embedding_status === 'processing'
}

/**
 * What to ask the server for when a failed note is tried again: only the step
 * that is missing, so a retry never repaints or rewrites a card that is fine.
 */
export function retryMode(note: Note): ProcessMode {
  if (!note.transcript?.trim()) return 'full'
  // With its card written, all a failed note lacks is its place in search.
  return note.image_subject ? 'embed' : 'refresh'
}

/** Notes from before 0.5.0 that have no memory card yet. */
export function withoutCard(notes: Note[]): Note[] {
  return notes.filter(
    (note) => note.embedding_status === 'completed' && note.image_subject === null && Boolean(note.transcript?.trim()),
  )
}
