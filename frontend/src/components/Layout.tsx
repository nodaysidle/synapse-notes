import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useWorkspace } from '../contexts/WorkspaceContext'
import { NavigationBar } from './ui'
import type { ReactNode } from 'react'

interface NavItem {
  id: string
  label: string
  icon: ReactNode
}

const micIcon = (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
  </svg>
)

const notesIcon = (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
  </svg>
)

const galleryIcon = (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.6-4.6a2 2 0 012.8 0L16 16m-2-2l1.6-1.6a2 2 0 012.8 0L20 14m-14 6h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
)

const graphIcon = (
  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="2" strokeWidth={2} />
    <circle cx="19" cy="5" r="2" strokeWidth={2} />
    <circle cx="19" cy="19" r={2} strokeWidth={2} />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l10-5M7 13l10 5" />
  </svg>
)

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Capture', icon: micIcon },
  { id: 'notes', label: 'Notes', icon: notesIcon },
  { id: 'gallery', label: 'Gallery', icon: galleryIcon },
  { id: 'graph', label: 'Graph', icon: graphIcon },
]

const ROUTES: Record<string, string> = {
  home: '/',
  notes: '/notes',
  gallery: '/gallery',
  graph: '/graph',
}

function selectedNavItem(pathname: string): string {
  if (pathname.startsWith('/notes')) return 'notes'
  if (pathname.startsWith('/gallery')) return 'gallery'
  if (pathname.startsWith('/graph')) return 'graph'
  return 'home'
}

export default function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { workspace, loading } = useWorkspace()

  // Hide nav during loading to prevent flicker
  const showNav = !loading && !!workspace
  // Graph keeps aurora-bg + body wash; all other Layout routes use void black.
  const isGraph = location.pathname === '/graph'

  return (
    <>
      {/*
        Keep overflow clipping on main/content only. Do NOT put overflow-x on a
        wrapper that also contains the bottom nav — Android WebView can clip
        position:fixed descendants of overflow containers (the Notes trap).
      */}
      <div className={`layout-shell min-h-screen${isGraph ? ' aurora-bg' : ' layout-home'}`}>
        <main className={`min-w-0 max-w-full overflow-x-clip ${showNav ? 'pb-24' : ''}`}>
          <Outlet />
        </main>
      </div>

      {/* Bottom nav is a viewport sibling — always visible above system buttons */}
      {showNav && (
        <div className="bottom-nav safe-area-pb">
          <div className="mx-auto w-full max-w-md px-3 pt-3">
            <NavigationBar
              items={NAV_ITEMS}
              selectedId={selectedNavItem(location.pathname)}
              onItemSelected={(id) => navigate(ROUTES[id], { replace: true })}
            />
          </div>
        </div>
      )}
    </>
  )
}
