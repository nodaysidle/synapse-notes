import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useWorkspace } from '../contexts/WorkspaceContext'
import { askNotes } from '../lib/edgeFunctions'
import type { AskNotesResult, AskNotesSource } from '../lib/edgeFunctions'
import { pushModal } from '../lib/modalStack'
import { Button, Input } from './ui'
import { Spinner } from './ui/Spinner'
import { formatDateShort } from '../utils/formatting'

interface AskNotesProps {
  open: boolean
  onClose: () => void
}

function SourceRow({ source, onOpen }: { source: AskNotesSource; onOpen: () => void }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-xl border border-accent/15 bg-md3-on-surface/5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2 px-3 py-3 text-left min-h-[48px]"
      >
        <svg
          className={`h-4 w-4 shrink-0 text-accent transition-transform ${expanded ? 'rotate-90' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-md3-on-surface">
          {source.title || 'Untitled note'}
        </span>
        {typeof source.similarity === 'number' && (
          <span className="shrink-0 rounded-full bg-accent/20 px-2 py-0.5 text-[11px] text-accent">
            {Math.round(source.similarity * 100)}%
          </span>
        )}
      </button>
      {expanded && (
        <div className="border-t border-md3-outline-variant/50 px-3 py-3">
          <p className="text-xs text-muted">{formatDateShort(source.created_at)}</p>
          <Button variant="secondary" size="sm" onClick={onOpen} className="mt-2">
            Open note
          </Button>
        </div>
      )}
    </div>
  )
}

export default function AskNotes({ open, onClose }: AskNotesProps) {
  const navigate = useNavigate()
  const { workspace } = useWorkspace()
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AskNotesResult | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  // Register with the modal stack so Android Back dismisses this first.
  useEffect(() => {
    if (!open) return
    const pop = pushModal(() => onCloseRef.current())
    inputRef.current?.focus()
    return pop
  }, [open ])

  useEffect(() => {
    if (!open) {
      setQuestion('')
      setError(null)
      setResult(null)
      setLoading(false)
    }
  }, [open])

  if (!open) return null

  const handleAsk = async () => {
    const q = question.trim()
    if (!q || !workspace || loading) return
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const answer = await askNotes(q, workspace.id, 5)
      setResult(answer)
    } catch (err) {
      console.error('Ask Notes failed:', err)
      setError('Could not get an answer. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenSource = (id: string) => {
    onClose()
    navigate(`/notes/${id}`)
  }

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Ask Synapse">
      <div className="absolute inset-0 bg-md3-scrim/60" aria-hidden="true" onClick={onClose} />
      <div className="relative flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl border border-accent/20 bg-md3-surface-container-high p-5 shadow-elevation-3 sm:rounded-3xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-md3-on-surface">Ask Synapse</h2>
            <p className="text-xs text-muted">Answers from your notes, with sources.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ask Synapse"
            className="flex h-11 w-11 items-center justify-center rounded-full text-md3-on-surface-variant transition-colors hover:bg-md3-on-surface/10"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <Input
              ref={inputRef}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAsk()
              }}
              placeholder="What did I note about…?"
              aria-label="Ask a question about your notes"
            />
          </div>
          <Button onClick={handleAsk} loading={loading} disabled={!question.trim()} className="shrink-0">
            Ask
          </Button>
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          {loading && (
            <div className="flex items-center gap-2 py-6 text-muted">
              <Spinner size="sm" label="Thinking..." />
              <span className="text-sm">Searching your notes…</span>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-md3-error/40 bg-md3-error-container/50 px-4 py-3 text-sm text-md3-error">
              {error}
            </p>
          )}

          {result && (
            <div className="space-y-4">
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-md3-on-surface">
                {result.answer}
              </p>
              {result.sources.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Sources ({result.sources.length})
                  </h3>
                  {result.sources.map((source) => (
                    <SourceRow
                      key={source.id}
                      source={source}
                      onOpen={() => handleOpenSource(source.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {!loading && !error && !result && (
            <p className="py-6 text-center text-sm text-muted">
              Ask anything — Synapse searches your notes by meaning and cites what it used.
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
