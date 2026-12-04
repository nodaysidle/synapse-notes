import { HTMLAttributes, KeyboardEvent, ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { pushModal } from '../../lib/modalStack'

interface DialogProps extends HTMLAttributes<HTMLDivElement> {
  open: boolean
  onClose: () => void
  title: string
  children?: ReactNode
  icon?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  onConfirm?: () => void
  variant?: 'default' | 'destructive'
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  icon,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  variant = 'default',
  className = '',
  ...props
}: DialogProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const previouslyFocused = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    previouslyFocused.current = document.activeElement as HTMLElement | null
    const target = containerRef.current?.querySelector<HTMLElement>('[data-dialog-confirm]')
    ;(target ?? containerRef.current)?.focus()
    // Android Back dismisses this dialog before popping navigation.
    const pop = pushModal(() => onCloseRef.current())
    return () => {
      previouslyFocused.current?.focus()
      pop()
    }
  }, [open])

  if (!open) return null

  const destructive = variant === 'destructive'

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const container = containerRef.current
    if (!container) return
    const focusables = Array.from(
      container.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => !el.hasAttribute('disabled'))
    if (!focusables.length) return
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-md3-scrim/60" aria-hidden="true" onClick={onClose} />
      <div
        ref={containerRef}
        role={destructive ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby="dialog-content"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`relative w-full max-w-sm rounded-md3-2xl bg-md3-surface-container-high p-6 text-md3-on-surface shadow-elevation-3 outline-none ${className}`}
        {...props}
      >
        {icon && <div className="mb-4 flex justify-center text-md3-on-surface-variant">{icon}</div>}
        <h2 id="dialog-title" className="text-headline-small">
          {title}
        </h2>
        <div id="dialog-content" className="mt-4 text-body-medium text-md3-on-surface-variant">
          {children}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md3-xs px-3 py-2 text-label-large text-md3-primary transition-colors hover:bg-md3-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            data-dialog-confirm
            onClick={() => {
              onConfirm?.()
              onClose()
            }}
            className={`rounded-md3-xs px-3 py-2 text-label-large transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
              destructive
                ? 'text-md3-error hover:bg-md3-error/10'
                : 'text-md3-primary hover:bg-md3-primary/10'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
