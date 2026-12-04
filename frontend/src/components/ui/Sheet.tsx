import { ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { pushModal } from '../../lib/modalStack'

interface SheetProps {
  open: boolean
  onClose: () => void
  /** Read to screen readers; the sheet has no visible title. */
  label: string
  children: ReactNode
}

/** A bottom sheet for a short list of actions, within thumb reach. */
export function Sheet({ open, onClose, label, children }: SheetProps) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const sheetRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    sheetRef.current?.querySelector<HTMLElement>('button')?.focus()
    // Android Back closes the sheet before it leaves the screen.
    const pop = pushModal(() => onCloseRef.current())
    return () => {
      pop()
      previous?.focus()
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/60" aria-hidden="true" onClick={onClose} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="sheet"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose()
        }}
      >
        <div className="mx-auto mb-2 h-1 w-8 rounded-full bg-md3-outline-variant" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body,
  )
}
