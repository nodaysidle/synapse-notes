import { ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Button } from './Button'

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

  // Keyed on the message showing, so queueing another does not restart its timer.
  const current = queue[0]
  useEffect(() => {
    if (!current) return
    const timer = window.setTimeout(dismiss, current.duration ?? DEFAULT_DURATION)
    return () => window.clearTimeout(timer)
  }, [current, dismiss])

  return (
    <SnackbarContext.Provider value={{ show }}>
      {children}
      {current && (
        <div
          role="status"
          aria-live="polite"
          className="snackbar-slot"
        >
          <div className="slip flex w-full max-w-md items-center gap-3 rounded-md3-md bg-md3-surface-container py-2 pl-4 pr-2 shadow-elevation-3">
            <p className="min-w-0 flex-1 py-2 text-body-medium">{current.text}</p>
            {current.actionLabel && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  current.onAction?.()
                  dismiss()
                }}
                className="shrink-0 text-md3-primary"
              >
                {current.actionLabel}
              </Button>
            )}
          </div>
        </div>
      )}
    </SnackbarContext.Provider>
  )
}
