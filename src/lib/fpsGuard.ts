import { downgradePerfTier, getPerfTier, isPerfTierPinned } from '@/lib/perfTier';

/** Frame-time based safety net: steps the quality tier down when the page is visibly janky. */
/** After `load`: hydration + the lite hero canvas boot (idle + 0.7 s + shader compile) must not count as jank. */
const INITIAL_WARMUP_MS = 3500;
const WARMUP_MS = 1500;
const WINDOW_MS = 2000;
const MIN_FRAMES_PER_WINDOW = 24;
/** Must stay below 30: Low Power Mode (iOS, macOS) caps rAF at a steady 30 fps, which is not jank. */
const LOW_FPS_THRESHOLD = 26;
const JANK_FRAME_MS = 50;
const JANK_FRACTION = 0.3;
const IGNORE_DELTA_MS = 1000;
const MS_PER_SECOND = 1000;
const CONSECUTIVE_BAD_WINDOWS = 2;

let started = false;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/**
 * Starts the (single, global) monitor. It samples requestAnimationFrame only while the page is visible,
 * pauses when hidden, and stops completely once the tier is `minimal` or pinned by the user / URL.
 */
export function startFpsGuard(): () => void {
  if (started || typeof window === 'undefined') return () => undefined;
  started = true;

  let rafHandle = 0;
  let last = 0;
  let sampleFrom = 0;
  let frames: number[] = [];
  let badWindows = 0;
  let firstWindow = true;
  let stopped = false;

  /** Start a fresh sampling window after `delayMs` (hydration / mount bursts are ignored). */
  const reset = (now: number, delayMs: number): void => {
    frames = [];
    last = 0;
    sampleFrom = now + delayMs;
  };

  const stop = (): void => {
    stopped = true;
    cancelAnimationFrame(rafHandle);
  };

  const tick = (now: number): void => {
    if (stopped) return;
    if (isPerfTierPinned() || getPerfTier() === 'minimal') {
      stop();
      return;
    }
    if (document.visibilityState === 'hidden') {
      reset(now, WARMUP_MS);
      rafHandle = requestAnimationFrame(tick);
      return;
    }

    if (last > 0 && now >= sampleFrom) {
      const delta = now - last;
      if (delta < IGNORE_DELTA_MS) frames.push(delta);
    }
    last = now;

    if (now - sampleFrom >= WINDOW_MS && frames.length >= MIN_FRAMES_PER_WINDOW) {
      const medianFps = MS_PER_SECOND / median(frames);
      const jankShare = frames.filter((frame) => frame > JANK_FRAME_MS).length / frames.length;
      const bad = medianFps < LOW_FPS_THRESHOLD || jankShare > JANK_FRACTION;
      badWindows = bad ? badWindows + 1 : 0;
      const required = firstWindow ? 1 : CONSECUTIVE_BAD_WINDOWS;
      firstWindow = false;
      if (badWindows >= required) {
        downgradePerfTier();
        badWindows = 0;
        firstWindow = true;
        reset(now, WARMUP_MS);
      } else {
        reset(now, 0);
      }
    }
    rafHandle = requestAnimationFrame(tick);
  };

  const onVisibility = (): void => {
    if (document.visibilityState === 'visible' && !stopped) reset(performance.now(), WARMUP_MS);
  };

  const begin = (): void => {
    reset(performance.now(), INITIAL_WARMUP_MS);
    rafHandle = requestAnimationFrame(tick);
  };

  document.addEventListener('visibilitychange', onVisibility);
  if (document.readyState === 'complete') begin();
  else window.addEventListener('load', begin, { once: true });

  return () => {
    stop();
    window.removeEventListener('load', begin);
    document.removeEventListener('visibilitychange', onVisibility);
    started = false;
  };
}
