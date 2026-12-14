/** Tiny, feature-detected haptic taps (Android Chrome; iOS ignores `vibrate`). */

export const HAPTIC_TAP_MS = 8;
export const HAPTIC_SELECT_MS = 14;
const HAPTIC_SUCCESS_PATTERN: readonly number[] = [10, 40, 18];

function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function haptic(durationMs: number = HAPTIC_TAP_MS): void {
  if (canVibrate()) navigator.vibrate(durationMs);
}

export function hapticSuccess(): void {
  if (canVibrate()) navigator.vibrate([...HAPTIC_SUCCESS_PATTERN]);
}
