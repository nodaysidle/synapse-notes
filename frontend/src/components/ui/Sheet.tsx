import { KeyboardEvent, PointerEvent, ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { hapticSelect } from '../../lib/haptics'
import { pushModal } from '../../lib/modalStack'

export interface SheetProps {
  open: boolean
  onClose: () => void
  /** Read to screen readers; the sheet has no visible title. */
  label: string
  /** Optional taller sheet for scrollable views like AskSheet (uses max-h-[88dvh]). */
  tall?: boolean
  children: ReactNode
}

const DISMISS_DISTANCE = 88
const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/** A bottom sheet within thumb reach, with swipe-down dismiss, scroll lock, and focus trap. */
export function Sheet({ open, onClose, label, tall = false, children }: SheetProps) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const sheetRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{ active: boolean; pointerId: number | null; startY: number; startTime: number }>({
    active: false,
    pointerId: null,
    startY: 0,
    startTime: 0,
  })

  useEffect(() => {
    if (!open) return
    hapticSelect()
    setDragY(0)
    setDragging(false)
    const previous = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const firstFocusable = sheetRef.current?.querySelector<HTMLElement>(FOCUSABLE)
    firstFocusable?.focus()
    // Android Back closes the sheet before it leaves the screen.
    const pop = pushModal(() => onCloseRef.current())
    return () => {
      pop()
      document.body.style.overflow = previousOverflow
      previous?.focus()
    }
  }, [open])

  if (!open) return null

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const items = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startY: event.clientY,
      startTime: performance.now(),
    }
    setDragging(true)
  }

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || event.pointerId !== dragRef.current.pointerId) return
    const delta = Math.max(0, event.clientY - dragRef.current.startY)
    setDragY(delta)
  }

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || event.pointerId !== dragRef.current.pointerId) return
    const delta = Math.max(0, event.clientY - dragRef.current.startY)
    const elapsed = Math.max(1, performance.now() - dragRef.current.startTime)
    const velocity = delta / elapsed
    dragRef.current = { active: false, pointerId: null, startY: 0, startTime: 0 }
    setDragging(false)
    if (delta > DISMISS_DISTANCE || (delta > 36 && velocity > 0.5)) {
      setDragY(0)
      onClose()
    } else {
      setDragY(0)
    }
  }

  const cancelDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || event.pointerId !== dragRef.current.pointerId) return
    dragRef.current = { active: false, pointerId: null, startY: 0, startTime: 0 }
    setDragging(false)
    setDragY(0)
  }

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-end justify-center">
      <div className="sheet-scrim absolute inset-0 bg-black/60" aria-hidden="true" onClick={onClose} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`sheet flex flex-col ${tall ? 'max-h-[88dvh]' : 'max-h-[90dvh]'}`}
        style={
          dragY > 0 || dragging
            ? {
                transform: `translateY(${dragY}px)`,
                transition: dragging ? 'none' : 'transform 180ms cubic-bezier(0.2, 0, 0, 1)',
              }
            : undefined
        }
        onKeyDown={handleKeyDown}
      >
        <div
          className="flex shrink-0 cursor-grab touch-none items-center justify-center py-2.5 active:cursor-grabbing"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={cancelDrag}
          aria-hidden="true"
        >
          <div className="h-1 w-9 rounded-full bg-md3-outline-variant" />
        </div>
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
