import { ReactNode, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { Button, SnackbarProvider, Spinner } from './components/ui'
import { NotesProvider } from './contexts/NotesContext'
import { SessionProvider, useSessionState } from './contexts/SessionContext'
import { useAndroidBackButton, useRecordShortcut } from './hooks/useAndroidShell'
import { startUploadQueueSync } from './lib/syncUploads'
import Gallery from './pages/Gallery'
import NoteDetail from './pages/NoteDetail'
import { ThreadDetail, Threads } from './pages/Threads'
import Timeline from './pages/Timeline'
import Todos from './pages/Todos'

/** Holds the app back until this device has its session and notebook. */
function WhenReady({ children }: { children: ReactNode }) {
  const { state, retry } = useSessionState()

  if (state.status === 'ready') return <>{children}</>

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-8 text-center">
      {state.status === 'starting' ? (
        <Spinner label="Starting Synapse Notes" />
      ) : (
        <>
          <p className="headline">Synapse Notes could not start</p>
          <p className="text-soft mt-2 max-w-[18rem] text-sm leading-relaxed">
            It needs a connection the first time to set up your notes.
          </p>
          <Button className="mt-6" onClick={retry}>
            Try again
          </Button>
        </>
      )}
    </div>
  )
}

function Screens() {
  useAndroidBackButton()
  useRecordShortcut()

  // Recordings waiting on this phone are uploaded whenever there is a connection.
  useEffect(() => startUploadQueueSync(), [])

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Timeline />} />
        <Route path="notes/:id" element={<NoteDetail />} />
        <Route path="ask" element={<Navigate to="/" replace />} />
        <Route path="threads" element={<Threads />} />
        <Route path="threads/:tag" element={<ThreadDetail />} />
        <Route path="gallery" element={<Gallery />} />
        <Route path="todos" element={<Todos />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <SnackbarProvider>
        <SessionProvider>
          <WhenReady>
            <NotesProvider>
              <Screens />
            </NotesProvider>
          </WhenReady>
        </SessionProvider>
      </SnackbarProvider>
    </BrowserRouter>
  )
}
