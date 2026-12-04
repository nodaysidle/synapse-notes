import { useNavigate } from 'react-router-dom'

/**
 * The on-screen Back arrow: back through the app's history when there is one,
 * otherwise to `fallback` (the screen was opened directly, with nothing behind it).
 */
export function useGoBack(fallback = '/'): () => void {
  const navigate = useNavigate()
  return () => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) navigate(-1)
    else navigate(fallback, { replace: true })
  }
}
