import { Capacitor, registerPlugin } from '@capacitor/core'

interface KeepAwakePlugin {
  keepAwake(): Promise<void>
  allowSleep(): Promise<void>
}

const KeepAwake = registerPlugin<KeepAwakePlugin>('KeepAwake')

/** Stops the screen from locking, which would end a hands-free recording. */
export function setKeepAwake(on: boolean): void {
  if (!Capacitor.isNativePlatform()) return
  void (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => {})
}
