import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation, useOutletContext } from 'react-router-dom'
import { useKeyboardOpen } from '../hooks/useKeyboardOpen'
import { hapticSelect } from '../lib/haptics'
import AskSheet from './AskSheet'
import LiveTapeStrip from './LiveTapeStrip'
import ThumbDeck from './ThumbDeck'

export interface DeskShellContext {
  searchQuery: string
  setSearchQuery: (q: string) => void
  openAsk: (initialQuestion?: string) => void
}

export function useDeskShell(): DeskShellContext {
  return useOutletContext<DeskShellContext>()
}

export default function Layout() {
  const { pathname } = useLocation()
  const keyboardOpen = useKeyboardOpen()
  const [searchQuery, setSearchQuery] = useState('')
  const [askOpen, setAskOpen] = useState(false)
  const [askSeed, setAskSeed] = useState<string | null>(null)

  const isDetailRoute = pathname.startsWith('/notes/')

  const openAsk = useCallback((initialQuestion?: string) => {
    const cleaned = initialQuestion?.trim() ?? ''
    setAskSeed(cleaned.length > 0 ? cleaned : null)
    setAskOpen(true)
    hapticSelect()
  }, [])

  const deskContext = useMemo<DeskShellContext>(
    () => ({
      searchQuery,
      setSearchQuery,
      openAsk,
    }),
    [searchQuery, openAsk],
  )

  useEffect(() => {
    const root = document.documentElement
    root.dataset.dock = isDetailRoute ? 'detail' : 'on'
    root.dataset.bars = keyboardOpen ? 'off' : 'on'
  }, [isDetailRoute, keyboardOpen])

  return (
    <>
      <div className="status-bar-shield" aria-hidden="true" />

      <main className="min-w-0">
        <Outlet context={deskContext} />
      </main>

      <LiveTapeStrip hidden={keyboardOpen} />

      {!isDetailRoute && (
        <ThumbDeck
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          openAsk={openAsk}
          keyboardOpen={keyboardOpen}
        />
      )}

      <AskSheet
        open={askOpen}
        onClose={() => setAskOpen(false)}
        initialQuestion={askSeed}
        onConsumedSeed={() => setAskSeed(null)}
      />
    </>
  )
}
