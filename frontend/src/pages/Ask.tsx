import { FormEvent, Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { SendIcon } from '../components/icons'
import { NoteRow } from '../components/NoteCard'
import { Button, Spinner } from '../components/ui'
import { useNotes } from '../contexts/NotesContext'
import type { AskSource } from '../lib/api'
import { ask, clearExchanges, type Exchange, useExchanges } from '../lib/askStore'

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

function ExchangeView({ exchange }: { exchange: Exchange }) {
  return (
    <article>
      {/* Your question is a slip, like your notes; the answer is the app's and sits on the ground. */}
      <h2 className="slip ml-auto w-fit max-w-[85%] rounded-md3-md rounded-br-md3-xs bg-md3-surface-container px-4 py-2.5 text-base font-medium">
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
          <div role="alert" className="notice notice-error flex items-center gap-3">
            <p className="min-w-0 flex-1">No answer came back. Check your connection.</p>
            <Button size="sm" variant="secondary" className="shrink-0" onClick={() => ask(exchange.question)}>
              Try again
            </Button>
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
      <header className="screen-header flex items-center justify-between">
        <h1 className="screen-title">Ask</h1>
        {exchanges.length > 0 && (
          <Button size="sm" variant="ghost" onClick={clearExchanges} className="-my-1.5 -mr-4 text-md3-on-surface-variant">
            Clear
          </Button>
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
                <Button
                  key={suggestion}
                  variant="secondary"
                  size="sm"
                  onClick={() => ask(suggestion)}
                  className="py-2 text-left"
                >
                  {suggestion}
                </Button>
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
      <div ref={endRef} className="composer-anchor" />

      <form onSubmit={submit} className="composer">
        <div className="mx-auto flex max-w-[31.75rem] items-center gap-2">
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
            className="btn-primary flex h-[3.25rem] w-[3.25rem] shrink-0 items-center justify-center"
          >
            <SendIcon />
          </button>
        </div>
      </form>
    </div>
  )
}
