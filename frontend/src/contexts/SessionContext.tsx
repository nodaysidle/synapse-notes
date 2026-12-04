import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

/**
 * Who this device is and which notebook it writes to. There is no login: the
 * first launch signs in anonymously and creates one notebook, and both ids are
 * remembered so later launches are ready at once, online or not.
 */

interface Ids {
  userId: string
  notebookId: string
}

type SessionState =
  | { status: 'starting' }
  | ({ status: 'ready' } & Ids)
  | { status: 'error' }

interface SessionContextValue {
  state: SessionState
  retry: () => void
}

const CACHE_KEY = 'synapse.session.v1'

function readCache(): Ids | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
    if (!parsed || typeof parsed !== 'object') return null
    const { userId, notebookId } = parsed as Partial<Ids>
    return typeof userId === 'string' && typeof notebookId === 'string' ? { userId, notebookId } : null
  } catch {
    return null
  }
}

/** True when the Supabase client has a saved sign-in on this device. */
function hasSavedSignIn(): boolean {
  return Object.keys(localStorage).some((key) => key.startsWith('sb-') && key.endsWith('-auth-token'))
}

async function findOrCreateNotebook(userId: string): Promise<string> {
  const { data, error } = await supabase
    .from('workspace_members')
    .select('workspace_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
  // A failed lookup is not "no notebook". Creating one here would hide every
  // existing note behind a new, empty notebook.
  if (error) throw error
  if (data.length > 0) return data[0].workspace_id

  const { data: created, error: createError } = await supabase.rpc('create_workspace_with_member', {
    workspace_name: 'My notes',
    invite_code_param: crypto.randomUUID(),
    display_name_param: 'Me',
  })
  if (createError || !created?.length) throw createError ?? new Error('Notebook was not created')
  return created[0].id
}

async function resolveSessionOnce(): Promise<Ids | null> {
  const cached = readCache()
  const { data, error } = await supabase.auth.getSession()
  let userId = data.session?.user.id

  if (!userId) {
    // The notes belong to the anonymous account saved on this device. If that
    // sign-in exists but could not be confirmed (usually no connection), signing
    // in again would create a different account and lose access to every note.
    if (error || cached || hasSavedSignIn()) return cached
    const signIn = await supabase.auth.signInAnonymously()
    if (signIn.error || !signIn.data.user) throw signIn.error ?? new Error('Sign-in failed')
    userId = signIn.data.user.id
  }

  if (cached?.userId === userId) return cached
  const ids = { userId, notebookId: await findOrCreateNotebook(userId) }
  localStorage.setItem(CACHE_KEY, JSON.stringify(ids))
  return ids
}

let resolving: Promise<Ids | null> | null = null

/**
 * One attempt at a time. Two overlapping first launches would each sign in
 * and each create a notebook.
 */
function resolveSession(): Promise<Ids | null> {
  resolving ??= resolveSessionOnce().finally(() => {
    resolving = null
  })
  return resolving
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>(() => {
    const cached = readCache()
    return cached ? { status: 'ready', ...cached } : { status: 'starting' }
  })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    const cached = readCache()
    if (!cached) setState({ status: 'starting' })

    resolveSession()
      .then((ids) => {
        if (cancelled) return
        setState(ids ? { status: 'ready', ...ids } : { status: 'error' })
      })
      .catch((error: unknown) => {
        console.error('Could not start the session:', error)
        if (!cancelled && !cached) setState({ status: 'error' })
      })

    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  return <SessionContext.Provider value={{ state, retry }}>{children}</SessionContext.Provider>
}

export function useSessionState(): SessionContextValue {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSessionState must be used within SessionProvider')
  return context
}

/** The ids of the ready session. Only for screens rendered after startup. */
export function useSession(): Ids {
  const { state } = useSessionState()
  if (state.status !== 'ready') throw new Error('Session is not ready')
  return state
}
