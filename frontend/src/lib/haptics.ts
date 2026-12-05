import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

function impact(style: ImpactStyle): void {
  if (!Capacitor.isNativePlatform()) return
  // Haptics are feedback only and must never break the interaction.
  void Haptics.impact({ style }).catch(() => {})
}

/** Recording has really started: the cue to begin speaking. */
export const hapticStart = () => impact(ImpactStyle.Medium)
/** A recording was kept. */
export const hapticDone = () => impact(ImpactStyle.Light)
/** The finger crossed into, or back out of, the cancel zone. */
export const hapticTick = () => impact(ImpactStyle.Light)
/** A recording was thrown away. */
export const hapticDiscard = () => impact(ImpactStyle.Heavy)
/** Light confirmation for lens switches, sheet opens, and quick saves. */
export const hapticSelect = () => impact(ImpactStyle.Light)
