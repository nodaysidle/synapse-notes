import { FormEvent, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useNotes } from '../contexts/NotesContext'
import { useSession } from '../contexts/SessionContext'
import { startProcessing } from '../lib/api'
import { hapticDone, hapticSelect } from '../lib/haptics'
import { supabase } from '../lib/supabase'
import CaptureDock from './CaptureDock'
import { AskIcon, CheckIcon, CloseIcon, NotePlusIcon, SearchIcon } from './icons'
import { useSnackbar } from './ui'

interface Lens {
  to: string
  label: string
  owns: (path: string) => boolean
}

const LENSES: Lens[] = [
  { to: '/', label: 'Notes', owns: (path) => path === '/' },
  { to: '/threads', label: 'Threads', owns: (path) => path.startsWith('/threads') },
  { to: '/gallery', label: 'Gallery', owns: (path) => path.startsWith('/gallery') },
  { to: '/todos', label: 'To-Dos', owns: (path) => path.startsWith('/todos') },
]

interface ThumbDeckProps {
  searchQuery: string
  setSearchQuery: (q: string) => void
  openAsk: (initialQuestion?: string) => void
  keyboardOpen: boolean
}

/**
 * Persistent bottom Thumb Deck on all primary screens:
 *  - Lens Pills (Notes · Threads · Gallery · To-Dos), hidden while IME is open
 *  - Unified Search / Ask / Quick-Note Omnibar + omnipresent Record Disc
 */
export default function ThumbDeck({ searchQuery, setSearchQuery, openAsk, keyboardOpen }: ThumbDeckProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { notebookId, userId } = useSession()
  const { reload } = useNotes()
  const { show } = useSnackbar()
  const inputRef = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)
  const [justSaved, setJustSaved] = useState(false)

  const trimmed = searchQuery.trim()
  const hasQuery = trimmed.length > 0

  const handleAsk = () => {
    if (!hasQuery) return
    hapticSelect()
    inputRef.current?.blur()
    openAsk(trimmed)
    setSearchQuery('')
  }

  const handleSaveNote = async () => {
    if (!hasQuery || saving) return
    setSaving(true)
    const id = crypto.randomUUID()
    try {
      const { error } = await supabase.from('notes').insert({
        id,
        workspace_id: notebookId,
        created_by: userId,
        title: 'New note',
        transcript: trimmed,
        content: trimmed,
        embedding_status: 'pending',
      })
      if (error) throw error
      hapticDone()
      setSearchQuery('')
      inputRef.current?.blur()
      setJustSaved(true)
      window.setTimeout(() => setJustSaved(false), 1600)
      reload()
      void startProcessing(id, 'refresh').catch((err: unknown) => {
        console.error('Could not start processing typed note:', err)
      })
      show('Note saved')
      if (pathname !== '/') {
        navigate('/', { replace: true })
      }
    } catch (error) {
      console.error('Could not save typed note:', error)
      show('Could not save note. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    inputRef.current?.blur()
    if (hasQuery && pathname !== '/') {
      navigate('/', { replace: true })
    }
  }

  return (
    <footer className="thumb-deck" aria-label="Thumb deck">
      <div className="mx-auto flex w-full max-w-[34rem] flex-col gap-2">
        {hasQuery && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAsk}
              className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-md3-surface-container-high px-3.5 text-xs font-semibold text-md3-on-surface transition-transform duration-150 active:scale-[0.97] active:bg-md3-surface-container-highest"
            >
              <AskIcon className="h-4 w-4 text-md3-primary" />
              <span>Ask notes</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSaveNote()}
              disabled={saving}
              className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-md3-primary px-3.5 text-xs font-semibold text-md3-on-primary transition-transform duration-150 active:scale-[0.97] disabled:opacity-60"
            >
              {justSaved ? <CheckIcon className="h-4 w-4" /> : <NotePlusIcon className="h-4 w-4" />}
              <span>{saving ? 'Saving…' : 'Save note'}</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-2.5">
          <form onSubmit={handleSubmit} className="relative flex min-w-0 flex-1 items-center">
            <SearchIcon
              className="pointer-events-none absolute left-3.5 h-[18px] w-[18px] text-md3-on-surface-variant"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value)
                if (event.target.value.trim().length > 0 && pathname !== '/') {
                  navigate('/', { replace: true })
                }
              }}
              placeholder="Search, ask, or jot a note…"
              aria-label="Search, ask, or jot a note"
              className="omnibar-input"
            />
            {hasQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  inputRef.current?.focus()
                }}
                aria-label="Clear text"
                className="absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-full text-md3-on-surface-variant active:bg-md3-on-surface/10"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            )}
          </form>

          <CaptureDock visible={true} inline={true} />
        </div>

        {!keyboardOpen && (
          <nav aria-label="Primary lenses" className="grid grid-cols-4 gap-1.5">
            {LENSES.map((lens) => {
              const active = lens.owns(pathname)
              return (
                <Link
                  key={lens.to}
                  to={lens.to}
                  replace
                  onClick={() => hapticSelect()}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[38px] items-center justify-center rounded-full px-2 text-xs transition-colors duration-150 ${
                    active
                      ? 'bg-md3-primary font-semibold text-md3-on-primary'
                      : 'font-medium text-md3-on-surface-variant active:bg-md3-on-surface/10'
                  }`}
                >
                  {lens.label}
                </Link>
              )
            })}
          </nav>
        )}
      </div>
    </footer>
  )
}
