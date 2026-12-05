import { KeyboardEvent, ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { hapticSelect } from '../../lib/haptics'
import { pushModal } from '../../lib/modalStack'
import { Button } from './Button'

export interface DialogProps {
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
    hapticSelect()
    const previous = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const selector = destructive ? '[data-dialog-cancel]' : '[data-dialog-confirm]'
    containerRef.current?.querySelector<HTMLElement>(selector)?.focus()
    const pop = pushModal(() => onCloseRef.current())
    return () => {
      pop()
      document.body.style.overflow = previousOverflow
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

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-6">
      <div className="dialog-scrim absolute inset-0 bg-black/60" aria-hidden="true" onClick={onClose} />
      <div
        ref={containerRef}
        role={destructive ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby="dialog-content"
        onKeyDown={handleKeyDown}
        className="dialog-panel relative w-full max-w-sm rounded-md3-xl border border-md3-outline-variant bg-md3-surface-container-high p-6 shadow-elevation-3"
      >
        <h2 id="dialog-title" className="font-display text-[1.375rem] font-semibold leading-7 text-md3-on-surface">
          {title}
        </h2>
        <div id="dialog-content" className="text-soft mt-3 text-body-medium">
          {children}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" size="sm" data-dialog-cancel onClick={onClose} className="min-w-[72px]">
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            size="sm"
            data-dialog-confirm
            onClick={() => {
              onConfirm()
              onClose()
            }}
            className="min-w-[72px]"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
