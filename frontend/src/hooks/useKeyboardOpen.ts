import { useEffect, useState } from 'react'

/** The on-screen keyboard takes at least this much of the window. */
const KEYBOARD_MIN_HEIGHT = 150

/** True while the on-screen keyboard is showing. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    // The tallest the window has been is its height with the keyboard closed.
    let fullHeight = viewport.height
    let width = viewport.width
    const update = () => {
      // A new width is a rotation, not a keyboard: measure the height afresh.
      if (Math.abs(viewport.width - width) > 1) {
        width = viewport.width
        fullHeight = viewport.height
      }
      fullHeight = Math.max(fullHeight, viewport.height)
      setOpen(fullHeight - viewport.height > KEYBOARD_MIN_HEIGHT)
    }
    viewport.addEventListener('resize', update)
    return () => viewport.removeEventListener('resize', update)
  }, [])

  return open
}
