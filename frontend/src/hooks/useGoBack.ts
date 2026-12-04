import { useNavigate } from 'react-router-dom'

/** True when React Router has a previous screen behind this one. */
export function hasAppHistory(): boolean {
  return ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0
}

/**
 * The on-screen Back arrow: back through the app's history when there is one,
 * otherwise to `fallback` (the screen was opened directly, with nothing behind it).
 */
export function useGoBack(fallback = '/'): () => void {
  const navigate = useNavigate()
  return () => {
    if (hasAppHistory()) navigate(-1)
    else navigate(fallback, { replace: true })
  }
}
