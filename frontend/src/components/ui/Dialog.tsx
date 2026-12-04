import { KeyboardEvent, ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { pushModal } from '../../lib/modalStack'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  children?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  /** A destructive dialog opens with Cancel focused, so Enter cannot destroy anything. */
  variant?: 'default' | 'destructive'
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  variant = 'default',
}: DialogProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const destructive = variant === 'destructive'

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const selector = destructive ? '[data-dialog-cancel]' : '[data-dialog-confirm]'
    containerRef.current?.querySelector<HTMLElement>(selector)?.focus()
    const pop = pushModal(() => onCloseRef.current())
    return () => {
      pop()
      previous?.focus()
    }
  }, [open, destructive])

  if (!open) return null

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const buttons = Array.from(containerRef.current?.querySelectorAll<HTMLElement>('button') ?? [])
    if (buttons.length === 0) return
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const action = 'min-h-[48px] min-w-[72px] rounded-full px-4 text-sm font-semibold'

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-black/60" aria-hidden="true" onClick={onClose} />
      <div
        ref={containerRef}
        role={destructive ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby="dialog-content"
        onKeyDown={handleKeyDown}
        className="relative w-full max-w-sm rounded-[1.75rem] bg-md3-surface-container-high p-6 shadow-elevation-3"
      >
        <h2 id="dialog-title" className="text-title-large text-md3-on-surface">
          {title}
        </h2>
        <div id="dialog-content" className="text-soft mt-3 text-body-medium">
          {children}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" data-dialog-cancel onClick={onClose} className={`${action} text-md3-on-surface active:bg-md3-on-surface/10`}>
            {cancelLabel}
          </button>
          <button
            type="button"
            data-dialog-confirm
            onClick={() => {
              onConfirm()
              onClose()
            }}
            className={`${action} ${
              destructive ? 'bg-md3-error text-md3-on-error' : 'bg-md3-primary text-md3-on-primary'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
