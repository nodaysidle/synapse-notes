/**
 * One microphone recording. Framework-free so the capture dock can drive it
 * from pointer events without waiting on a render.
 */

export interface Take {
  blob: Blob
  mimeType: string
  durationMs: number
}

export type RecorderFailure = 'denied' | 'no-microphone' | 'failed'

export class RecorderError extends Error {
  constructor(public readonly reason: RecorderFailure) {
    super(`Recording could not start: ${reason}`)
    this.name = 'RecorderError'
  }
}

// Android WebView records Opus in WebM; the others cover other engines.
const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
/** Plenty for speech, and keeps a ten-minute note under 3 MB. */
const SPEECH_BITRATE = 32_000
/** How long to wait for the recorder to hand over its last chunk. */
const STOP_TIMEOUT_MS = 4000

function supportedMimeType(): string | undefined {
  return MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type))
}

function failureFor(error: unknown): RecorderFailure {
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-microphone'
  return 'failed'
}

export class Recorder {
  private stream: MediaStream | null = null
  private recorder: MediaRecorder | null = null
  private audioContext: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private samples: Uint8Array<ArrayBuffer> | null = null
  private chunks: Blob[] = []
  private startedAt = 0
  /** When the recorder stopped by itself (a call took the microphone, say). */
  private endedAt = 0
  /** Bumped by `discard`, so a start still waiting on the microphone gives up. */
  private generation = 0

  get recording(): boolean {
    return this.recorder?.state === 'recording'
  }

  elapsedMs(): number {
    return this.startedAt ? (this.endedAt || Date.now()) - this.startedAt : 0
  }

  /** Resolves once audio is actually being captured. */
  async start(): Promise<void> {
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) {
      throw new RecorderError('failed')
    }
    const generation = ++this.generation
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
    } catch (error) {
      throw new RecorderError(failureFor(error))
    }
    // Discarded while the microphone was still being opened: let it go again.
    if (generation !== this.generation) {
      stream.getTracks().forEach((track) => track.stop())
      throw new RecorderError('failed')
    }
    this.stream = stream

    try {
      const mimeType = supportedMimeType()
      this.recorder = new MediaRecorder(this.stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: SPEECH_BITRATE,
      })
      this.chunks = []
      this.endedAt = 0
      this.recorder.ondataavailable = (event) => {
        if (event.data.size > 0) this.chunks.push(event.data)
      }
      // The system can end a recording itself (a call, a headset unplugged).
      // What was captured stays in `chunks` for `stop` to return.
      this.recorder.onstop = () => {
        if (!this.endedAt) this.endedAt = Date.now()
      }
      // A chunk every second, so a crash mid-recording loses a second at most.
      this.recorder.start(1000)
      this.startedAt = Date.now()
      this.startMeter(this.stream)
    } catch (error) {
      this.release()
      throw new RecorderError(failureFor(error))
    }
  }

  private startMeter(stream: MediaStream): void {
    try {
      this.audioContext = new AudioContext()
      this.analyser = this.audioContext.createAnalyser()
      this.analyser.fftSize = 512
      this.samples = new Uint8Array(this.analyser.fftSize)
      this.audioContext.createMediaStreamSource(stream).connect(this.analyser)
    } catch {
      // The meter is feedback only; recording works without it.
      this.analyser = null
    }
  }

  /** How loud the microphone is right now, from 0 to 1. */
  level(): number {
    if (!this.analyser || !this.samples) return 0
    this.analyser.getByteTimeDomainData(this.samples)
    let sum = 0
    for (const sample of this.samples) {
      const centred = (sample - 128) / 128
      sum += centred * centred
    }
    // Speech RMS sits well under 0.3; scale it to use the meter's full height.
    return Math.min(1, Math.sqrt(sum / this.samples.length) * 3.5)
  }

  /** Ends the recording and returns it. */
  stop(): Promise<Take> {
    const recorder = this.recorder
    if (!recorder) {
      this.release()
      return Promise.reject(new Error('Nothing is being recorded'))
    }
    const durationMs = this.elapsedMs()

    return new Promise<Take>((resolve, reject) => {
      let settled = false
      // Whatever happens to the recorder, the audio already captured is returned.
      const settle = () => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        const mimeType = recorder.mimeType || 'audio/webm'
        const blob = new Blob(this.chunks, { type: mimeType })
        this.release()
        if (blob.size > 0) resolve({ blob, mimeType, durationMs })
        else reject(new Error('Nothing was recorded'))
      }
      // A recorder that never reports stopping must not leave the button stuck.
      const timer = window.setTimeout(settle, STOP_TIMEOUT_MS)

      // Already stopped by the system: its last chunk has been delivered.
      if (recorder.state === 'inactive') {
        settle()
        return
      }
      recorder.onstop = settle
      recorder.onerror = settle
      try {
        recorder.stop()
      } catch {
        settle()
      }
    })
  }

  /** Ends the recording and throws it away. */
  discard(): void {
    this.generation += 1
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.onstop = null
      try {
        this.recorder.stop()
      } catch {
        // Already stopping; the tracks are released below either way.
      }
    }
    this.release()
  }

  private release(): void {
    this.stream?.getTracks().forEach((track) => track.stop())
    void this.audioContext?.close().catch(() => {})
    this.stream = null
    this.recorder = null
    this.audioContext = null
    this.analyser = null
    this.samples = null
    this.chunks = []
    this.startedAt = 0
    this.endedAt = 0
  }
}
