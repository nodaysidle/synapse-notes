import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

async function impact(style: ImpactStyle): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Haptics.impact({ style })
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(12)
    }
  } catch {
    // Haptics are best-effort; never break an interaction.
  }
}

export function hapticMicStart(): void {
  void impact(ImpactStyle.Medium)
}

export function hapticMicStop(): void {
  void impact(ImpactStyle.Light)
}
