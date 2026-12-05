import { FormEvent, Fragment, useEffect, useRef, useState } from 'react'
import { CloseIcon, SendIcon } from './icons'
import { NoteRow } from './NoteCard'
import { Button, Sheet, Spinner } from './ui'
import type { AskSource } from '../lib/api'
import { ask, clearExchanges, type Exchange, retryExchange, useExchanges } from '../lib/askStore'
import { hapticSelect } from '../lib/haptics'

const MAX_QUESTION = 500

export interface AskSheetProps {
  open: boolean
  onClose: () => void
  initialQuestion?: string | null
  onConsumedSeed?: () => void
}

/** The answer with its "[2]" citations set as small markers. */
function Answer({ text }: { text: string }) {
  const parts = text.split(/(\[\d+\])/g)
  return (
    <p className="whitespace-pre-wrap text-[1rem] leading-relaxed text-md3-on-surface">
      {parts.map((part, index) => {
        const cited = /^\[(\d+)\]$/.exec(part)
        if (!cited) return <Fragment key={index}>{part}</Fragment>
        return (
          <sup key={index} className="mx-0.5 font-semibold text-md3-primary">
            {cited[1]}
          </sup>
        )
      })}
    </p>
  )
}

function Sources({ sources, onNavigate }: { sources: AskSource[]; onNavigate: () => void }) {
  const cited = sources.filter((source) => source.cited)
  const shown = cited.length > 0 ? cited : sources.slice(0, 3)
  if (shown.length === 0) return null

  return (
    <div className="mt-3.5">
      <h3 className="eyebrow mb-2">{cited.length > 0 ? 'From your notes' : 'Closest notes'}</h3>
      <div className="card divide-y divide-md3-outline-variant/70" onClick={onNavigate}>
        {shown.map((source) => (
          <NoteRow
            key={source.id}
            id={source.id}
            title={source.title}
            imageUrl={source.image_url}
            createdAt={source.created_at}
            badge={cited.length > 0 ? source.n : undefined}
          />
        ))}
      </div>
    </div>
  )
}

function ExchangeView({ exchange, onNavigate }: { exchange: Exchange; onNavigate: () => void }) {
  return (
    <article>
      <h2 className="slip ml-auto w-fit max-w-[85%] rounded-md3-md rounded-br-md3-xs bg-md3-surface-container px-4 py-2.5 text-base font-medium">
        {exchange.question}
      </h2>
      <div className="mt-3.5" aria-live="polite">
        {exchange.state === 'asking' && (
          <div className="text-soft flex items-center gap-3 text-sm">
            <Spinner size="sm" label="Reading your notes" />
            Reading your notes…
          </div>
        )}
        {exchange.state === 'failed' && (
          <div role="alert" className="notice notice-error flex items-center gap-3">
            <p className="min-w-0 flex-1">No answer came back. Check your connection.</p>
            <Button
              size="sm"
              variant="secondary"
              className="shrink-0"
              onClick={() => {
                hapticSelect()
                retryExchange(exchange.id)
              }}
            >
              Try again
            </Button>
          </div>
        )}
        {exchange.state === 'answered' &&
          (exchange.answer ? (
            <>
              <Answer text={exchange.answer} />
              <Sources sources={exchange.sources} onNavigate={onNavigate} />
            </>
          ) : (
            <p className="text-soft text-base">There are no notes to answer from yet.</p>
          ))}
      </div>
    </article>
  )
}

export default function AskSheet({ open, onClose, initialQuestion, onConsumedSeed }: AskSheetProps) {
  const exchanges = useExchanges()
  const [question, setQuestion] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const consumedSeedRef = useRef<string | null>(null)

  const isAsking = exchanges.some((exchange) => exchange.state === 'asking')
  const latest = exchanges[exchanges.length - 1]

  useEffect(() => {
    const trimmed = initialQuestion?.trim() ?? ''
    if (!open || !trimmed) {
      if (!trimmed) consumedSeedRef.current = null
      return
    }
    if (consumedSeedRef.current === trimmed) return
    consumedSeedRef.current = trimmed
    ask(trimmed)
    onConsumedSeed?.()
  }, [open, initialQuestion, onConsumedSeed])

  useEffect(() => {
    if (!open) return
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [open, exchanges.length, latest?.state])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || isAsking) return
    hapticSelect()
    ask(trimmed)
    setQuestion('')
  }

  return (
    <Sheet open={open} onClose={onClose} label="Ask your notes" tall>
      <div className="flex max-h-[78dvh] flex-col">
        <header className="flex items-center justify-between border-b border-md3-outline-variant/60 px-3 pb-3 pt-1">
          <div>
            <h2 className="font-display text-xl font-semibold text-md3-on-surface">Ask your notes</h2>
            <p className="text-faint text-xs">Answers come only from what you have recorded.</p>
          </div>
          <div className="flex items-center gap-1">
            {exchanges.length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  hapticSelect()
                  clearExchanges()
                }}
                className="text-md3-on-surface-variant"
              >
                Clear
              </Button>
            )}
            <button type="button" onClick={onClose} aria-label="Close Ask" className="icon-button">
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          {exchanges.length === 0 ? (
            <p className="text-soft py-6 text-sm leading-relaxed">
              Ask a question about anything you have saved. Every answer cites the exact notes it used.
            </p>
          ) : (
            <div className="space-y-7">
              {exchanges.map((exchange) => (
                <ExchangeView key={exchange.id} exchange={exchange} onNavigate={onClose} />
              ))}
            </div>
          )}
          <div ref={endRef} className="h-2" />
        </div>

        <form onSubmit={submit} className="border-t border-md3-outline-variant/60 px-2 pb-1 pt-3">
          <div className="flex items-center gap-2">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Ask about your notes</span>
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask a follow-up…"
                enterKeyHint="send"
                maxLength={MAX_QUESTION}
                className="field !rounded-full"
              />
            </label>
            <button
              type="submit"
              disabled={!question.trim() || isAsking}
              aria-label="Ask"
              className="btn-primary flex h-12 w-12 shrink-0 items-center justify-center"
            >
              <SendIcon />
            </button>
          </div>
        </form>
      </div>
    </Sheet>
  )
}
