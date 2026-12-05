import { useSyncExternalStore } from 'react'
import { askNotes, type AskSource } from './api'

/**
 * The questions asked against your notes. Persisted in localStorage so
 * conversations survive app restarts, with in-place retry and abort on clear.
 */
export interface Exchange {
  id: number
  question: string
  state: 'asking' | 'answered' | 'failed'
  answer: string | null
  sources: AskSource[]
}

const STORAGE_KEY = 'synapse.askExchanges.v1'
const MAX_STORED_EXCHANGES = 30

function isAskSource(value: unknown): value is AskSource {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<AskSource>
  return (
    typeof candidate.n === 'number' &&
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    (candidate.image_url === null || typeof candidate.image_url === 'string') &&
    typeof candidate.created_at === 'string' &&
    typeof candidate.cited === 'boolean'
  )
}

function isStoredExchange(value: unknown): value is Exchange {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<Exchange>
  return (
    typeof candidate.id === 'number' &&
    Number.isFinite(candidate.id) &&
    typeof candidate.question === 'string' &&
    (candidate.state === 'asking' || candidate.state === 'answered' || candidate.state === 'failed') &&
    (candidate.answer === null || typeof candidate.answer === 'string') &&
    Array.isArray(candidate.sources) &&
    candidate.sources.every(isAskSource)
  )
}

function loadExchanges(): Exchange[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isStoredExchange).map((exchange) =>
      // An in-flight request from a previous session will never resolve.
      exchange.state === 'asking' ? { ...exchange, state: 'failed' } : exchange,
    )
  } catch {
    return []
  }
}

function saveExchanges(next: Exchange[]): void {
  try {
    const trimmed = next.slice(-MAX_STORED_EXCHANGES)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

let exchanges: Exchange[] = loadExchanges()
let lastId = exchanges.reduce((max, exchange) => Math.max(max, exchange.id), 0)
const listeners = new Set<() => void>()
const controllers = new Map<number, AbortController>()

function set(next: Exchange[]): void {
  exchanges = next
  saveExchanges(next)
  listeners.forEach((listener) => listener())
}

function patch(id: number, changes: Partial<Exchange>): void {
  if (!exchanges.some((exchange) => exchange.id === id)) return
  set(exchanges.map((exchange) => (exchange.id === id ? { ...exchange, ...changes } : exchange)))
}

function runAsk(id: number, question: string): void {
  controllers.get(id)?.abort()
  const controller = new AbortController()
  controllers.set(id, controller)

  askNotes(question)
    .then((result) => {
      if (controller.signal.aborted) return
      controllers.delete(id)
      patch(id, { state: 'answered', answer: result.answer, sources: result.sources })
    })
    .catch((error: unknown) => {
      if (controller.signal.aborted) return
      controllers.delete(id)
      console.error('Ask failed:', error)
      patch(id, { state: 'failed' })
    })
}

export function ask(question: string): void {
  const trimmed = question.trim()
  if (!trimmed) return
  lastId += 1
  const id = lastId
  set([...exchanges, { id, question: trimmed, state: 'asking', answer: null, sources: [] }])
  runAsk(id, trimmed)
}

/** Retries a failed exchange in place without duplicating it in the list. */
export function retryExchange(id: number): void {
  const target = exchanges.find((exchange) => exchange.id === id)
  if (!target || target.state === 'asking') return
  patch(id, { state: 'asking', answer: null, sources: [] })
  runAsk(id, target.question)
}

export function clearExchanges(): void {
  controllers.forEach((controller) => controller.abort())
  controllers.clear()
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
