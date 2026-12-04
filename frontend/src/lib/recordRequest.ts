/**
 * A request to start recording that comes from outside the screen, such as
 * the "Record" shortcut on the app icon. It may arrive before the record
 * button exists, so it is held until the button asks for it.
 */
const EVENT = 'synapse:record-request'
let waiting = false

export function requestRecording(): void {
  waiting = true
  window.dispatchEvent(new Event(EVENT))
}

/** Calls `start` for a request already waiting and for each one after. */
export function onRecordingRequested(start: () => void): () => void {
  const handle = () => {
    if (!waiting) return
    waiting = false
    start()
  }
  handle()
  window.addEventListener(EVENT, handle)
  return () => window.removeEventListener(EVENT, handle)
}
