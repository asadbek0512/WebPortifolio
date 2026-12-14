'use client';

import { useEffect, useState } from 'react';

const IDLE_TIMEOUT_MS = 2000;
const FALLBACK_DELAY_MS = 300;

/**
 * `true` once the window has loaded and the browser is idle. Used to defer
 * heavy, purely decorative work (WebGL scenes) until after first paint and
 * hydration, so it never competes with the content that matters. `extraDelayMs` adds a calm
 * period after the idle callback (lite tier).
 */
export function useIdleAfterLoad(extraDelayMs = 0): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idleHandle: number | null = null;
    let timeoutHandle: number | null = null;
    let extraHandle: number | null = null;

    const settle = (): void => {
      if (extraDelayMs <= 0) {
        setReady(true);
        return;
      }
      extraHandle = window.setTimeout(() => setReady(true), extraDelayMs);
    };

    const schedule = (): void => {
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(() => settle(), { timeout: IDLE_TIMEOUT_MS });
      } else {
        timeoutHandle = window.setTimeout(() => settle(), FALLBACK_DELAY_MS);
      }
    };

    if (document.readyState === 'complete') {
      schedule();
    } else {
      window.addEventListener('load', schedule, { once: true });
    }

    return () => {
      window.removeEventListener('load', schedule);
      if (idleHandle !== null) window.cancelIdleCallback(idleHandle);
      if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);
      if (extraHandle !== null) window.clearTimeout(extraHandle);
    };
  }, [extraDelayMs]);

  return ready;
}
