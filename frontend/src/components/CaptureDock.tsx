import { PointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useSession } from '../contexts/SessionContext'
import { keepTake } from '../lib/capture'
import { hapticDiscard, hapticDone, hapticStart, hapticTick } from '../lib/haptics'
import { setKeepAwake } from '../lib/keepAwake'
import { pushModal } from '../lib/modalStack'
import { Recorder, RecorderError } from '../lib/recorder'
import { onRecordingRequested } from '../lib/recordRequest'
import { formatClock } from '../utils/formatting'
import { MicIcon, StopIcon } from './icons'
import { useSnackbar } from './ui'

/**
 * The record button. One gesture makes a note: hold, talk, release.
 *
 *   hold and release     saves the note
 *   hold, slide up       discards it
 *   quick tap            keeps recording hands-free until you tap again
 *
 * Nothing recorded is lost by accident: a press that ends oddly (a system
 * gesture, the app going to the background, Android Back) keeps the take.
 */
type Phase = 'idle' | 'starting' | 'holding' | 'locked' | 'saving'

/** A press shorter than this is a tap, which switches to hands-free. */
const TAP_MS = 700
/** How far up the finger slides to discard. */
const CANCEL_DISTANCE = 96
const MIN_TAKE_MS = 600
const MAX_TAKE_MS = 10 * 60_000
const METER_BARS = 44
const HINT_KEY = 'synapse.hint.capture'

/** The one finger that started the recording; other touches are ignored. */
interface Press {
  down: boolean
  pointerId: number | null
  startY: number
  cancel: boolean
}
const NO_PRESS: Press = { down: false, pointerId: null, startY: 0, cancel: false }

function startFailure(error: unknown): string {
  const reason = error instanceof RecorderError ? error.reason : 'failed'
  if (reason === 'denied') return 'Synapse needs the microphone. Allow it in Settings › Apps › Synapse Notes.'
  if (reason === 'no-microphone') return 'No microphone was found on this device.'
  return 'Recording could not start. Try again.'
}

