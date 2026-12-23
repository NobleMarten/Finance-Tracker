import { getPreference } from './preferences'

export const supportsHaptics = () => typeof navigator.vibrate === 'function'

export function haptic(kind = 'tap') {
  if (!getPreference('haptics') || !supportsHaptics()) return
  try {
    navigator.vibrate(kind === 'success' ? 30 : 10)
  } catch {
    // Device policy may block vibration. Never interrupt the action.
  }
}
