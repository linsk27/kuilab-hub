/**
 * Ultra-light tactile micro-haptic helper for mobile touch devices.
 * Safely no-ops on desktop browsers or iOS Safari where `navigator.vibrate` is unavailable.
 */
export function hapticTick(pattern: number | number[] = 8) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore unsupported/blocked vibration calls
  }
}
