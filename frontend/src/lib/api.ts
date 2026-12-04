import { supabase } from './supabase'

/**
 * Calls to the edge functions. The session token travels with every call, and
 * the server works out whose notebook it is, so nothing here names a notebook.
 */

/** What `process-note` should do. See the function for what each mode runs. */
export type ProcessMode = 'full' | 'refresh' | 'image' | 'embed'

export interface NoteMatch {
  id: string
  title: string
  summary: string | null
  transcript: string | null
  tags: string[]
  image_url: string | null
  created_at: string
  similarity: number
}

export interface AskSource {
  /** The number the answer cites this note by, as in "[2]". */
  n: number
  id: string
  title: string
  image_url: string | null
  created_at: string
  cited: boolean
}

export interface AskAnswer {
  /** Null when there are no notes to answer from. */
  answer: string | null
  sources: AskSource[]
}

async function serverMessage(error: unknown): Promise<string> {
  const context = (error as { context?: unknown }).context
  if (context instanceof Response) {
    try {
      const body: unknown = await context.clone().json()
      const message = (body as { error?: unknown }).error
      if (typeof message === 'string') return message
    } catch {
      // Not JSON; fall through to the generic message.
    }
  }
  return error instanceof Error ? error.message : 'Request failed'
}

async function invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body })
  if (error) throw new Error(await serverMessage(error))
  if (data === null) throw new Error('Empty response')
  return data
}

/** Starts the server pipeline for a note. Returns once the server has accepted it. */
export async function startProcessing(noteId: string, mode: ProcessMode): Promise<void> {
  await invoke<{ accepted: boolean }>('process-note', { noteId, mode })
}

export function askNotes(question: string): Promise<AskAnswer> {
  return invoke<AskAnswer>('ask-notes', { question })
}

/** The notes closest in meaning to one note. */
export async function findConnections(noteId: string, limit = 4): Promise<NoteMatch[]> {
  const result = await invoke<{ notes: NoteMatch[] }>('semantic-search', { noteId, limit })
  return result.notes
}

/** The notes closest in meaning to a phrase. */
export async function searchByMeaning(query: string, limit = 8): Promise<NoteMatch[]> {
  const result = await invoke<{ notes: NoteMatch[] }>('semantic-search', { query, limit })
  return result.notes
}

/** Deletes a note with its recording and picture. */
export async function deleteNote(noteId: string): Promise<void> {
  await invoke<{ deleted: boolean }>('delete-note', { noteId })
}
