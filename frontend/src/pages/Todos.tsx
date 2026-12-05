import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckIcon, ChevronIcon } from '../components/icons'
import { useDeskShell } from '../components/Layout'
import { displayTitle } from '../components/NoteCard'
import { Button, Spinner } from '../components/ui'
import { useNotes } from '../contexts/NotesContext'
import { hapticSelect } from '../lib/haptics'
import { formatDay } from '../utils/formatting'

const STORAGE_KEY = 'synapse.checkedTodos.v1'

interface TodoEntry {
  key: string
  text: string
  noteId: string
  noteTitle: string
  createdAt: string
}

function loadChecked(): ReadonlySet<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((item): item is string => typeof item === 'string'))
  } catch {
    return new Set()
  }
}

function saveChecked(next: ReadonlySet<string>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

export default function Todos() {
  const { notes, status, reload } = useNotes()
  const { searchQuery } = useDeskShell()
  const [checked, setChecked] = useState<ReadonlySet<string>>(() => loadChecked())

  const allTodos = useMemo<TodoEntry[]>(() => {
    const items: TodoEntry[] = []
    for (const note of notes) {
      if (note.action_items.length === 0) continue
      const noteTitle = displayTitle(note)
      note.action_items.forEach((text, index) => {
        const trimmed = text.trim()
        if (!trimmed) return
        items.push({
          key: `${note.id}::${index}::${trimmed}`,
          text: trimmed,
          noteId: note.id,
          noteTitle,
          createdAt: note.created_at,
        })
      })
    }
    return items
  }, [notes])

  const filtered = useMemo(() => {
    const q = searchQuery.trim()
    if (!q) return allTodos
    const words = fold(q).split(/\s+/).filter(Boolean)
    return allTodos.filter((item) => {
      const haystack = fold(`${item.text} ${item.noteTitle}`)
      return words.every((word) => haystack.includes(word))
    })
  }, [allTodos, searchQuery])

  const openTodos = useMemo(() => filtered.filter((item) => !checked.has(item.key)), [filtered, checked])
  const doneTodos = useMemo(() => filtered.filter((item) => checked.has(item.key)), [filtered, checked])

  const toggle = (key: string) => {
    hapticSelect()
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      saveChecked(next)
      return next
    })
  }

  const clearDone = () => {
    hapticSelect()
    const visibleDoneKeys = new Set(doneTodos.map((item) => item.key))
    setChecked((prev) => {
      const next = new Set([...prev].filter((key) => !visibleDoneKeys.has(key)))
      saveChecked(next)
      return next
    })
  }

  return (
    <div className="screen">
      <header className="screen-header">
        <h1 className="screen-title">To-Dos</h1>
        {allTodos.length > 0 && (
          <p className="text-soft mt-1 text-sm">
            {openTodos.length === 1 ? '1 open' : `${openTodos.length} open`}
            {doneTodos.length > 0 ? ` · ${doneTodos.length} done` : ''}
          </p>
        )}
      </header>

      {status === 'loading' && notes.length === 0 && (
        <div className="screen-loading">
          <Spinner label="Loading your to-dos" />
        </div>
      )}

      {status === 'error' && (
        <div role="alert" className="notice notice-error mb-4 flex items-center gap-3">
          <p className="min-w-0 flex-1">Your to-dos could not be loaded. Check your connection.</p>
          <Button size="sm" variant="secondary" className="shrink-0" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {openTodos.length > 0 && (
        <ul className="card divide-y divide-md3-outline-variant/70">
          {openTodos.map((item) => (
            <li key={item.key} className="flex items-center gap-1 pr-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={false}
                aria-label={`Mark "${item.text}" done`}
                onClick={() => toggle(item.key)}
                className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-full active:bg-md3-on-surface/10"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-md border-2 border-md3-primary/80" />
              </button>
              <Link
                to={`/notes/${item.noteId}`}
                onClick={() => hapticSelect()}
                className="flex min-w-0 flex-1 items-center gap-2 py-3 transition-colors active:opacity-80"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[0.9375rem] leading-snug text-md3-on-surface">{item.text}</p>
                  <p className="text-faint clamp-1 mt-0.5 text-xs">
                    {item.noteTitle} · {formatDay(item.createdAt)}
                  </p>
                </div>
                <ChevronIcon className="text-faint h-4 w-4 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {doneTodos.length > 0 && (
        <section className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="eyebrow">Done</h2>
            <Button size="sm" variant="ghost" onClick={clearDone} className="-my-1 -mr-3 text-md3-on-surface-variant">
              Uncheck all
            </Button>
          </div>
          <ul className="card divide-y divide-md3-outline-variant/70 opacity-75">
            {doneTodos.map((item) => (
              <li key={item.key} className="flex items-center gap-1 pr-2">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={true}
                  aria-label={`Mark "${item.text}" open`}
                  onClick={() => toggle(item.key)}
                  className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-full active:bg-md3-on-surface/10"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-md3-primary text-md3-on-primary">
                    <CheckIcon className="h-3.5 w-3.5" />
                  </span>
                </button>
                <Link
                  to={`/notes/${item.noteId}`}
                  onClick={() => hapticSelect()}
                  className="flex min-w-0 flex-1 items-center gap-2 py-3 transition-colors active:opacity-80"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-soft text-[0.9375rem] leading-snug line-through">{item.text}</p>
                    <p className="text-faint clamp-1 mt-0.5 text-xs">
                      {item.noteTitle} · {formatDay(item.createdAt)}
                    </p>
                  </div>
                  <ChevronIcon className="text-faint h-4 w-4 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {status === 'ready' && filtered.length === 0 && (
        <div className="empty-state">
          <p className="headline">{searchQuery.trim() ? 'No matching to-dos' : 'No to-dos yet'}</p>
          <p className="text-soft mt-3 max-w-[19rem] text-base leading-relaxed">
            {searchQuery.trim()
              ? `Nothing in your to-dos matches “${searchQuery.trim()}”.`
              : 'When you mention something to do in a note, it gathers here so you can check it off.'}
          </p>
        </div>
      )}
    </div>
  )
}