export default function CaptureDock({ visible }: { visible: boolean }) {
  const owner = useSession()
  const { show } = useSnackbar()
  const [phase, setPhase] = useState<Phase>('idle')
  const [cancelArmed, setCancelArmed] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [discardArmed, setDiscardArmed] = useState(false)
  const [showHint, setShowHint] = useState(() => localStorage.getItem(HINT_KEY) === null)

  // Pointer events outrun renders, so the gesture reads its state from refs.
  const recorder = useRef<Recorder | null>(null)
  if (!recorder.current) recorder.current = new Recorder()
  const phaseRef = useRef<Phase>('idle')
  const press = useRef<Press>(NO_PRESS)
  const startAttempts = useRef(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const go = useCallback((next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])
  // Read after an await, when the phase may have moved on.
  const phaseNow = useCallback((): Phase => phaseRef.current, [])

  const finish = useCallback(
    async (keep: boolean) => {
      if (phaseRef.current !== 'holding' && phaseRef.current !== 'locked') return
      const active = recorder.current
      if (!active) return
      // The button is disabled while saving and gets no pointer-up, so the
      // press ends here rather than leaking into the next recording.
      press.current = NO_PRESS
      setCancelArmed(false)
      setKeepAwake(false)

      if (!keep) {
        active.discard()
        hapticDiscard()
        go('idle')
        return
      }

      go('saving')
      try {
        const take = await active.stop()
        if (take.durationMs < MIN_TAKE_MS || take.blob.size === 0) {
          show('That was too short to keep.')
        } else {
          await keepTake(take, owner)
          hapticDone()
          localStorage.setItem(HINT_KEY, 'done')
          setShowHint(false)
        }
      } catch (error) {
        console.error('Could not keep the recording:', error)
        show('That recording could not be saved.')
      } finally {
        go('idle')
      }
    },
    [go, owner, show],
  )

  const begin = useCallback(async () => {
    if (phaseRef.current !== 'idle' || !recorder.current) return
    go('starting')
    const attempt = ++startAttempts.current
    setCancelArmed(false)
    setDiscardArmed(false)
    setElapsedMs(0)
    try {
      await recorder.current.start()
    } catch (error) {
      // Cancelled while the microphone was opening: already back to idle,
      // or already into a newer attempt that this one must not disturb.
      if (attempt !== startAttempts.current || phaseNow() !== 'starting') return
      press.current = NO_PRESS
      go('idle')
      show(startFailure(error), { duration: 6000 })
      return
    }
    // The app was left while the microphone was opening. Do not record unseen.
    if (phaseNow() !== 'starting' || document.visibilityState === 'hidden') {
      recorder.current.discard()
      press.current = NO_PRESS
      if (phaseNow() === 'starting') go('idle')
      return
    }
    // The buzz says the microphone is live: start talking.
    hapticStart()
    setKeepAwake(true)
    // The finger may have lifted while the microphone was starting.
    go(press.current.down ? 'holding' : 'locked')
  }, [go, phaseNow, show])

  /** Gives up on a recording whose microphone has not opened yet. */
  const cancelStart = useCallback(() => {
    if (phaseRef.current !== 'starting') return
    recorder.current?.discard()
    press.current = NO_PRESS
    go('idle')
  }, [go])

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (phaseRef.current === 'locked') {
      void finish(true)
      return
    }
    if (phaseRef.current !== 'idle') return
    event.currentTarget.setPointerCapture(event.pointerId)
    press.current = { down: true, pointerId: event.pointerId, startY: event.clientY, cancel: false }
    void begin()
  }

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!press.current.down || event.pointerId !== press.current.pointerId) return
    if (phaseRef.current !== 'holding') return
    const armed = press.current.startY - event.clientY > CANCEL_DISTANCE
    if (armed === press.current.cancel) return
    press.current.cancel = armed
    setCancelArmed(armed)
    hapticTick()
  }

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (!press.current.down || event.pointerId !== press.current.pointerId) return
    const cancel = press.current.cancel
    press.current = NO_PRESS
    if (phaseRef.current !== 'holding') return
    if (cancel) void finish(false)
    else if ((recorder.current?.elapsedMs() ?? 0) < TAP_MS) go('locked')
    else void finish(true)
  }

  // The system took the touch away (a gesture, a call). Keep recording.
  const handlePointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
    if (!press.current.down || event.pointerId !== press.current.pointerId) return
    press.current = NO_PRESS
    setCancelArmed(false)
    if (phaseRef.current === 'holding') go('locked')
  }

  // Keyboard and screen-reader activation arrive as a click with no pointer.
  const handleClick = (event: { detail: number }) => {
    if (event.detail !== 0) return
    if (phaseRef.current === 'idle') void begin()
    else if (phaseRef.current === 'locked') void finish(true)
  }

  const recording = phase === 'holding' || phase === 'locked'

  // Timer, level meter and the length limit, driven by one animation loop.
  useEffect(() => {
    if (!recording) return
    const active = recorder.current
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d') ?? null
    const levels: number[] = new Array<number>(METER_BARS).fill(0)
    const colour = getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim()
    let frame = 0
    let lastSample = 0
    let lastTick = 0

    if (canvas && context) {
      const ratio = window.devicePixelRatio || 1
      canvas.width = canvas.clientWidth * ratio
      canvas.height = canvas.clientHeight * ratio
      context.scale(ratio, ratio)
    }

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      if (!active) return

      if (now - lastTick > 200) {
        lastTick = now
        const elapsed = active.elapsedMs()
        setElapsedMs(elapsed)
        if (elapsed >= MAX_TAKE_MS) {
          show('Ten minutes is the limit, so this note was saved.')
          void finish(true)
          return
        }
      }

      if (!canvas || !context || now - lastSample < 60) return
      lastSample = now
      levels.push(active.level())
      levels.shift()

      const width = canvas.clientWidth
      const height = canvas.clientHeight
      const step = width / METER_BARS
      context.clearRect(0, 0, width, height)
      context.fillStyle = colour
      levels.forEach((level, index) => {
        const bar = Math.max(3, level * height)
        context.globalAlpha = 0.35 + 0.65 * (index / METER_BARS)
        context.beginPath()
        context.roundRect(index * step + step * 0.2, (height - bar) / 2, step * 0.6, bar, step * 0.3)
        context.fill()
      })
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [recording, finish, show])

  // Leaving the app or pressing Back ends the recording by saving it.
  useEffect(() => {
    if (!recording) return
    const onHidden = () => {
      if (document.visibilityState === 'hidden') void finish(true)
    }
    document.addEventListener('visibilitychange', onHidden)
    const pop = pushModal(() => void finish(true))
    return () => {
      document.removeEventListener('visibilitychange', onHidden)
      pop()
    }
  }, [recording, finish])

  // Back gives up on a microphone that has not opened yet, and is swallowed
  // while a take is being saved so the app cannot close before it is kept.
  useEffect(() => {
    if (phase !== 'starting' && phase !== 'saving') return
    let pop = () => {}
    const hold = () => {
      pop = pushModal(() => {
        if (phaseRef.current === 'starting') cancelStart()
        else if (phaseRef.current === 'saving') hold()
      })
    }
    hold()
    return () => pop()
  }, [phase, cancelStart])

  // The app-icon shortcut starts a hands-free recording.
  useEffect(() => onRecordingRequested(() => void begin()), [begin])

  // "Discard" asks for a second tap, and forgets the first after a moment.
  useEffect(() => {
    if (!discardArmed) return
    const timer = window.setTimeout(() => setDiscardArmed(false), 3000)
    return () => window.clearTimeout(timer)
  }, [discardArmed])

  useEffect(() => {
    const active = recorder.current
    return () => {
      // Also stops a start that is still waiting on the microphone.
      phaseRef.current = 'idle'
      active?.discard()
      setKeepAwake(false)
    }
  }, [])

  if (!visible && phase === 'idle') return null

  const label =
    phase === 'locked' ? 'Save note' : phase === 'idle' ? 'Record a note. Hold to talk, or tap for hands-free.' : 'Recording'

  let status = 'Getting the microphone…'
  if (phase === 'holding') status = cancelArmed ? 'Release to discard' : 'Release to save · slide up to discard'
  if (phase === 'locked') status = 'Tap the button to save'
  if (phase === 'saving') status = 'Saving…'

  return (
    <>
      {phase !== 'idle' && (
        <>
          <div className="recording-scrim" aria-hidden="true" />
          <section className="recording-panel" aria-label="Recording">
            <div className="mx-auto max-w-md">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-semibold text-md3-on-surface">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${recording ? 'animate-pulse bg-md3-error' : 'bg-md3-outline'}`}
                    aria-hidden="true"
                  />
                  {recording ? 'Recording' : phase === 'saving' ? 'Saving' : 'Starting'}
                </p>
                <p className="font-mono text-3xl font-semibold tabular-nums text-md3-on-surface" aria-live="off">
                  {formatClock(elapsedMs / 1000)}
                </p>
              </div>

              <canvas ref={canvasRef} className="mt-4 h-14 w-full" aria-hidden="true" />

              <div className="mt-3 flex min-h-[48px] items-center justify-between gap-3">
                <p role="status" className={`text-sm ${cancelArmed ? 'font-semibold text-md3-error' : 'text-soft'}`}>
                  {status}
                </p>
                {phase === 'starting' && (
                  <button
                    type="button"
                    onClick={cancelStart}
                    className="min-h-[48px] shrink-0 rounded-full px-4 text-sm font-semibold text-soft"
                  >
                    Cancel
                  </button>
                )}
                {phase === 'locked' && (
                  <button
                    type="button"
                    onClick={() => (discardArmed ? void finish(false) : setDiscardArmed(true))}
                    className={`min-h-[48px] shrink-0 rounded-full px-4 text-sm font-semibold ${
                      discardArmed ? 'bg-md3-error text-md3-on-error' : 'text-md3-error active:bg-md3-error/10'
                    }`}
                  >
                    {discardArmed ? 'Tap again to discard' : 'Discard'}
                  </button>
                )}
              </div>
            </div>
          </section>
        </>
      )}

      <div className="dock">
        <div className="flex flex-col items-center gap-2">
          {showHint && phase === 'idle' && (
            <p className="rounded-full bg-md3-surface-container-highest px-3 py-1.5 text-xs font-medium text-md3-on-surface">
              Hold to talk · tap for hands-free
            </p>
          )}
          <button
            type="button"
            className="dock-mic"
            data-state={phase}
            data-cancel={cancelArmed}
            aria-label={label}
            disabled={phase === 'saving'}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onClick={handleClick}
            onContextMenu={(event) => event.preventDefault()}
          >
            {phase === 'locked' ? <StopIcon className="h-8 w-8" /> : <MicIcon className="h-8 w-8" />}
          </button>
        </div>
      </div>
    </>
  )
}
