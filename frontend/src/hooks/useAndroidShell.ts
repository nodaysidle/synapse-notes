import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { dismissTopModal } from '../lib/modalStack'
import { requestRecording } from '../lib/recordRequest'
import { hasAppHistory } from './useGoBack'

/**
 * `useNavigate` returns a new function after every route change. Effects that
 * register a listener once read the current one from this ref instead.
 */
function useLatestNavigate() {
  const navigate = useNavigate()
  const ref = useRef(navigate)
  ref.current = navigate
  return ref
}

/**
 * Android hardware/gesture Back: close the top sheet or dialog first, then go
 * back in the app's history; exit only from the Timeline. Tab links use
 * `replace` so they do not stack up behind Back.
 */
export function useAndroidBackButton() {
  const navigate = useLatestNavigate()
  const location = useLocation()
  const pathRef = useRef(location.pathname)
  pathRef.current = location.pathname

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return
    }

    const listener = App.addListener('backButton', () => {
      if (dismissTopModal()) return

      const path = pathRef.current
      const onHome = path === '/' || path === ''

      if (onHome) {
        App.exitApp()
        return
      }

      if (hasAppHistory()) {
        navigate.current(-1)
        return
      }

      const fallback = path.startsWith('/threads/') ? '/threads' : '/'
      navigate.current(fallback, { replace: true })
    })

    return () => {
      listener.then((handle) => handle.remove()).catch(() => {})
    }
  }, [navigate])
}

const RECORD_URL = 'synapse://record'
/** The launch URL stays the same for as long as the app runs; act on it once. */
let launchUrlHandled = false

/**
 * The "Record" shortcut on the app icon opens the app with a URL. It goes to
 * the Timeline and starts a hands-free recording.
 */
export function useRecordShortcut() {
  const navigate = useLatestNavigate()

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    const open = (url: string | undefined) => {
      if (!url?.startsWith(RECORD_URL)) return
      navigate.current('/', { replace: true })
      requestRecording()
    }

    // Opened by the shortcut from cold, or while already running.
    if (!launchUrlHandled) {
      launchUrlHandled = true
      void App.getLaunchUrl().then((launch) => open(launch?.url)).catch(() => {})
    }
    const listener = App.addListener('appUrlOpen', ({ url }) => open(url))

    return () => {
      listener.then((handle) => handle.remove()).catch(() => {})
    }
  }, [navigate])
}
