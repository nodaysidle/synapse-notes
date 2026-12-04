import { ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

interface SnackbarOptions {
  actionLabel?: string
  onAction?: () => void
  duration?: number
}

interface SnackbarEntry extends SnackbarOptions {
  id: number
  text: string
}

interface SnackbarContextValue {
  show: (text: string, options?: SnackbarOptions) => void
}

const SnackbarContext = createContext<SnackbarContextValue | null>(null)

export function useSnackbar(): SnackbarContextValue {
  const ctx = useContext(SnackbarContext)
  if (!ctx) throw new Error('useSnackbar must be used within SnackbarProvider')
  return ctx
}

const DEFAULT_DURATION = 4000

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<SnackbarEntry[]>([])
  const nextId = useRef(0)

  const show = useCallback((text: string, options: SnackbarOptions = {}) => {
    nextId.current += 1
    setQueue((prev) => [...prev, { id: nextId.current, text, ...options }])
  }, [])

  const dismiss = useCallback(() => {
    setQueue((prev) => prev.slice(1))
  }, [])

  useEffect(() => {
    const current = queue[0]
    if (!current) return
    const timer = window.setTimeout(dismiss, current.duration ?? DEFAULT_DURATION)
    return () => window.clearTimeout(timer)
  }, [queue, dismiss])

  const current = queue[0]

  return (
    <SnackbarContext.Provider value={{ show }}>
      {children}
      {current && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-24 z-[400] flex justify-center"
        >
          <div className="flex w-full max-w-md items-center gap-3 rounded-md3-md bg-md3-surface-container-highest px-4 py-3 text-md3-on-surface shadow-elevation-3">
            <p className="min-w-0 flex-1 text-body-medium">{current.text}</p>
            {current.actionLabel && (
              <button
                type="button"
                onClick={() => {
                  current.onAction?.()
                  dismiss()
                }}
                className="shrink-0 rounded-md3-xs px-2 py-1 text-label-large text-md3-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                {current.actionLabel}
              </button>
            )}
          </div>
        </div>
      )}
    </SnackbarContext.Provider>
  )
}
