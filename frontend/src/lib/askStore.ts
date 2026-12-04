import { useSyncExternalStore } from 'react'
import { askNotes, type AskSource } from './api'

/**
 * The questions asked since the app was opened. Kept outside the Ask screen
 * so switching tabs and coming back does not lose an answer.
 */
export interface Exchange {
  id: number
  question: string
  state: 'asking' | 'answered' | 'failed'
  answer: string | null
  sources: AskSource[]
}

let exchanges: Exchange[] = []
let lastId = 0
const listeners = new Set<() => void>()

function set(next: Exchange[]): void {
  exchanges = next
  listeners.forEach((listener) => listener())
}

function patch(id: number, changes: Partial<Exchange>): void {
  set(exchanges.map((exchange) => (exchange.id === id ? { ...exchange, ...changes } : exchange)))
}

export function ask(question: string): void {
  lastId += 1
  const id = lastId
  set([...exchanges, { id, question, state: 'asking', answer: null, sources: [] }])
  askNotes(question)
    .then((result) => patch(id, { state: 'answered', answer: result.answer, sources: result.sources }))
    .catch((error: unknown) => {
      console.error('Ask failed:', error)
      patch(id, { state: 'failed' })
    })
}

export function clearExchanges(): void {
  set([])
}

export function useExchanges(): Exchange[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => exchanges,
  )
}
