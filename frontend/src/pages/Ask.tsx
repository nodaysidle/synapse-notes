import { FormEvent, Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronIcon, SendIcon } from '../components/icons'
import { Spinner } from '../components/ui'
import { useNotes } from '../contexts/NotesContext'
import type { AskSource } from '../lib/api'
import { ask, clearExchanges, type Exchange, useExchanges } from '../lib/askStore'
import { formatDay } from '../utils/formatting'

const MAX_QUESTION = 500

/** The answer with its "[2]" citations set as small markers. */
function Answer({ text }: { text: string }) {
  const parts = text.split(/(\[\d+\])/g)
  return (
    <p className="whitespace-pre-wrap text-[1.0625rem] leading-relaxed text-md3-on-surface">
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

function Sources({ sources }: { sources: AskSource[] }) {
  const cited = sources.filter((source) => source.cited)
  // With nothing cited, the closest notes are still worth offering.
  const shown = cited.length > 0 ? cited : sources.slice(0, 3)
  if (shown.length === 0) return null

  return (
    <div className="mt-4">
      <h3 className="eyebrow mb-2">{cited.length > 0 ? 'From your notes' : 'Closest notes'}</h3>
      <div className="card divide-y divide-md3-outline-variant/70">
        {shown.map((source) => (
          <Link
            key={source.id}
            to={`/notes/${source.id}`}
            className="flex min-h-[3.75rem] items-center gap-3 px-3.5 py-2 active:bg-md3-surface-container-high"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-md3-primary-container text-xs font-semibold text-md3-on-primary-container">
              {source.n}
            </span>
            <div className="min-w-0 flex-1">
              <p className="clamp-1 text-sm font-semibold text-md3-on-surface">{source.title}</p>
              <p className="text-faint text-xs">{formatDay(source.created_at)}</p>
            </div>
            <ChevronIcon className="text-faint h-5 w-5 shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  )
}

function ExchangeView({ exchange }: { exchange: Exchange }) {
  return (
    <article>
      <h2 className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-lg bg-md3-surface-container-highest px-4 py-2.5 text-base font-medium text-md3-on-surface">
        {exchange.question}
      </h2>
      <div className="mt-4" aria-live="polite">
        {exchange.state === 'asking' && (
          <div className="text-soft flex items-center gap-3 text-sm">
            <Spinner size="sm" label="Reading your notes" />
            Reading your notes…
          </div>
        )}
        {exchange.state === 'failed' && (
          <div className="notice notice-error flex items-center gap-3">
            <p className="min-w-0 flex-1">No answer came back. Check your connection.</p>
            <button
              type="button"
              onClick={() => ask(exchange.question)}
              className="min-h-[48px] shrink-0 rounded-full px-3 text-sm font-semibold"
            >
              Ask again
            </button>
          </div>
        )}
        {exchange.state === 'answered' &&
          (exchange.answer ? (
            <>
              <Answer text={exchange.answer} />
              <Sources sources={exchange.sources} />
            </>
          ) : (
            <p className="text-soft text-base">There are no notes to answer from yet.</p>
          ))}
      </div>
    </article>
  )
}

export default function Ask() {
  const { notes } = useNotes()
  const exchanges = useExchanges()
  const [question, setQuestion] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  const suggestions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const note of notes) for (const tag of note.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    const topTag = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    return [
      'What do I still need to do?',
      'What was on my mind this week?',
      ...(topTag ? [`What have I said about ${topTag}?`] : []),
    ]
  }, [notes])

  const latest = exchanges[exchanges.length - 1]
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [exchanges.length, latest?.state])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || latest?.state === 'asking') return
    ask(trimmed)
    setQuestion('')
  }

  return (
    <div className="screen screen-with-composer">
      <header className="mb-5 flex items-center justify-between">
        <h1 className="screen-title">Ask</h1>
        {exchanges.length > 0 && (
          <button
            type="button"
            onClick={clearExchanges}
            className="-mr-3 min-h-[48px] rounded-full px-3 text-sm font-semibold text-md3-on-surface-variant"
          >
            Clear
          </button>
        )}
      </header>

      {exchanges.length === 0 ? (
        <div>
          <p className="text-soft text-base leading-relaxed">
            Ask anything about what you have recorded. The answer comes only from your notes and shows which ones.
          </p>
          {notes.length > 0 && (
            <div className="mt-6 flex flex-col items-start gap-2.5">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => ask(suggestion)}
                  className="btn-secondary min-h-[48px] px-4 text-left text-sm !font-medium"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-9">
          {exchanges.map((exchange) => (
            <ExchangeView key={exchange.id} exchange={exchange} />
          ))}
        </div>
      )}
      <div ref={endRef} />

      <form onSubmit={submit} className="composer">
        <div className="mx-auto flex max-w-[32rem] items-center gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Ask about your notes</span>
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask about your notes"
              enterKeyHint="send"
              maxLength={MAX_QUESTION}
              className="field !rounded-full"
            />
          </label>
          <button
            type="submit"
            disabled={!question.trim() || latest?.state === 'asking'}
            aria-label="Ask"
            className="btn-primary flex h-[3.25rem] w-[3.25rem] shrink-0 items-center justify-center disabled:opacity-40"
          >
            <SendIcon />
          </button>
        </div>
      </form>
    </div>
  )
}
