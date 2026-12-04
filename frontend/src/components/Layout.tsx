import { ReactNode, useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useKeyboardOpen } from '../hooks/useKeyboardOpen'
import CaptureDock from './CaptureDock'
import { AskIcon, ImageIcon, ThreadsIcon, TimelineIcon } from './icons'

interface Tab {
  to: string
  label: string
  icon: ReactNode
  /** Whether a path belongs to this tab. */
  owns: (path: string) => boolean
}

const TABS: Tab[] = [
  {
    to: '/',
    label: 'Timeline',
    icon: <TimelineIcon />,
    owns: (path) => path === '/' || path.startsWith('/notes'),
  },
  { to: '/ask', label: 'Ask', icon: <AskIcon />, owns: (path) => path.startsWith('/ask') },
  { to: '/threads', label: 'Threads', icon: <ThreadsIcon />, owns: (path) => path.startsWith('/threads') },
  { to: '/gallery', label: 'Gallery', icon: <ImageIcon />, owns: (path) => path.startsWith('/gallery') },
]

export default function Layout() {
  const { pathname } = useLocation()
  const keyboardOpen = useKeyboardOpen()
  // The record button belongs to the home screen only.
  const dockVisible = !keyboardOpen && pathname === '/'

  useEffect(() => {
    const root = document.documentElement
    root.dataset.dock = dockVisible ? 'on' : 'off'
    root.dataset.bars = keyboardOpen ? 'off' : 'on'
  }, [dockVisible, keyboardOpen])

  return (
    <>
      <main className="min-w-0">
        <Outlet />
      </main>

      <CaptureDock visible={dockVisible} />

      {!keyboardOpen && (
        <nav className="bottom-nav" aria-label="Primary">
          <div className="mx-auto flex max-w-md">
            {TABS.map((tab) => (
              // Tabs replace each other in history, so Back never walks through them.
              <Link
                key={tab.to}
                to={tab.to}
                replace
                className="nav-item"
                aria-current={tab.owns(pathname) ? 'page' : undefined}
              >
                <span className="nav-item-icon">{tab.icon}</span>
                {tab.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </>
  )
}
